<script setup>
import { ref, shallowRef, computed, onMounted, onBeforeUnmount, nextTick, watch } from 'vue'
import ChapterFlow from './ChapterFlow.vue'
import { mapFromParagraphs, locateOffset, clampOffset } from '../core/readerText'

const props = defineProps({
  chapterAt: { type: Function, required: true },
  settings: { type: Object, required: true },
  totalChapters: { type: Number, default: 1 },
  startIndex: { type: Number, default: 0 },
  startOffset: { type: Number, default: null },
  restoreRatio: { type: Number, default: 0 }
})

const emit = defineEmits(['progress', 'toggleChrome', 'edge'])

const stageEl = ref(null)
const baseColRef = ref(null)
const measureColRef = ref(null)
const toColRef = ref(null)

const boxW = ref(390)
const boxH = ref(844)
const padX = ref(22)
const currentI = ref(0)
const currentPage = ref(0)
const pageCount = ref(1)
const currentChapter = shallowRef(null)
const measureChapter = shallowRef(null)
const trans = ref(null)

let currentMap = mapFromParagraphs([])
let pageStarts = [0]
let turning = false
let queuedDir = 0
let animId = 0
let measureTimer = 0
let unmounted = false

/* 手势状态 */
let tracking = false
let dragging = false
let dragReady = false
let dragEnd = false
let dragDir = 0
let dragP = 0
let downX = 0
let downY = 0
let latestDx = 0
let downAt = 0
let activePointer = null

const mode = computed(() => props.settings.pageMode || 'scroll')

function safePadX() {
  const w = boxW.value
  const margin = Number(props.settings.marginX)
  const mw = Number(props.settings.pageWidth)
  let x = Number.isFinite(margin) ? margin : 22
  if (mw > 0 && w > mw) x = Math.max(x, (w - mw) / 2)
  return Math.max(12, Math.min(Math.round(x), Math.max(12, Math.floor((w - 160) / 2))))
}

function colStyle(p) {
  const w = boxW.value
  const x = padX.value
  return {
    width: w + 'px',
    height: boxH.value + 'px',
    boxSizing: 'border-box',
    paddingTop: 'calc(34px + env(safe-area-inset-top))',
    paddingBottom: 'calc(36px + env(safe-area-inset-bottom))',
    paddingLeft: x + 'px',
    paddingRight: x + 'px',
    columnWidth: Math.max(120, w - 2 * x) + 'px',
    columnGap: 2 * x + 'px',
    columnFill: 'auto',
    /* 用 2D translateX 且不挂 will-change：避免 5000px 宽的整章多栏条被 iOS 当成超宽 GPU 纹理分块降采样，导致局部文字发虚 */
    transform: `translateX(${-Math.round(p * w)}px)`
  }
}

function countPages(colEl) {
  if (!colEl) return 1
  const w = boxW.value
  // 用最后一行文字的右边缘定位最后一页，比 scrollWidth 更不受末尾 column-gap 影响
  const paras = colEl.querySelectorAll('.para')
  const last = paras[paras.length - 1]
  if (last && last.firstChild) {
    try {
      const range = document.createRange()
      range.selectNodeContents(last)
      const rects = range.getClientRects()
      const r = rects[rects.length - 1] || last.getBoundingClientRect()
      if (r && (r.width || r.height)) {
        const relRight = r.right - colEl.getBoundingClientRect().left
        const idx = Math.floor((relRight - padX.value - 0.5) / w)
        if (Number.isFinite(idx) && idx >= 0 && idx < 10000) return idx + 1
      }
    } catch (e) {
      /* 回落 scrollWidth */
    }
  }
  return Math.max(1, Math.round(colEl.scrollWidth / w))
}

function textRangeRect(colEl, map, offset) {
  const loc = locateOffset(map, offset)
  const pEl = colEl.querySelector(`p[data-pi="${loc.paraIndex}"]`)
  if (!pEl) return null
  const walker = document.createTreeWalker(pEl, NodeFilter.SHOW_TEXT)
  const node = walker.nextNode()
  if (!node) return pEl.getBoundingClientRect()
  const range = document.createRange()
  const n = Math.max(0, Math.min(node.data.length, loc.localOffset))
  range.setStart(node, n)
  if (n < node.data.length) range.setEnd(node, n + 1)
  else range.collapse(true)
  return range.getClientRects()[0] || range.getBoundingClientRect() || null
}

