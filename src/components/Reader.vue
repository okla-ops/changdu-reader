<script setup>
import { ref, computed, watch, onMounted, nextTick, onBeforeUnmount } from 'vue'

const props = defineProps({
  sections: { type: Array, default: () => [] },
  settings: { type: Object, required: true },
  bookTitle: { type: String, default: '' },
  /* 铺出来的范围下面还有没有章：没有就是全书到底，到底了还要再铺一节 */
  moreBelow: { type: Boolean, default: false },
  totalChapters: { type: Number, default: 1 },
  /* 打开 / 从目录跳进来时要落到的那一章，以及它内部的比例 */
  focusI: { type: Number, default: 0 },
  restoreRatio: { type: Number, default: 0 }
})

const emit = defineEmits(['back', 'toc', 'settings', 'progress', 'needMore'])

const scrollerEl = ref(null)
const sectionEls = []
const chromeHidden = ref(false)
const posPct = ref(0)
const currentChapter = ref(0)

let lastTop = 0
let rafId = 0
let downX = 0
let downY = 0
let downAt = 0

const FONT_STACK = {
  serif: 'var(--serif)',
  sans: 'var(--sans)',
  kai: 'var(--kai)'
}

/* 铺了背景图时，纸就是整页：不做一个浮在画上的方块，正文列靠内边距居中收窄 */
const flat = computed(() => !!props.settings.texture && !props.settings.pure)

const paperStyle = computed(() => {
  const s = props.settings
  return {
    ...(flat.value ? {} : { maxWidth: s.pageWidth + 'px' }),
    '--page-x': `max(20px, calc((100% - ${s.pageWidth}px) / 2))`,
    fontSize: s.fontSize + 'px',
    lineHeight: String(s.lineHeight),
    fontFamily: FONT_STACK[s.fontFamily] || FONT_STACK.serif
  }
})

const currentTitle = computed(() => {
  const sec = props.sections.find((s) => s.i === currentChapter.value)
  return sec ? sec.title : ''
})

/* 读到哪儿完全由滚动位置决定：把「视口顶那一章 + 章内偏移」报给书架层，
   它据此铺出「上面几章 … 往后几章」。范围一变，就按存档把那章同一行放回原处，
   于是换范围时看到的字不动 —— 以前是算「离底 260px」再把负偏移夹成 0，
   短章时位置直接被夹没，于是从第三章一路甩到第九章。 */
const READ_LINE = 56 // 视口顶往下多少 px 算「读到这儿」，也让正文不贴着状态栏
let keep = null
/* 上一次铺出来的章号顺序：换范围时 DOM 还是旧的，得靠它对上元素 */
let shownIds = []
let growing = false
/* 用户自己动过手就不再往回摆了 */
let touched = false

function setSec(k, el) {
  sectionEls[k] = el
}

function topOf(el) {
  const sc = scrollerEl.value
  if (!sc || !el) return 0
  return el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop
}

function measure() {
  const sc = scrollerEl.value
  if (!sc) return null
  const line = sc.scrollTop + READ_LINE
  let k = 0
  for (let i = 0; i < props.sections.length; i++) {
    const el = sectionEls[i]
    if (!el || !el.isConnected) continue
    /* 留 2px 余量：scrollTop 会被取整到设备像素，正好停在章首时别算成上一章 */
    if (line + 2 >= topOf(el)) k = i
  }
  const el = sectionEls[k]
  if (!el || !el.isConnected) return null
  const t = topOf(el)
  const h = Math.max(1, el.offsetHeight)
  const ratio = Math.min(1, Math.max(0, (line - t) / h))
  return { index: props.sections[k].i, ratio, k, off: Math.max(0, line - t) }
}

/* user = true 表示这位置是人手滑出来的；落位、换范围还原时报上来的都是 false，
   上层据此判断「是不是该听它的」 */
function report(user = false) {
  const m = measure()
  if (!m) return
  currentChapter.value = m.index
  /* 记下「视口顶这一章」，范围一变就拿它当锚点补偿滚动位置 */
  keep = { i: m.index }
  const pct = Math.min(100, Math.max(0, ((m.index + m.ratio) / Math.max(1, props.totalChapters)) * 100))
  posPct.value = Math.round(pct)
  emit('progress', { index: m.index, ratio: m.ratio, user })
}

