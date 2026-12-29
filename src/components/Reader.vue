<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import ScrollBody from './ScrollBody.vue'
import PageFlipBody from './PageFlipBody.vue'
import { mapFromParagraphs } from '../core/readerText'

const props = defineProps({
  sections: { type: Array, default: () => [] },
  chapterAt: { type: Function, required: true },
  settings: { type: Object, required: true },
  bookTitle: { type: String, default: '' },
  moreBelow: { type: Boolean, default: false },
  totalChapters: { type: Number, default: 1 },
  restoreRatio: { type: Number, default: 0 },
  focusI: { type: Number, default: 0 },
  startOffset: { type: Number, default: null },
  bookmarks: { type: Array, default: () => [] },
  modalOpen: { type: Boolean, default: false }
})

const emit = defineEmits([
  'back',
  'toc',
  'settings',
  'bookmark',
  'search',
  'progress',
  'needMore',
  'jump',
  'restart',
  'patch'
])

const FONT_STACK = {
  serif: 'var(--serif)',
  sans: 'var(--sans)',
  kai: 'var(--kai)'
}

const DARK_THEMES = ['graphite', 'night', 'dusk']
const chromeVisible = ref(true)
const moreOpen = ref(false)
const bodyEl = ref(null)

const initCh = props.chapterAt(props.focusI || 0)
const initMap = mapFromParagraphs(initCh ? initCh.paragraphs : [])
const initOffset = Number.isFinite(props.startOffset)
  ? props.startOffset
  : Math.round(initMap.length * (Number(props.restoreRatio) || 0))

const pos = ref({
  index: props.focusI || 0,
  ratio: props.restoreRatio || 0,
  charOffset: initOffset,
  paraIndex: 0,
  page: 0,
  pages: 0
})

const isPaged = computed(() => (props.settings.pageMode || 'scroll') !== 'scroll')
const hasTexture = computed(() => !!props.settings.texture && !props.settings.pure)
const isNight = computed(() => DARK_THEMES.includes(props.settings.theme))
const isBookmarked = computed(() =>
  props.bookmarks.some((b) => b.index === pos.value.index && b.paraIndex === pos.value.paraIndex)
)

const currentTitle = computed(() => {
  const ch = props.chapterAt(pos.value.index)
  return ch ? ch.title : '正在阅读'
})

const posPct = computed(() => {
  const total = Math.max(1, props.totalChapters)
  return Math.min(100, Math.max(0, Math.round(((pos.value.index + (pos.value.ratio || 0)) / total) * 100)))
})

const chapterPct = computed(() => {
  if (isPaged.value && pos.value.pages > 0) return Math.round((pos.value.page / pos.value.pages) * 100)
  return Math.round((pos.value.ratio || 0) * 100)
})

const seekValue = computed(() => {
  const r =
    isPaged.value && pos.value.pages > 1
      ? pos.value.page / pos.value.pages
      : pos.value.ratio || 0
  return Math.round(Math.min(1, Math.max(0, r)) * 1000)
})

const readerVars = computed(() => {
  const s = props.settings
  const margin = Number(s.marginX) || 22
  const pw = Number(s.pageWidth) || 720
  const veil = hasTexture.value ? Math.min(0.62, Number(s.cardAlpha ?? 0.38) * 0.68) : 0
  return {
    '--font-size': (s.fontSize || 20) + 'px',
    '--line-height': String(s.lineHeight || 1.85),
    '--font-stack': FONT_STACK[s.fontFamily] || FONT_STACK.serif,
    '--para-space': (Number(s.paraSpacing) || 0.85) + 'em',
    '--page-pad-x': `max(${margin}px, calc((100% - ${pw}px) / 2))`,
    '--paper-veil-opacity': String(veil),
    '--page-surface': 'var(--bg-image)',
    '--reader-accent': isNight.value ? '#ff7b5c' : '#e0583c'
  }
})

const dimOpacity = computed(() => {
  const b = Number(props.settings.brightness)
  const v = Number.isFinite(b) ? b : 1
  return Math.max(0, Math.min(0.82, (1 - v) * 0.85))
})

function onProgress(p) {
  pos.value = {
    index: p.index,
    ratio: p.ratio || 0,
    charOffset: Number.isFinite(p.charOffset) ? p.charOffset : 0,
    paraIndex: p.paraIndex || 0,
    page: p.page || 0,
    pages: p.pages || 0
  }
  emit('progress', { ...p, user: !!p.user })
}

function toggleChrome() {
  if (props.modalOpen) return
  moreOpen.value = false
  chromeVisible.value = !chromeVisible.value
}

function onUserScroll(delta) {
  if (chromeVisible.value && !props.modalOpen && delta > 24) {
    chromeVisible.value = false
    moreOpen.value = false
  }
}

function toggleNight() {
  if (isNight.value) emit('patch', { theme: 'parchment', texture: '', pure: false })
  else emit('patch', { theme: 'graphite', texture: '', pure: false })
}