function pageOfOffset(colEl, map, offset, n) {
  const r = textRangeRect(colEl, map, offset)
  if (!r) return 0
  const relLeft = r.left - colEl.getBoundingClientRect().left
  const p = Math.floor((relLeft - padX.value + 0.05) / boxW.value)
  return Math.max(0, Math.min(Math.max(0, n - 1), p))
}

function buildPageStarts(colEl, map, n) {
  const starts = new Array(n)
  starts[0] = 0
  for (let p = 1; p < n; p++) {
    let lo = 0
    let hi = map.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (pageOfOffset(colEl, map, mid, n) < p) lo = mid + 1
      else hi = mid
    }
    starts[p] = lo
  }
  return starts
}

function pageForOffset(offset) {
  const o = clampOffset(currentMap, offset)
  let lo = 0
  let hi = pageStarts.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (pageStarts[mid] <= o) lo = mid
    else hi = mid - 1
  }
  return lo
}

function report(user = false) {
  if (!currentChapter.value) return
  const idx = Math.max(0, Math.min(pageCount.value - 1, currentPage.value))
  const co = clampOffset(currentMap, pageStarts[idx] ?? 0)
  let ratio = currentMap.length ? co / currentMap.length : 0
  if (currentI.value === props.totalChapters - 1 && idx === pageCount.value - 1) ratio = 1
  const loc = locateOffset(currentMap, co)
  emit('progress', {
    index: currentI.value,
    ratio,
    charOffset: co,
    paraIndex: loc.paraIndex,
    page: idx + 1,
    pages: pageCount.value,
    user
  })
}

async function layoutAt(index, offset, shouldReport = true) {
  currentI.value = Math.max(0, Math.min(Math.max(0, props.totalChapters - 1), index))
  currentChapter.value = props.chapterAt(currentI.value)
  currentMap = mapFromParagraphs(currentChapter.value ? currentChapter.value.paragraphs : [])
  await nextTick()
  if (unmounted || !baseColRef.value) return
  const n = countPages(baseColRef.value)
  pageCount.value = n
  pageStarts = buildPageStarts(baseColRef.value, currentMap, n)
  currentPage.value = pageForOffset(offset)
  await nextTick()
  if (!unmounted && shouldReport) report(false)
}

function initialOffset(map) {
  if (Number.isFinite(props.startOffset)) return clampOffset(map, props.startOffset)
  return Math.round(map.length * (Number(props.restoreRatio) || 0))
}

function easeOut(t) {
  return 1 - Math.pow(1 - t, 3)
}

function tweenTo(target, duration = 240) {
  return new Promise((resolve) => {
    cancelAnimationFrame(animId)
    if (!trans.value || duration <= 0) {
      if (trans.value) trans.value.p = target
      resolve()
      return
    }
    const start = trans.value.p
    const t0 = performance.now()
    const stepFn = (now) => {
      if (unmounted || !trans.value) {
        resolve()
        return
      }
      const k = Math.min(1, (now - t0) / duration)
      trans.value.p = start + (target - start) * easeOut(k)
      if (k < 1) animId = requestAnimationFrame(stepFn)
      else resolve()
    }
    animId = requestAnimationFrame(stepFn)
  })
}

async function targetFor(dir) {
  const i = currentI.value
  const p = currentPage.value
  const n = pageCount.value
  if (dir > 0) {
    if (p + 1 < n) return { i, p: p + 1, chapter: currentChapter.value }
    if (i + 1 < props.totalChapters) {
      const ch = props.chapterAt(i + 1)
      measureChapter.value = ch
      await nextTick()
      countPages(measureColRef.value)
      measureChapter.value = null
      return { i: i + 1, p: 0, chapter: ch }
    }
    return null
  }
  if (p > 0) return { i, p: p - 1, chapter: currentChapter.value }
  if (i > 0) {
    const ch = props.chapterAt(i - 1)
    measureChapter.value = ch
    await nextTick()
    const count = countPages(measureColRef.value)
    measureChapter.value = null
    return { i: i - 1, p: Math.max(0, count - 1), chapter: ch }
  }
  return null
}