function onScroll() {
  if (rafId) return
  rafId = requestAnimationFrame(() => {
    rafId = 0
    const sc = scrollerEl.value
    if (!sc) return
    const top = sc.scrollTop
    if (top > lastTop + 8 && top > 90) chromeHidden.value = true
    else if (top < lastTop - 8) chromeHidden.value = false
    lastTop = top
    report(true)
    /* 快到块的底了、下面还有章：提前请书架层再铺一节。
       以前是贴到底才要，那一下会卡住不动（滚动到最大值就上不去了） */
    if (!growing && props.moreBelow && sc.scrollHeight - (top + sc.clientHeight) < 800) {
      growing = true
      emit('needMore')
    }
  })
}

/* 轻点正文：呼出 / 收起上下栏（移动阅读器习惯） */
function onDown(e) {
  touched = true
  downX = e.clientX
  downY = e.clientY
  downAt = Date.now()
}

function onUp(e) {
  const moved = Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY)
  if (moved > 12 || Date.now() - downAt > 320) return
  const sel = window.getSelection()
  if (sel && String(sel).length) return
  chromeHidden.value = !chromeHidden.value
}

/* 把某一节滚到指定比例处：打开、目录跳转、范围重铺都走这一个口子 */
function placeAt(k, ratio) {
  const sc = scrollerEl.value
  const el = sectionEls[k]
  if (!sc || !el || !el.isConnected) return false
  const r = Math.max(0, Math.min(1, Number(ratio) || 0))
  sc.scrollTop = Math.max(0, topOf(el) - READ_LINE + r * el.offsetHeight)
  lastTop = sc.scrollTop
  return true
}

function focusSlot() {
  const k = props.sections.findIndex((s) => s.i === props.focusI)
  return k < 0 ? 0 : k
}

onMounted(async () => {
  await nextTick()
  shownIds = props.sections.map((s) => s.i)
  /* 先落一次 */
  placeAt(focusSlot(), props.restoreRatio)
  /* 手机浏览器有个老毛病：内容刚换完就设 scrollTop，会被它忽略、或者当场改回去。
     这里连着几帧把同一个位置摆一遍，再在 120ms 补一次，直到用户自己动手为止 */
  let n = 0
  const settle = () => {
    if (touched || n >= 6) return
    n += 1
    placeAt(focusSlot(), props.restoreRatio)
    report()
    requestAnimationFrame(settle)
  }
  requestAnimationFrame(settle)
  setTimeout(() => {
    if (touched) return
    placeAt(focusSlot(), props.restoreRatio)
    report()
  }, 120)
})

watch(
  () => props.sections.map((s) => s.i).join(','),
  async () => {
    const sc = scrollerEl.value
    if (!sc) return
    growing = false

    /* 铺的范围变了：拿「已经在这一章上的那个元素」当锚点。
       先记下它在屏幕上的位置，铺完再看一次，差多少就把 scrollTop 补多少。
       这样上面章节的标题外边距、元素高度怎么变都不影响，量的是同一个元素的实际位移，
       看到的那句话不会动，也不会被拽去别的章。
       注意：新范围此刻已经生效，DOM 还是旧的那一铺，所以「铺之前」必须用 shownIds 配元素；
       用新范围去配旧 DOM 会整体错位，补偿量算成几千像素，越补越飞。 */
    const anchorI = keep ? keep.i : null
    let before = null
    if (anchorI !== null) {
      const oldK = shownIds.indexOf(anchorI)
      const el = oldK >= 0 ? sectionEls[oldK] : null
      if (el && el.isConnected) before = el.getBoundingClientRect().top
    }

    await nextTick()
    shownIds = props.sections.map((s) => s.i)

    if (anchorI !== null && before !== null) {
      const k = props.sections.findIndex((s) => s.i === anchorI)
      const el = k >= 0 ? sectionEls[k] : null
      if (el && el.isConnected) {
        const delta = el.getBoundingClientRect().top - before
        if (delta) sc.scrollTop = Math.max(0, sc.scrollTop + delta)
        lastTop = sc.scrollTop
        report()
        return
      }
    }

    /* 只有「还没量到过位置」的第一次铺，才照着 focus 落一次；之后绝不主动挪动 */
    if (!keep) {
      chromeHidden.value = false
      if (placeAt(focusSlot(), props.restoreRatio)) report()
      return
    }
    /* 锚点这一章已经不在范围里（人跳得太远）：原地不动，只把位置重新量一遍 */
    report()
  }
)

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId)
})
</script>

