<script setup>
import { ref, computed, watch, onMounted, nextTick, onBeforeUnmount } from 'vue'

const props = defineProps({
  sections: { type: Array, default: () => [] },
  settings: { type: Object, required: true },
  bookTitle: { type: String, default: '' },
  hasMore: { type: Boolean, default: false },
  totalChapters: { type: Number, default: 1 },
  restoreRatio: { type: Number, default: 0 }
})

const emit = defineEmits(['back', 'toc', 'settings', 'advance', 'progress'])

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

/* 读到接近底部就自动接下一章，不再要按钮：内容往下续，滚动位置不动 */
const autoBusy = ref(false)
let resumeOffset = 0

function maybeAutoAdvance() {
  const sc = scrollerEl.value
  if (!sc || !props.hasMore || autoBusy.value) return
  const gap = sc.scrollHeight - sc.scrollTop - sc.clientHeight
  if (gap > 260) return
  autoBusy.value = true
  const second = sectionEls[1]
  resumeOffset = second ? sc.scrollTop - topOf(second) : 0
  emit('advance')
}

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
  const top = sc.scrollTop
  let k = 0
  for (let i = 0; i < props.sections.length; i++) {
    const el = sectionEls[i]
    if (!el || !el.isConnected) continue
    if (top + 12 >= topOf(el)) k = i
  }
  const el = sectionEls[k]
  if (!el || !el.isConnected) return null
  const t = topOf(el)
  const h = Math.max(1, el.offsetHeight)
  const ratio = Math.min(1, Math.max(0, (top - t) / h))
  return { index: props.sections[k].i, ratio, k }
}

function report() {
  const m = measure()
  if (!m) return
  currentChapter.value = m.index
  const pct = Math.min(100, Math.max(0, ((m.index + m.ratio) / Math.max(1, props.totalChapters)) * 100))
  posPct.value = Math.round(pct)
  emit('progress', { index: m.index, ratio: m.ratio })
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
    report()
    maybeAutoAdvance()
  })
}

/* 轻点正文：呼出 / 收起上下栏（移动阅读器习惯） */
function onDown(e) {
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

function scrollToSection(k) {
  const el = sectionEls[k]
  if (!el || !el.isConnected) return
  const sc = scrollerEl.value
  sc.scrollTop = topOf(el)
}

onMounted(async () => {
  await nextTick()
  requestAnimationFrame(() => {
    const sc = scrollerEl.value
    const first = sectionEls[0]
    if (!sc || !first) return
    const t = topOf(first)
    sc.scrollTop = t + props.restoreRatio * first.offsetHeight
    lastTop = sc.scrollTop
    report()
    maybeAutoAdvance()
  })
})

watch(
  () => (props.sections[0] ? props.sections[0].i : -1),
  async (nv, ov) => {
    if (nv === ov) return
    await nextTick()
    const sc = scrollerEl.value
    if (!sc) return
    if (nv === ov + 1) {
      if (autoBusy.value) {
        /* 自动接续：把原来的下一章顶上来，滚动位置按它内部的偏移还原，视觉上不跳 */
        const first = sectionEls[0]
        if (first) sc.scrollTop = topOf(first) + Math.max(0, resumeOffset)
        autoBusy.value = false
        resumeOffset = 0
      } else {
        // 从目录 / 进度跳进来：落到这一章开头
        scrollToSection(1)
      }
    } else {
      scrollToSection(0)
      autoBusy.value = false
    }
    lastTop = sc.scrollTop
    chromeHidden.value = false
    report()
    /* 短章节一屏放得下时不会有滚动事件，这里接着往下补，直到填满或读完 */
    maybeAutoAdvance()
  }
)

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId)
})
</script>

<template>
  <div class="reader" :class="{ flat: flat }">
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
          <p v-if="!hasMore" class="tail-end">全书读完</p>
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
  background: var(--bg-image);
  background-attachment: fixed;
  transition: background 0.4s ease;
}

.scroller {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
  padding: calc(64px + env(safe-area-inset-top)) 12px calc(86px + env(safe-area-inset-bottom));
}

/* 正文纸面：渐变主题下是浮起的半透明纸卡 + 毛玻璃；
   铺了背景图时由下面的 .flat 规则改成整页纸 */
.card {
  margin: 0 auto;
  padding: 26px 22px 30px;
  border-radius: 20px;
  background-color: var(--paper-bg);
  background-image: var(--card-image, none);
  background-size: cover;
  background-position: center;
  background-attachment: fixed;
  background-repeat: no-repeat;
  border: 1px solid var(--line-soft);
  box-shadow: 0 16px 40px -30px rgba(24, 28, 40, 0.55);
  backdrop-filter: blur(var(--paper-blur)) saturate(1.05);
  -webkit-backdrop-filter: blur(var(--paper-blur)) saturate(1.05);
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
  background-attachment: fixed;
}

/* 上下栏跟着整页纸走，避免在纸上压出一条别的颜色 */
.reader.flat .bar {
  background: color-mix(in srgb, var(--bg-elev) 94%, transparent);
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