async function commitTrans() {
  const t = trans.value
  if (!t) return
  currentI.value = t.to.i
  currentChapter.value = t.to.chapter
  currentMap = mapFromParagraphs(t.to.chapter.paragraphs || [])
  currentPage.value = t.to.p
  trans.value = null
  await nextTick()
  if (unmounted || !baseColRef.value) return
  const n = countPages(baseColRef.value)
  pageCount.value = n
  pageStarts = buildPageStarts(baseColRef.value, currentMap, n)
  // 目标页若因字体渲染细微差异变化，以页码为准夹紧
  currentPage.value = Math.max(0, Math.min(n - 1, currentPage.value))
  report(true)
}

async function cancelTrans() {
  await tweenTo(0, 170)
  if (unmounted) return
  trans.value = null
  await nextTick()
  report(false)
}

async function turn(dir, fromDrag = false) {
  if (unmounted) return false
  if (turning) {
    if (!fromDrag) queuedDir = dir
    return false
  }
  turning = true
  const target = await targetFor(dir)
  if (!target || unmounted) {
    turning = false
    if (!target) emit('edge', dir)
    return false
  }
  const m = mode.value === 'scroll' ? 'none' : mode.value
  trans.value = {
    mode: m,
    dir,
    p: 0,
    from: { i: currentI.value, p: currentPage.value, chapter: currentChapter.value },
    to: target
  }
  await nextTick()
  if (unmounted) return false
  if (fromDrag) return true
  await tweenTo(1, m === 'curl' ? 300 : m === 'none' ? 0 : 235)
  await commitTrans()
  turning = false
  runQueued()
  return true
}

function runQueued() {
  const q = queuedDir
  queuedDir = 0
  if (q) setTimeout(() => turn(q), 20)
}

async function startDrag(dir) {
  if (turning) return false
  turning = true
  const target = await targetFor(dir)
  if (!target || unmounted) {
    turning = false
    return false
  }
  const m = mode.value === 'scroll' ? 'none' : mode.value
  trans.value = {
    mode: m,
    dir,
    p: 0,
    from: { i: currentI.value, p: currentPage.value, chapter: currentChapter.value },
    to: target
  }
  await nextTick()
  return !unmounted && !!trans.value
}

async function finishDrag() {
  if (!dragging || !trans.value) {
    dragging = false
    dragReady = false
    dragEnd = false
    turning = false
    return
  }
  const complete = dragP > 0.2 || Math.abs(latestDx) > boxW.value * 0.18
  dragging = false
  dragReady = false
  dragEnd = false
  if (complete) {
    trans.value.p = dragP
    await tweenTo(1, Math.max(90, (1 - dragP) * 220))
    await commitTrans()
  } else {
    await cancelTrans()
  }
  turning = false
  runQueued()
}

function onDown(e) {
  if (e.button !== undefined && e.button !== 0) return
  tracking = true
  dragging = false
  dragReady = false
  dragEnd = false
  dragP = 0
  latestDx = 0
  downX = e.clientX
  downY = e.clientY
  downAt = Date.now()
  activePointer = e.pointerId
  try {
    stageEl.value && stageEl.value.setPointerCapture(e.pointerId)
  } catch (err) {
    /* 部分模拟点击没有可捕获指针 */
  }
}

function onMove(e) {
  if (!tracking || activePointer !== e.pointerId) return
  const dx = e.clientX - downX
  const dy = e.clientY - downY
  latestDx = dx
  if (!dragging) {
    if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      dragDir = dx < 0 ? 1 : -1
      dragging = true
      dragReady = false
      startDrag(dragDir).then((ok) => {
        if (!ok) {
          dragging = false
          tracking = false
          return
        }
        dragP = Math.max(0, Math.min(1, (-dragDir * latestDx) / boxW.value))
        if (trans.value) trans.value.p = dragP
        dragReady = true
        if (dragEnd) finishDrag()
      })
    } else if (Math.abs(dy) > 18 && Math.abs(dy) > Math.abs(dx) * 1.2) {
      tracking = false
    }
  } else if (dragReady && trans.value) {
    dragP = Math.max(0, Math.min(1, (-dragDir * dx) / boxW.value))
    trans.value.p = dragP
  }
}