<template>
  <div class="reader" :class="{ flat: flat }">
    <div class="page-bg"></div>
    <div class="edge top" :class="{ hide: chromeHidden }"></div>

    <header class="bar top" :class="{ hide: chromeHidden }">
      <button class="icon-btn" aria-label="返回书架" @click="$emit('back')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <span class="bar-title">{{ bookTitle }}</span>
      <button class="icon-btn" aria-label="目录" @click="$emit('toc')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <path d="M4 7h16M4 12h16M4 17h10" />
        </svg>
      </button>
      <button class="icon-btn aa" aria-label="阅读设置" @click="$emit('settings')">Aa</button>
    </header>

    <div
      ref="scrollerEl"
      class="scroller"
      @scroll.passive="onScroll"
      @pointerdown="onDown"
      @pointerup="onUp"
    >
      <article class="card" :style="paperStyle">
        <section v-for="(sec, k) in sections" :key="sec.i" :ref="(el) => setSec(k, el)" class="chapter">
          <h2 class="chapter-title">{{ sec.title }}</h2>
          <p v-for="(p, pi) in sec.paragraphs" :key="pi" class="para">{{ p }}</p>
        </section>

        <div class="tail">
          <p v-if="!moreBelow" class="tail-end">全书读完</p>
        </div>
      </article>
    </div>

    <footer class="bar bottom" :class="{ hide: chromeHidden }">
      <div class="bar-row">
        <span class="ch-name">{{ currentTitle || '正在阅读' }}</span>
        <span class="pos">{{ posPct }}%</span>
      </div>
      <span class="track"><i :style="{ width: posPct + '%' }"></i></span>
    </footer>

    <div class="edge bottom" :class="{ hide: chromeHidden }"></div>
  </div>
</template>

<style scoped>
.reader {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  transition: background 0.4s ease;
}

/* 背景单独一层，固定不动；不挂在滚动容器里，也不进 .card。
   iOS 上「滚动容器里放 fixed 背景」会让正文画面不重绘：手指在滑、字不跟着动，
   只有外面那根进度条在变。 */
.page-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  /* 必须用 background 简写：--bg-image 在背景图模式下带「center / cover no-repeat」，
     喂给 background-image 长写会被判为无效，整条声明作废，图就没了、只剩底色 */
  background: var(--bg-image);
  pointer-events: none;
}

.scroller {
  position: relative;
  z-index: 1;
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
  /* 关掉浏览器的滚动锚定：换铺内容时它会自己改写 scrollTop，
     把刚落好的位置拽走，手机上尤其明显 */
  overflow-anchor: none;
  padding: calc(64px + env(safe-area-inset-top)) 12px calc(86px + env(safe-area-inset-bottom));
}

/* 正文纸面：渐变主题下是浮起的半透明纸卡 + 毛玻璃；
   铺了背景图时由下面的 .flat 规则改成整页纸 */
.card {
  margin: 0 auto;
  padding: 26px 22px 30px;
  border-radius: 20px;
  background-color: var(--paper-bg);
  border: 1px solid var(--line-soft);
  box-shadow: 0 16px 40px -30px rgba(24, 28, 40, 0.55);
  backdrop-filter: var(--paper-filter, none);
  -webkit-backdrop-filter: var(--paper-filter, none);
  color: var(--fg);
  letter-spacing: 0.012em;
}

.chapter-title {
  font-family: var(--serif);
  font-size: 1.2em;
  font-weight: 600;
  line-height: 1.5;
  margin: 2em 0 1.1em;
  text-align: center;
  letter-spacing: 0.06em;
  color: var(--fg);
}

