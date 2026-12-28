<script setup>
import { ref, onMounted, nextTick, watch, onBeforeUnmount } from 'vue'
import ChapterFlow from './ChapterFlow.vue'
import { mapFromParagraphs, locateOffset, clampOffset } from '../core/readerText'

const props = defineProps({
  sections: { type: Array, default: () => [] },
  settings: { type: Object, required: true },
  moreBelow: { type: Boolean, default: false },
  totalChapters: { type: Number, default: 1 },
  focusI: { type: Number, default: 0 },
  startOffset: { type: Number, default: null },
  restoreRatio: { type: Number, default: 0 }
})

const emit = defineEmits(['progress', 'needMore', 'toggleChrome', 'userScroll'])

const scrollerEl = ref(null)
const sectionEls = []
const READ_LINE = 72
let keep = null
let shownIds = []
let growing = false
let touched = false
let lastTop = 0
let rafId = 0
let timerId = 0
let downX = 0
let downY = 0
let downAt = 0

const maps = new WeakMap()
function mapOf(sec) {
  if (!sec) return mapFromParagraphs([])
  let m = maps.get(sec)
  if (!m) {
    m = mapFromParagraphs(sec.paragraphs)
    maps.set(sec, m)
  }
  return m
}

function setSec(k, el) {
  sectionEls[k] = el || null
}

function topOf(el) {
  const sc = scrollerEl.value
  if (!sc || !el) return 0
  return el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop
}

function textRectAt(pEl, localOffset) {
  const walker = document.createTreeWalker(pEl, NodeFilter.SHOW_TEXT)
  const node = walker.nextNode()
  if (!node) return pEl.getBoundingClientRect()
  const range = document.createRange()
  const n = Math.max(0, Math.min(node.data.length, localOffset))
  range.setStart(node, n)
  if (n < node.data.length) range.setEnd(node, n + 1)
  else range.collapse(true)
  const rect = range.getClientRects()[0] || range.getBoundingClientRect() || pEl.getBoundingClientRect()
  return rect
}

function placeAt(k, offset, ratioFallback = 0) {
  const sc = scrollerEl.value
  const el = sectionEls[k]
  const sec = props.sections[k]
  if (!sc || !el || !el.isConnected || !sec) return false
  const map = mapOf(sec)
  const targetOffset = Number.isFinite(offset)
    ? clampOffset(map, offset)
    : Math.round(clampOffset(map, map.length * (Number(ratioFallback) || 0)))
  const loc = locateOffset(map, targetOffset)
  const scRect = sc.getBoundingClientRect()
  let y = topOf(el) - READ_LINE

  if (targetOffset > 0 || loc.paraIndex > 0) {
    const pEl = el.querySelector(`p[data-pi="${loc.paraIndex}"]`)
    if (pEl) {
      const r = textRectAt(pEl, loc.localOffset)
      if (r && (r.height || r.width || r.top)) y = r.top - scRect.top + sc.scrollTop - READ_LINE
    }
  }
  sc.scrollTop = Math.max(0, y)
  lastTop = sc.scrollTop
  return true
}

function placeFocus() {
  const k = Math.max(0, props.sections.findIndex((s) => s.i === props.focusI))
  const sec = props.sections[k]
  const map = mapOf(sec)
  const off = Number.isFinite(props.startOffset)
    ? props.startOffset
    : Math.round(map.length * (Number(props.restoreRatio) || 0))
  return placeAt(k, off, props.restoreRatio)
}

function measure() {
  const sc = scrollerEl.value
  if (!sc) return null
  const line = sc.scrollTop + READ_LINE
  let k = 0
  for (let i = 0; i < props.sections.length; i++) {
    const el = sectionEls[i]
    if (!el || !el.isConnected) continue
    if (line + 2 >= topOf(el)) k = i
  }
  const el = sectionEls[k]
  const sec = props.sections[k]
  if (!el || !sec || !el.isConnected) return null
  const t = topOf(el)
  const h = Math.max(1, el.offsetHeight)
  const ratio = Math.min(1, Math.max(0, (line - t) / h))
  const map = mapOf(sec)
  const charOffset = clampOffset(map, Math.round(ratio * map.length))
  const paraIndex = locateOffset(map, charOffset).paraIndex
  return { index: sec.i, ratio, charOffset, paraIndex }
}