function onUp(e) {
  if (!tracking || activePointer !== e.pointerId) return
  const dx = e.clientX - downX
  const dy = e.clientY - downY
  const dt = Date.now() - downAt
  activePointer = null
  if (dragging) {
    tracking = false
    dragEnd = true
    if (dragReady) finishDrag()
    return
  }
  tracking = false
  const sel = window.getSelection()
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    // 快速轻扫（位移不足 14px 的极端情况之外）
    turn(dx < 0 ? 1 : -1)
    return
  }
  if (Math.abs(dx) > 12 || Math.abs(dy) > 12 || dt > 360) return
  if (sel && String(sel).length) return
  const rect = stageEl.value.getBoundingClientRect()
  const f = (e.clientX - rect.left) / Math.max(1, rect.width)
  if (f >= 0.28 && f <= 0.72) emit('toggleChrome')
  else turn(f < 0.5 ? -1 : 1)
}

function onCancel(e) {
  if (activePointer !== null && e.pointerId !== activePointer) return
  tracking = false
  activePointer = null
  if (dragging && dragReady) finishDrag()
  else if (dragging) {
    dragEnd = true
  }
}

function jumpTo(i, offset) {
  cancelAnimationFrame(animId)
  trans.value = null
  turning = false
  dragging = false
  queuedDir = 0
  const map = mapFromParagraphs(props.chapterAt(i).paragraphs || [])
  return layoutAt(i, offset ?? map.length * (props.restoreRatio || 0), true)
}

onMounted(async () => {
  await nextTick()
  measureMetrics()
  const i = Math.max(0, Math.min(props.totalChapters - 1, props.startIndex || 0))
  const ch = props.chapterAt(i)
  const map = mapFromParagraphs(ch.paragraphs || [])
  await layoutAt(i, initialOffset(map), false)
  report(false)
  window.addEventListener('resize', onResize)
})

function measureMetrics() {
  const el = stageEl.value
  if (!el) return
  const r = el.getBoundingClientRect()
  if (r.width > 100 && r.height > 100) {
    boxW.value = Math.round(r.width)
    boxH.value = Math.round(r.height)
    padX.value = safePadX()
  }
}

let resizeTimer = 0
function onResize() {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => {
    if (unmounted || turning) return
    const keepOffset = pageStarts[currentPage.value] || 0
    measureMetrics()
    layoutAt(currentI.value, keepOffset, true)
  }, 140)
}

watch(
  () => [
    props.settings.fontSize,
    props.settings.lineHeight,
    props.settings.fontFamily,
    props.settings.paraSpacing,
    props.settings.marginX,
    props.settings.pageWidth
  ],
  () => {
    clearTimeout(measureTimer)
    measureTimer = setTimeout(() => {
      if (unmounted) return
      const keepOffset = Number.isFinite(pageStarts[currentPage.value])
        ? pageStarts[currentPage.value]
        : Math.round(currentMap.length * 0.2)
      cancelAnimationFrame(animId)
      trans.value = null
      turning = false
      dragging = false
      padX.value = safePadX()
      layoutAt(currentI.value, keepOffset, true)
    }, 70)
  }
)

onBeforeUnmount(() => {
  unmounted = true
  cancelAnimationFrame(animId)
  clearTimeout(measureTimer)
  clearTimeout(resizeTimer)
  window.removeEventListener('resize', onResize)
})

defineExpose({ step: (dir) => turn(dir), jumpTo })
</script>