.chapter-title::after {
  content: '';
  display: block;
  width: 24px;
  height: 1px;
  margin: 0.7em auto 0;
  background: var(--line);
}

.chapter:first-child .chapter-title {
  margin-top: 0.2em;
}

.para {
  margin: 0 0 0.8em;
  text-indent: 2em;
  text-align: justify;
  text-justify: inter-ideograph;
  word-break: break-word;
  overflow-wrap: anywhere;
  hyphens: auto;
}

.tail {
  margin: 2.4em 0 0.4em;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.tail-hint,
.tail-end {
  margin: 0;
  font-size: 0.78em;
  color: var(--muted);
  letter-spacing: 0.04em;
}

/* ===== 铺了背景图：纸就是整页 ===== */
/* 不做浮在画上的方块，也不留卡片外的空白：整页一张纸，正文列靠内边距居中 */
.reader.flat .scroller {
  padding: 0;
}

.reader.flat .card {
  width: 100%;
  min-height: 100%;
  max-width: none;
  margin: 0;
  padding: calc(58px + env(safe-area-inset-top)) var(--page-x) calc(80px + env(safe-area-inset-bottom));
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

/* 上下栏跟着整页纸走，避免在纸上压出一条别的颜色；
   背景图模式下栏本身已接近不透明，不再做毛玻璃 —— 少一层合成层，iOS 少一个卡画面的由头 */
.reader.flat .bar {
  background: color-mix(in srgb, var(--bg-elev) 94%, transparent);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.reader.flat .edge.top {
  background: linear-gradient(to bottom, var(--bg-elev), transparent);
}

.reader.flat .edge.bottom {
  background: linear-gradient(to top, var(--bg-elev), transparent);
}

/* ===== 上下两条栏 ===== */
/* 文字滚到栏底下时用一小段渐隐过渡，避免半个字被硬切 */
.edge {
  position: absolute;
  left: 0;
  right: 0;
  height: 30px;
  z-index: 9;
  pointer-events: none;
  transition: opacity 0.2s ease;
}
.edge.top {
  top: calc(54px + env(safe-area-inset-top));
  background: linear-gradient(to bottom, color-mix(in srgb, var(--bg) 96%, transparent), transparent);
}
.edge.bottom {
  bottom: calc(58px + env(safe-area-inset-bottom));
  background: linear-gradient(to top, color-mix(in srgb, var(--bg) 96%, transparent), transparent);
}
.edge.top.hide,
.edge.bottom.hide {
  opacity: 0;
}

.bar {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  background: color-mix(in srgb, var(--bg) 96%, transparent);
  backdrop-filter: blur(20px) saturate(1.5);
  -webkit-backdrop-filter: blur(20px) saturate(1.5);
  transition: transform 0.26s var(--ease), opacity 0.2s ease;
}

.bar.top {
  top: 0;
  gap: 2px;
  padding: calc(8px + env(safe-area-inset-top)) 8px 8px;
}

.bar.bottom {
  bottom: 0;
  flex-direction: column;
  align-items: stretch;
  gap: 7px;
  padding: 10px 20px calc(10px + env(safe-area-inset-bottom));
}

.bar.top::after,
.bar.bottom::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  background: var(--line-soft);
}
.bar.top::after {
  bottom: 0;
}
.bar.bottom::before {
  top: 0;
}

.bar.hide {
  opacity: 0;
  pointer-events: none;
}

.bar.top.hide {
  transform: translateY(-100%);
}

.bar.bottom.hide {
  transform: translateY(100%);
}

.bar-title {
  flex: 1;
  min-width: 0;
  text-align: center;
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: var(--fg-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0 4px;
}

.aa {
  font-family: var(--serif);
  font-size: 15px;
  letter-spacing: 0.02em;
}

.bar-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  min-height: 17px;
}

.ch-name {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--fg-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pos {
  flex: none;
  font-size: 11px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
}

.track {
  height: 3px;
  border-radius: 999px;
  background: var(--line);
  overflow: hidden;
}

.track i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--accent);
  transition: width 0.25s var(--ease);
}
</style>