function prevChapter() {
  if (pos.value.index > 0) emit('jump', { index: pos.value.index - 1, charOffset: 0 })
}

function nextChapter() {
  if (pos.value.index < props.totalChapters - 1) emit('jump', { index: pos.value.index + 1, charOffset: 0 })
}

function onSeek(e) {
  const v = Math.max(0, Math.min(1000, Number(e.target.value) || 0)) / 1000
  const ch = props.chapterAt(pos.value.index)
  const map = mapFromParagraphs(ch.paragraphs || [])
  emit('jump', { index: pos.value.index, charOffset: Math.round(map.length * v) })
}

function toggleBookmark() {
  const p = pos.value
  const ch = props.chapterAt(p.index)
  const map = mapFromParagraphs(ch ? ch.paragraphs : [])
  const o = Math.max(0, Math.min(map.length, p.charOffset || 0))
  const s = Math.max(0, o - 26)
  const e = Math.min(map.length, o + 42)
  const excerpt = map.text.slice(s, e).replace(/\n/g, ' ').replace(/^\s+/, '') + (e < map.length ? '…' : '')
  emit('bookmark', {
    index: p.index,
    charOffset: o,
    paraIndex: p.paraIndex || 0,
    chapterTitle: currentTitle.value,
    excerpt: excerpt || '章首位置'
  })
}

function togglePure() {
  emit('patch', { pure: !props.settings.pure })
}

function openSearchFromMore() {
  moreOpen.value = false
  emit('search')
}

function onKey(e) {
  if (props.modalOpen) return
  const tag = e.target && e.target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
  if (!isPaged.value) return
  if (e.key === 'ArrowRight') {
    e.preventDefault()
    bodyEl.value && bodyEl.value.step(1)
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    bodyEl.value && bodyEl.value.step(-1)
  }
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="reader" :class="{ night: isNight, 'has-texture': hasTexture }" :style="readerVars">
    <div class="page-bg"></div>
    <div class="paper-veil"></div>

    <ScrollBody
      v-if="!isPaged"
      ref="bodyEl"
      :sections="sections"
      :settings="settings"
      :more-below="moreBelow"
      :total-chapters="totalChapters"
      :focus-i="pos.index"
      :start-offset="pos.charOffset"
      :restore-ratio="pos.ratio"
      @progress="onProgress"
      @need-more="$emit('needMore')"
      @toggle-chrome="toggleChrome"
      @user-scroll="onUserScroll"
    />

    <PageFlipBody
      v-else
      ref="bodyEl"
      :chapter-at="chapterAt"
      :settings="settings"
      :total-chapters="totalChapters"
      :start-index="pos.index"
      :start-offset="pos.charOffset"
      :restore-ratio="pos.ratio"
      @progress="onProgress"
      @toggle-chrome="toggleChrome"
    />

    <div class="brightness-dim" :style="{ opacity: dimOpacity }"></div>

    <!-- 顶部工具栏 -->
    <header class="top-bar" :class="{ hide: !chromeVisible }" @click.stop>
      <button class="icon-btn" aria-label="返回书架" @click="$emit('back')">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <span class="bar-title">{{ bookTitle }}</span>
      <button
        class="icon-btn"
        :class="{ on: isBookmarked }"
        aria-label="书签"
        :title="isBookmarked ? '取消当前位置书签' : '收藏当前位置'"
        @click="toggleBookmark"
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M6 4.5h12v16l-6-4-6 4z" :fill="isBookmarked ? 'currentColor' : 'none'" />
        </svg>
      </button>
      <button class="icon-btn" aria-label="全文搜索" title="全文搜索" @click="$emit('search')">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
      </button>
    </header>

    <div v-if="moreOpen" class="menu-dismiss" @click="moreOpen = false"></div>
    <div v-if="moreOpen && chromeVisible" class="more-pop" @click.stop>
      <button class="more-item" @click="openSearchFromMore">全文搜索</button>
      <button class="more-item" @click="togglePure">{{ settings.pure ? '显示纸纹背景' : '纯净阅读（去背景）' }}</button>
      <button class="more-item" @click="moreOpen = false; $emit('restart')">从头阅读本书</button>
    </div>

    <!-- 番茄式底部菜单（章节与页码信息只在菜单展开时显示，纯净阅读不留底栏挡字） -->
    <div class="menu-panel" :class="{ hide: !chromeVisible }" @click.stop>
      <footer class="quiet-foot">
        <span class="ch-name">{{ currentTitle }}</span>
        <span class="foot-right">
          <span v-if="isPaged && pos.pages" class="page-mini">{{ pos.page }}/{{ pos.pages }} 页</span>
          <span class="pos">全书 {{ posPct }}%</span>
        </span>
      </footer>
      <div class="chapter-nav">
        <button class="ch-nav-btn" :disabled="pos.index <= 0" @click="prevChapter">上一章</button>
        <div class="seek-wrap">
          <input
            class="seek-range"
            type="range"
            min="0"
            max="1000"
            :value="seekValue"
            aria-label="本章进度"
            @change="onSeek"
          />
          <span class="seek-label">{{ chapterPct }}%</span>
        </div>
        <button class="ch-nav-btn" :disabled="pos.index >= totalChapters - 1" @click="nextChapter">下一章</button>
      </div>

      <div class="menu-tabs">
        <button class="menu-tab" aria-label="目录" @click="$emit('toc')">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
            <path d="M4 6h16M4 12h16M4 18h10" />
          </svg>
          <span>目录</span>
        </button>
        <button class="menu-tab" @click="toggleNight">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
            <path d="M20 14.5A8 8 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />
          </svg>
          <span>{{ isNight ? '日间' : '夜间' }}</span>
        </button>
        <button class="menu-tab" aria-label="阅读设置" @click="$emit('settings')">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" />
          </svg>
          <span>设置</span>
        </button>
        <button class="menu-tab" @click="moreOpen = !moreOpen">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <circle cx="6" cy="12" r="1" fill="currentColor" />
            <circle cx="12" cy="12" r="1" fill="currentColor" />
            <circle cx="18" cy="12" r="1" fill="currentColor" />
          </svg>
          <span>更多</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.reader {
  --reader-accent: #e0583c;
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  background: var(--bg);
  color: var(--fg);
  transition: background 0.2s ease;
}

/* 背景独立一层 + 可调薄纸膜，不挂 fixed、不做磨砂，兼顾图看得见与 iOS 重绘 */
.page-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  background: var(--bg-image);
  pointer-events: none;
}

