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

const FONT_STACK = {
  serif: 'var(--serif)',
  sans: 'var(--sans)',
  kai: 'var(--kai)'
}

const paperStyle = computed(() => ({
  maxWidth: props.settings.pageWidth + 'px',
  fontSize: props.settings.fontSize + 'px',
  lineHeight: String(props.settings.lineHeight),
  fontFamily: FONT_STACK[props.settings.fontFamily] || FONT_STACK.serif
}))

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

function report(force) {
  const m = measure()
  if (!m) return
  currentChapter.value = m.index
  const pct = Math.min(100, Math.max(0, ((m.index + m.ratio) / Math.max(1, props.totalChapters)) * 100))
  posPct.value = Math.round(pct)
  if (force || true) emit('progress', { index: m.index, ratio: m.ratio })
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
    report(false)
  })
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
    report(true)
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
      // 刚读完上一章：落到下一章开头
      scrollToSection(1)
    } else {
      scrollToSection(0)
    }
    lastTop = sc.scrollTop
    chromeHidden.value = false
    report(true)
  }
)

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId)
})
</script>

<template>
  <div class="reader">
    <header class="bar top" :class="{ hide: chromeHidden }">
      <button class="icon-btn" @click="$emit('back')">‹ 书架</button>
      <span class="bar-title">{{ bookTitle }}</span>
      <div class="bar-right">
        <button class="icon-btn" @click="$emit('toc')">目录</button>
        <button class="icon-btn" @click="$emit('settings')">Aa</button>
      </div>
    </header>

    <div ref="scrollerEl" class="scroller" @scroll.passive="onScroll">
      <article class="paper" :style="paperStyle">
        <section v-for="(sec, k) in sections" :key="sec.i" :ref="(el) => setSec(k, el)" class="chapter">
          <h2 class="chapter-title">{{ sec.title }}</h2>
          <p v-for="(p, pi) in sec.paragraphs" :key="pi" class="para">{{ p }}</p>
        </section>

        <div class="tail">
          <button v-if="hasMore" class="btn-ghost" @click="$emit('advance')">继续下一章</button>
          <p v-else class="tail-end">已经读到最后一章</p>
        </div>
      </article>
    </div>

    <footer class="bar bottom" :class="{ hide: chromeHidden }">
      <span class="pos">{{ currentChapter + 1 }} / {{ totalChapters }}</span>
      <span class="track"><i :style="{ width: posPct + '%' }"></i></span>
      <span class="pos">{{ posPct }}%</span>
    </footer>
  </div>
</template>

<style scoped>
.reader {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg);
}

.scroller {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
}

.paper {
  margin: 0 auto;
  padding: calc(58px + env(safe-area-inset-top)) 22px calc(72px + env(safe-area-inset-bottom));
  color: var(--fg);
}

.chapter-title {
  font-family: var(--serif);
  font-size: 1.18em;
  font-weight: 600;
  line-height: 1.6;
  margin: 2.2em 0 1.1em;
  text-align: center;
  letter-spacing: 0.02em;
}

.chapter:first-child .chapter-title {
  margin-top: 0.6em;
}

.para {
  margin: 0 0 0.85em;
  text-indent: 2em;
  text-align: justify;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.tail {
  margin: 2.4em 0 1em;
  display: flex;
  justify-content: center;
}

.tail-end {
  font-size: 0.82em;
  color: var(--muted);
  margin: 0;
}

/* ===== 上下两条栏 ===== */
.bar {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 8px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  background: color-mix(in srgb, var(--bg) 82%, transparent);
  transition: transform 0.24s ease, opacity 0.24s ease;
}

.bar.top {
  top: 0;
  padding: calc(6px + env(safe-area-inset-top)) 8px 6px;
  border-bottom: 1px solid var(--line);
}

.bar.bottom {
  bottom: 0;
  padding: 8px 18px calc(8px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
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
  font-size: 13px;
  color: var(--fg-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bar-right {
  display: flex;
  gap: 2px;
}

.pos {
  font-size: 11px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.track {
  flex: 1;
  height: 2px;
  border-radius: 2px;
  background: var(--line);
  overflow: hidden;
}

.track i {
  display: block;
  height: 100%;
  background: var(--accent);
  border-radius: 2px;
  transition: width 0.25s ease;
}
</style>