function report(user = false) {
  const m = measure()
  if (!m) return
  keep = { i: m.index }
  emit('progress', { ...m, user })
}

function onScroll() {
  if (rafId) return
  rafId = requestAnimationFrame(() => {
    rafId = 0
    const sc = scrollerEl.value
    if (!sc) return
    const top = sc.scrollTop
    if (Math.abs(top - lastTop) > 8) emit('userScroll', top - lastTop)
    lastTop = top
    report(true)
    if (!growing && props.moreBelow && sc.scrollHeight - (top + sc.clientHeight) < 800) {
      growing = true
      emit('needMore')
    }
  })
}

function onDown(e) {
  touched = true
  downX = e.clientX
  downY = e.clientY
  downAt = Date.now()
}

function onUp(e) {
  const moved = Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY)
  if (moved > 12 || Date.now() - downAt > 340) return
  const sel = window.getSelection()
  if (sel && String(sel).length) return
  const sc = scrollerEl.value
  const w = sc ? sc.clientWidth : window.innerWidth
  const frac = w ? (e.clientX - (sc ? sc.getBoundingClientRect().left : 0)) / w : 0.5
  if (frac >= 0.3 && frac <= 0.7) emit('toggleChrome')
  else if (frac < 0.3) step(-1)
  else step(1)
}

function step(dir) {
  const sc = scrollerEl.value
  if (!sc) return
  touched = true
  sc.scrollTop = Math.max(0, Math.min(sc.scrollHeight - sc.clientHeight, sc.scrollTop + dir * sc.clientHeight * 0.85))
  lastTop = sc.scrollTop
  report(true)
}

onMounted(async () => {
  await nextTick()
  shownIds = props.sections.map((s) => s.i)
  placeFocus()
  report()
  let n = 0
  const settle = () => {
    if (touched || n >= 6) return
    n += 1
    placeFocus()
    report()
    requestAnimationFrame(settle)
  }
  requestAnimationFrame(settle)
  timerId = setTimeout(() => {
    if (touched) return
    placeFocus()
    report()
  }, 120)
})

watch(
  () => props.sections.map((s) => s.i).join(','),
  async () => {
    const sc = scrollerEl.value
    if (!sc) return
    growing = false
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
        report(false)
        return
      }
    }
    report(false)
  }
)

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId)
  clearTimeout(timerId)
})
</script>

<template>
  <div
    ref="scrollerEl"
    class="scroller"
    @scroll.passive="onScroll"
    @pointerdown="onDown"
    @pointerup="onUp"
  >
    <div class="scroll-flow" :style="{ maxWidth: settings.pageWidth + 'px' }">
      <section
        v-for="(sec, k) in sections"
        :key="sec.i"
        :ref="(el) => setSec(k, el)"
        class="chapter"
        :data-i="sec.i"
      >
        <ChapterFlow :chapter="sec" />
      </section>
      <div class="tail">
        <p v-if="!moreBelow" class="tail-end">全书读完</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scroller {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
  overflow-anchor: none;
  padding: calc(64px + env(safe-area-inset-top)) 0 calc(84px + env(safe-area-inset-bottom));
}

.scroll-flow {
  margin: 0 auto;
  padding: 0 var(--page-pad-x, 22px);
}

.chapter {
  margin: 0 0 2.2em;
}

.chapter:last-of-type {
  margin-bottom: 0.4em;
}

.tail {
  margin: 1.8em 0 0.4em;
  text-align: center;
}

.tail-end {
  margin: 0;
  font-size: 13px;
  color: var(--muted);
  letter-spacing: 0.06em;
}
</style>