.paper-veil {
  position: absolute;
  inset: 0;
  z-index: 0;
  background: var(--bg-elev);
  opacity: var(--paper-veil-opacity, 0);
  pointer-events: none;
  transition: opacity 0.2s;
}

.brightness-dim {
  position: absolute;
  inset: 0;
  z-index: 8;
  background: #000;
  pointer-events: none;
}

.top-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 50px;
  padding: calc(5px + env(safe-area-inset-top)) 8px 5px;
  background: var(--bg-elev);
  border-bottom: 1px solid var(--line-soft);
  transition: transform 0.24s var(--ease), opacity 0.2s ease;
}

.top-bar.hide {
  transform: translateY(-112%);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  /* 动画结束后彻底 visibility:hidden，释放 iOS 顶部残留合成层，避免纯净阅读顶部出现模糊带 */
  transition: transform 0.24s var(--ease), opacity 0.2s ease, visibility 0s linear 0.24s;
}

.icon-btn.on {
  color: var(--reader-accent);
}

.bar-title {
  flex: 1;
  min-width: 0;
  text-align: center;
  font-size: 13.5px;
  font-weight: 500;
  color: var(--fg-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 0 6px;
}

.menu-panel {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  background: var(--bg-elev);
  border-top: 1px solid var(--line-soft);
  box-shadow: 0 -8px 26px -22px rgba(0, 0, 0, 0.35);
  padding: 12px 20px calc(12px + env(safe-area-inset-bottom));
  transition: transform 0.24s var(--ease), opacity 0.2s ease;
}

.menu-panel.hide {
  transform: translateY(110%);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: transform 0.24s var(--ease), opacity 0.2s ease, visibility 0s linear 0.24s;
}

.chapter-nav {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 14px;
}

.ch-nav-btn {
  flex: none;
  min-width: 56px;
  height: 30px;
  font-size: 13px;
  color: var(--fg-soft);
}

.ch-nav-btn:first-child {
  text-align: left;
}

.ch-nav-btn:last-child {
  text-align: right;
}

.ch-nav-btn:disabled {
  color: var(--muted);
  opacity: 0.45;
}

.seek-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}

.seek-range {
  flex: 1;
  min-width: 0;
  -webkit-appearance: none;
  appearance: none;
  height: 3px;
  border-radius: 999px;
  background: var(--line);
  outline: none;
}

.seek-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--bg-elev);
  border: 2px solid var(--reader-accent);
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.18);
}

.seek-range::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--bg-elev);
  border: 2px solid var(--reader-accent);
}

.seek-label {
  width: 32px;
  font-size: 11px;
  color: var(--muted);
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.menu-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  align-items: center;
}

.menu-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 48px;
  font-size: 11.5px;
  color: var(--fg-soft);
}

.menu-tab:active {
  color: var(--reader-accent);
}

.menu-dismiss {
  position: fixed;
  inset: 0;
  z-index: 18;
}

.more-pop {
  position: absolute;
  right: 14px;
  bottom: calc(196px + env(safe-area-inset-bottom));
  z-index: 25;
  width: 190px;
  padding: 6px;
  border-radius: 12px;
  background: var(--bg-elev);
  border: 1px solid var(--line-soft);
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.14);
}

.more-item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 11px 12px;
  border-radius: 8px;
  font-size: 13px;
  color: var(--fg);
}

.more-item:active {
  background: var(--line-soft);
}

.quiet-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--muted);
}

.ch-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.foot-right {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  font-variant-numeric: tabular-nums;
}

.pos {
  color: var(--fg-soft);
}
</style>