<template>
  <div
    ref="stageEl"
    class="paged-viewport"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onCancel"
  >
    <div class="measure-slot" aria-hidden="true">
      <div ref="measureColRef" class="p-col" :style="colStyle(0)">
        <ChapterFlow v-if="measureChapter" :chapter="measureChapter" />
      </div>
    </div>

    <!-- 空闲态：只有当前这一章的一页 -->
    <div v-if="!trans" class="leaf idle-leaf">
      <div ref="baseColRef" class="p-col" :style="colStyle(currentPage)">
        <ChapterFlow v-if="currentChapter" :chapter="currentChapter" />
      </div>
    </div>

    <!-- 过渡态 -->
    <div v-else class="trans-root" :class="{ 'curl-persp': trans.mode === 'curl' }">
      <!-- 平移：前后两页一起动 -->
      <template v-if="trans.mode === 'slide'">
        <div
          class="trans-leaf"
          :style="{ transform: `translate3d(${-trans.dir * trans.p * boxW}px,0,0)`, zIndex: 1 }"
        >
          <div class="p-col" :style="colStyle(trans.from.p)">
            <ChapterFlow :chapter="trans.from.chapter" />
          </div>
        </div>
        <div
          class="trans-leaf"
          :style="{ transform: `translate3d(${-trans.dir * (1 - trans.p) * boxW}px,0,0)`, zIndex: 2 }"
        >
          <div ref="toColRef" class="p-col" :style="colStyle(trans.to.p)">
            <ChapterFlow :chapter="trans.to.chapter" />
          </div>
        </div>
      </template>

      <!-- 覆盖：旧页不动，新页从侧边盖上来 -->
      <template v-else-if="trans.mode === 'cover'">
        <div class="trans-leaf" style="z-index: 1">
          <div class="p-col" :style="colStyle(trans.from.p)">
            <ChapterFlow :chapter="trans.from.chapter" />
          </div>
        </div>
        <div
          class="trans-leaf cover-leaf"
          :style="{
            transform: `translate3d(${trans.dir * (1 - trans.p) * boxW}px,0,0)`,
            zIndex: 3,
            boxShadow: trans.dir > 0 ? '-12px 0 28px rgba(0,0,0,0.18)' : '12px 0 28px rgba(0,0,0,0.18)'
          }"
        >
          <div ref="toColRef" class="p-col" :style="colStyle(trans.to.p)">
            <ChapterFlow :chapter="trans.to.chapter" />
          </div>
        </div>
      </template>

      <!-- 仿真：纸张绕书脊 3D 翻动，底下露出目标页 -->
      <template v-else>
        <div class="trans-leaf" style="z-index: 1">
          <div class="p-col" :style="colStyle(trans.to.p)">
            <ChapterFlow :chapter="trans.to.chapter" />
          </div>
          <div
            class="curl-shade"
            :style="{
              background:
                trans.dir > 0
                  ? 'linear-gradient(to right, rgba(0,0,0,0.24), rgba(0,0,0,0.02) 55%, transparent)'
                  : 'linear-gradient(to left, rgba(0,0,0,0.24), rgba(0,0,0,0.02) 55%, transparent)',
              opacity: Math.max(0, 1 - trans.p)
            }"
          ></div>
        </div>
        <div
          class="curl-leaf"
          :style="{
            transformOrigin: trans.dir > 0 ? 'left center' : 'right center',
            transform: `rotateY(${trans.dir > 0 ? -180 * trans.p : 180 * trans.p}deg)`,
            zIndex: 4
          }"
        >
          <div class="curl-face curl-front">
            <div class="p-col" :style="colStyle(trans.from.p)">
              <ChapterFlow :chapter="trans.from.chapter" />
            </div>
            <div
              class="front-shade"
              :style="{ opacity: trans.p * 0.14, transform: trans.dir > 0 ? 'none' : 'scaleX(-1)' }"
            ></div>
          </div>
          <div class="curl-face curl-back"></div>
        </div>
      </template>
    </div>

    <div class="page-corner-hint" aria-hidden="true"></div>
  </div>
</template>

<style scoped>
.paged-viewport {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  overflow: hidden;
  touch-action: none;
  background: transparent;
}

.leaf,
.trans-leaf {
  position: absolute;
  inset: 0;
  overflow: hidden;
  /* 每一页自己带纸面/纸纹，覆盖和平移时上下两层才不会透出对方的字 */
  background: var(--page-surface, var(--bg));
}

.idle-leaf {
  z-index: 1;
}

.trans-root {
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
}

.trans-leaf {
  will-change: transform;
}

.p-col {
  position: relative;
  margin: 0;
  font-family: var(--font-stack, var(--serif));
  font-size: var(--font-size, 20px);
  line-height: var(--line-height, 1.85);
  color: var(--fg);
  /* 不在超宽多栏条上挂 will-change / 3D 变换，防止 iOS 栅格化降采样糊字 */
  -webkit-font-smoothing: antialiased;
}

.measure-slot {
  position: absolute;
  left: -9999px;
  top: 0;
  width: 0;
  height: 0;
  overflow: visible;
  visibility: hidden;
  pointer-events: none;
}


.curl-persp {
  perspective: 1500px;
  -webkit-perspective: 1500px;
}

.curl-leaf {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  -webkit-transform-style: preserve-3d;
  will-change: transform;
}

.curl-face {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--bg);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.curl-back {
  transform: rotateY(180deg);
  background: linear-gradient(90deg, rgba(0, 0, 0, 0.16), rgba(0, 0, 0, 0.02) 36%, rgba(0, 0, 0, 0) 70%), var(--bg);
}

.front-shade {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(to right, rgba(0, 0, 0, 0.55), transparent 75%);
}

.curl-shade {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
</style>
