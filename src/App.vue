<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import Splash from './components/Splash.vue'
import Backdrop from './components/Backdrop.vue'
import Welcome from './components/Welcome.vue'
import Bookshelf from './components/Bookshelf.vue'
import ImportPage from './components/ImportPage.vue'
import Reader from './components/Reader.vue'
import TocPanel from './components/TocPanel.vue'
import SettingsPanel from './components/SettingsPanel.vue'
import ReaderSettings from './components/ReaderSettings.vue'
import SearchPanel from './components/SearchPanel.vue'
import BackupPanel from './components/BackupPanel.vue'
import BottomNav from './components/BottomNav.vue'
import { books, files, progress, bookmarks as bookmarkStore } from './core/storage'
import { decode } from './core/encoding'
import { buildChapters, chapterParagraphs } from './core/chapter'
import { mapFromParagraphs } from './core/readerText'
import { applyTheme } from './core/themes'
import { pickScenes, getScene, sceneVars } from './core/scenes'

const SETTINGS_KEY = 'changdu:settings'
const ENTERED_KEY = 'changdu:entered'
const RECENT_KEY = 'changdu:recent'

const DEFAULT_SETTINGS = {
  theme: 'parchment',
  texture: '',
  fontSize: 20,
  lineHeight: 1.85,
  pageWidth: 720,
  fontFamily: 'serif',
  cardAlpha: 0.38,
  pure: false,
  motion: true,
  pageMode: 'scroll',
  brightness: 1,
  paraSpacing: 0.85,
  marginX: 22
}

/* 老版本的三套配色映射到主题，避免升级后一片空白 */
const THEME_MIGRATE = { paper: 'paper', sepia: 'parchment', dark: 'graphite' }

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const saved = JSON.parse(raw)
    const merged = {
      ...DEFAULT_SETTINGS,
      ...saved,
      theme: THEME_MIGRATE[saved.theme] || saved.theme || 'parchment'
    }
    if (merged.texture && !merged.alphaFit && Number(merged.cardAlpha) > 0.78) {
      merged.cardAlpha = 0.62
      merged.alphaFit = 1
    }
    /* 番茄式整页纸膜比旧卡片薄，升级后默认放透背景图；只迁一次，用户之后可调 */
    if (!merged.fanqieDefaults) {
      if (!merged.texture) merged.theme = 'parchment'
      if (merged.texture) merged.cardAlpha = 0.38
      merged.fanqieDefaults = 1
    }
    return merged
  } catch (e) {
    return { ...DEFAULT_SETTINGS }
  }
}

const settings = reactive(loadSettings())
applyTheme(settings)

watch(
  settings,
  () => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch (e) {
      /* 隐私模式下写不进去，忽略 */
    }
    applyTheme(settings)
  },
  { deep: true }
)

const entered = ref(localStorage.getItem(ENTERED_KEY) === '1')
const view = ref(entered.value ? 'shelf' : 'welcome')
const booting = ref(true)

const scenes = pickScenes()
const scene = computed(() => {
  if (booting.value || view.value === 'welcome') return getScene(scenes.splash)
  if (view.value === 'shelf') return getScene(scenes.shelf)
  if (view.value === 'import') return getScene(scenes.import)
  return null
})
const motionOn = computed(() => settings.motion !== false)
const appTone = computed(() => (scene.value ? sceneVars(scene.value, 0.88) : {}))

const shelf = ref([])
const book = ref(null)
const text = ref('')
const chapters = ref([])
const chapterIndex = ref(0)
const restoreRatio = ref(0)
const focusIndex = ref(0)
const focusRatio = ref(0)
const focusCharOffset = ref(null)
const tocOpen = ref(false)
const readerSettingsOpen = ref(false)
const settingsOpen = ref(false)
const searchOpen = ref(false)
const backupOpen = ref(false)
const bookmarks = ref([])
const toast = ref('')
const recent = ref(loadRecent())

let toastTimer = null
function say(msg) {
  toast.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 2400)
}

function loadRecent() {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.slice(0, 4) : []
  } catch (e) {
    return []
  }
}

function stampText() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `今天 ${p(d.getHours())}:${p(d.getMinutes())}`
}

function pushRecent(plan) {
  const list = plan
    .slice(0, 3)
    .map((p) => ({ title: p.title, chapters: p.chapterCount || 0, time: stampText() }))
    .concat(recent.value)
    .slice(0, 4)
  recent.value = list
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list))
  } catch (e) {
    /* 忽略 */
  }
}

function markEntered() {
  entered.value = true
  try {
    localStorage.setItem(ENTERED_KEY, '1')
  } catch (e) {
    /* 忽略 */
  }
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

function clampIndex(i) {
  const max = Math.max(0, chapters.value.length - 1)
  const n = Number.isFinite(i) ? Math.floor(i) : 0
  return Math.min(Math.max(0, n), max)
}

async function loadShelf() {
  const [metas, progs] = await Promise.all([books.all(), progress.all()])
  const pm = new Map(progs.map((p) => [p.bookId, p]))
  shelf.value = metas
    .map((m) => {
      const p = pm.get(m.id)
      const total = Math.max(1, m.chapterCount || 1)
      const pos = p ? (p.index + (p.ratio || 0)) / total : 0
      return { ...m, pct: Math.round(Math.min(1, Math.max(0, pos)) * 100) }
    })
    .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))
}

/* 上下滚动模式继续用「窗口只增不减」策略，保证手指滑动不被重排拽走。
   分页模式每次只排当前一章，章节内容由 chapterDataAt 现取并缓存。 */
const BLOCK = 9
const tailExtra = ref(0)
const jumpSeq = ref(0)
const winFrom = ref(0)
let chapterCache = new Map()

function chapterDataAt(i) {
  const n = clampIndex(i)
  if (chapterCache.has(n)) return chapterCache.get(n)
  const ch = chapters.value[n]
  if (!ch) return { i: n, title: '', paragraphs: [] }
  const d = { i: n, title: ch.title, paragraphs: chapterParagraphs(text.value, ch) }
  chapterCache.set(n, d)
  return d
}

function clampWin(i) {
  const last = chapters.value.length - 1
  const maxFrom = Math.max(0, last - BLOCK + 1)
  return Math.max(0, Math.min(maxFrom, i))
}

const winRange = computed(() => {
  const last = chapters.value.length - 1
  if (last < 0) return { from: 0, to: -1 }
  const from = Math.min(winFrom.value, last)
  return { from, to: Math.min(last, from + BLOCK - 1 + tailExtra.value) }
})

const sections = computed(() => {
  const { from, to } = winRange.value
  const out = []
  for (let i = from; i <= to; i++) {
    if (!chapters.value[i]) break
    out.push(chapterDataAt(i))
  }
  return out
})

const moreBelow = computed(() => winRange.value.to < chapters.value.length - 1)
const modalOpen = computed(
  () => tocOpen.value || readerSettingsOpen.value || searchOpen.value || backupOpen.value
)

async function commitImport(plan) {
  const ids = []
  for (const item of plan) {
    const id = item.replaceId || uid()
    if (item.replaceId) {
      await progress.del(id)
      await clearBookBookmarks(id)
    }
    await files.put(id, item.buffer)
    await books.put({
      id,
      title: item.title,
      fileName: item.fileName,
      encoding: item.encoding,
      byteLength: item.buffer.byteLength,
      charCount: item.charCount,
      chapterCount: item.chapterCount,
      toc: item.toc,
      addedAt: Date.now()
    })
    ids.push(id)
  }
  await loadShelf()
  pushRecent(plan)
  return { count: ids.length, ids }
}

async function openById(id) {
  const item = shelf.value.find((s) => s.id === id)
  await onOpen(item || { id })
}

async function loadBookmarksFor(bookId) {
  try {
    bookmarks.value = await bookmarkStore.forBook(bookId)
  } catch (e) {
    bookmarks.value = []
  }
}

async function clearBookBookmarks(bookId) {
  try {
    const list = await bookmarkStore.forBook(bookId)
    for (const b of list) await bookmarkStore.del(b.id)
  } catch (e) {
    /* 老库或无书签时忽略 */
  }
}

async function onOpen(item) {
  if (!item || !item.id) return
  try {
    const meta = await books.get(item.id)
    if (!meta) return
    const f = await files.get(item.id)
    if (!f || !f.data) {
      say('找不到文件内容，请删除后重新导入')
      return
    }
    const full = decode(f.data, meta.encoding)
    let toc = meta.toc
    if (!toc || !toc.length) {
      toc = buildChapters(full)
      meta.toc = toc
      meta.chapterCount = toc.length
      await books.put(meta)
    }
    const p = await progress.get(meta.id)
    text.value = full
    chapters.value = toc
    chapterCache = new Map()
    chapterIndex.value = clampIndex(p ? p.index : 0)
    restoreRatio.value = p ? p.ratio || 0 : 0
    focusIndex.value = chapterIndex.value
    focusRatio.value = restoreRatio.value
    focusCharOffset.value = p && Number.isFinite(p.charOffset) ? p.charOffset : null
    tailExtra.value = 0
    winFrom.value = clampWin(chapterIndex.value - 4)
    jumpGuard = null
    jumpSeq.value += 1
    book.value = meta
    tocOpen.value = false
    readerSettingsOpen.value = false
    searchOpen.value = false
    settingsOpen.value = false
    backupOpen.value = false
    await loadBookmarksFor(meta.id)
    view.value = 'reader'
  } catch (e) {
    say('打开失败：' + (e.message || e))
  }
}

async function onOpenFresh(item) {
  if (!item || !item.id) return
  await progress.del(item.id)
  await loadShelf()
  await onOpen(item)
}

let saveTimer = null
let pending = null
let jumpGuard = null

function onProgress(p) {
  if (!book.value) return
  if (jumpGuard && settings.pageMode !== 'scroll') jumpGuard = null
  if (jumpGuard) {
    if (p.user || p.index === jumpGuard.i) {
      jumpGuard = null
    } else if (Date.now() - jumpGuard.at < 2400 && jumpGuard.retry < 3) {
      jumpGuard.retry += 1
      jumpGuard.at = Date.now()
      if (jumpGuard.retry >= 2) winFrom.value = Math.min(chapters.value.length - 1, jumpGuard.i)
      chapterIndex.value = jumpGuard.i
      jumpSeq.value += 1
      return
    } else {
      jumpGuard = null
    }
  }
  if (p.index !== chapterIndex.value) chapterIndex.value = p.index
  pending = { index: p.index, ratio: p.ratio || 0, charOffset: p.charOffset }
  clearTimeout(saveTimer)
  saveTimer = setTimeout(flush, 450)
}

function onNeedMore() {
  if (!moreBelow.value) return
  tailExtra.value = Math.min(tailExtra.value + 1, 400)
}

function saveNow(index, ratio, charOffset) {
  if (!book.value) return
  clearTimeout(saveTimer)
  pending = { index, ratio, charOffset }
  flush()
}

async function flush() {
  if (!pending || !book.value) return
  const rec = {
    bookId: book.value.id,
    index: pending.index,
    ratio: pending.ratio,
    charOffset: pending.charOffset,
    updatedAt: Date.now()
  }
  pending = null
  try {
    await progress.put(rec)
  } catch (e) {
    return
  }
  const item = shelf.value.find((s) => s.id === rec.bookId)
  if (item) {
    const total = Math.max(1, book.value.chapterCount || 1)
    item.pct = Math.round(Math.min(1, Math.max(0, (rec.index + rec.ratio) / total)) * 100)
  }
}

async function closeBook() {
  clearTimeout(saveTimer)
  await flush()
  book.value = null
  text.value = ''
  chapters.value = []
  chapterCache.clear()
  settingsOpen.value = false
  readerSettingsOpen.value = false
  searchOpen.value = false
  tocOpen.value = false
  view.value = 'shelf'
  await loadShelf()
}

function jumpToLocation(loc) {
  const rawI = typeof loc === 'object' && loc !== null ? loc.index : loc
  const i = clampIndex(Number(rawI))
  const ch = chapterDataAt(i)
  const map = mapFromParagraphs(ch.paragraphs)
  const off =
    typeof loc === 'object' && loc !== null && Number.isFinite(loc.charOffset)
      ? Math.max(0, Math.min(map.length, Math.floor(loc.charOffset)))
      : 0

  chapterIndex.value = i
  focusIndex.value = i
  focusCharOffset.value = off
  focusRatio.value = map.length ? off / map.length : 0
  tailExtra.value = 0
  winFrom.value = clampWin(i - 4)
  /* 分页用 transform 摆页，不依赖 scrollTop；上下滚动继续启用 iPhone 定位兜底 */
  jumpGuard = settings.pageMode === 'scroll' ? { i, at: Date.now(), retry: 0 } : null
  jumpSeq.value += 1
  tocOpen.value = false
  searchOpen.value = false
  readerSettingsOpen.value = false
  saveNow(i, focusRatio.value, off)
}

async function onToggleBookmark(payload) {
  if (!book.value || !payload) return
  const idx = clampIndex(payload.index)
  const pi = payload.paraIndex || 0
  const existing = bookmarks.value.find((b) => b.index === idx && (b.paraIndex || 0) === pi)
  try {
    if (existing) {
      await bookmarkStore.del(existing.id)
      bookmarks.value = bookmarks.value.filter((b) => b.id !== existing.id)
      say('已移除书签')
    } else {
      const rec = {
        id: uid(),
        bookId: book.value.id,
        index: idx,
        paraIndex: pi,
        charOffset: payload.charOffset || 0,
        chapterTitle: payload.chapterTitle || chapterDataAt(idx).title,
        excerpt: payload.excerpt || '',
        createdAt: Date.now()
      }
      await bookmarkStore.put(rec)
      bookmarks.value = [...bookmarks.value, rec]
      say('已加入书签')
    }
  } catch (e) {
    say('书签保存失败：' + (e.message || e))
  }
}

async function removeBookmark(id) {
  try {
    await bookmarkStore.del(id)
    bookmarks.value = bookmarks.value.filter((b) => b.id !== id)
    say('已删除书签')
  } catch (e) {
    say('删除失败')
  }
}

async function onRemove(item) {
  const ok = window.confirm(`删除《${item.title}》？文件会从本机浏览器里移除。`)
  if (!ok) return
  await books.del(item.id)
  await files.del(item.id)
  await progress.del(item.id)
  await clearBookBookmarks(item.id)
  await loadShelf()
  say('已删除')
}

async function onReencode(enc) {
  if (!book.value) return
  try {
    const f = await files.get(book.value.id)
    if (!f || !f.data) return
    const full = decode(f.data, enc)
    const toc = buildChapters(full)
    const meta = {
      ...book.value,
      encoding: enc,
      charCount: full.length,
      chapterCount: toc.length,
      toc
    }
    await books.put(meta)
    text.value = full
    chapters.value = toc
    chapterCache = new Map()
    chapterIndex.value = 0
    restoreRatio.value = 0
    focusIndex.value = 0
    focusRatio.value = 0
    focusCharOffset.value = 0
    tailExtra.value = 0
    winFrom.value = 0
    jumpGuard = null
    jumpSeq.value += 1
    book.value = meta
    settingsOpen.value = false
    readerSettingsOpen.value = false
    await loadShelf()
    say('已按 ' + enc + ' 重新解码')
  } catch (e) {
    say('重新解码失败：' + (e.message || e))
  }
}

function updateSetting({ key, value }) {
  settings[key] = value
}

function patchSettings(patch) {
  if (!patch) return
  if (patch.pageMode === 'scroll' && settings.pageMode !== 'scroll' && book.value) {
    /* 分页模式不铺多章窗口，切回上下前先按当前章对齐窗口，避免退回旧窗口范围 */
    const cur = clampIndex(chapterIndex.value)
    winFrom.value = clampWin(cur - 4)
    tailExtra.value = 0
    jumpGuard = null
  }
  for (const k of Object.keys(patch)) settings[k] = patch[k]
}

/* ===== 导航 ===== */
function go(key) {
  if (key === 'shelf') {
    settingsOpen.value = false
    backupOpen.value = false
    view.value = 'shelf'
  } else if (key === 'import') {
    settingsOpen.value = false
    backupOpen.value = false
    view.value = 'import'
  } else if (key === 'appearance') {
    backupOpen.value = false
    settingsOpen.value = true
  } else if (key === 'backup') {
    settingsOpen.value = false
    backupOpen.value = true
  }
}

const navActive = computed(() => {
  if (settingsOpen.value) return 'appearance'
  if (backupOpen.value) return 'backup'
  if (view.value === 'import') return 'import'
  return 'shelf'
})

const showNav = computed(() => view.value === 'shelf' || view.value === 'import')

function onGlobalKey(e) {
  if (e.key !== 'Escape') return
  if (searchOpen.value) searchOpen.value = false
  else if (readerSettingsOpen.value) readerSettingsOpen.value = false
  else if (tocOpen.value) tocOpen.value = false
}

onMounted(async () => {
  applyTheme(settings)
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)) } catch (e) { /* 忽略 */ }
  window.addEventListener('keydown', onGlobalKey)
  try {
    await loadShelf()
  } catch (e) {
    say('本地存储不可用：' + (e.message || e))
  }
})

onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKey))
</script>

<template>
  <div class="app" :style="appTone">
    <Transition name="scene">
      <Backdrop v-if="scene" :key="scene.id" :scene="scene" :motion="motionOn ? 1 : 0" />
    </Transition>

    <Splash v-if="booting" :scene="scene" @done="booting = false" />

    <Welcome
      v-if="view === 'welcome'"
      @import="markEntered(); view = 'import'"
      @shelf="markEntered(); view = 'shelf'"
      @backup="markEntered(); view = 'shelf'; backupOpen = true"
    />

    <Bookshelf
      v-else-if="view === 'shelf'"
      :items="shelf"
      :scene="scene"
      @import="view = 'import'"
      @open="onOpen"
      @open-fresh="onOpenFresh"
      @remove="onRemove"
      @backup="backupOpen = true"
      @settings="settingsOpen = true"
      @toast="say"
    />

    <ImportPage
      v-else-if="view === 'import'"
      :items="shelf"
      :scene="scene"
      :recent="recent"
      :commit="commitImport"
      @back="view = 'shelf'"
      @open="openById"
      @toast="say"
      @done="loadShelf"
    />

    <Reader
      v-else
      :key="(book ? book.id + ':' + book.encoding : 'reader') + ':' + jumpSeq"
      :sections="sections"
      :chapter-at="chapterDataAt"
      :settings="settings"
      :book-title="book ? book.title : ''"
      :more-below="moreBelow"
      :total-chapters="chapters.length"
      :restore-ratio="focusRatio"
      :focus-i="focusIndex"
      :start-offset="focusCharOffset"
      :bookmarks="bookmarks"
      :modal-open="modalOpen"
      @back="closeBook"
      @toc="tocOpen = true"
      @settings="readerSettingsOpen = true"
      @bookmark="onToggleBookmark"
      @search="searchOpen = true"
      @need-more="onNeedMore"
      @progress="onProgress"
      @jump="jumpToLocation"
      @restart="book && onOpenFresh(book)"
      @patch="patchSettings"
    />

    <BottomNav v-if="showNav" :active="navActive" :scene="scene" @nav="go" />

    <TocPanel
      v-if="tocOpen && book"
      :chapters="chapters"
      :current="chapterIndex"
      :book-title="book.title"
      :bookmarks="bookmarks"
      @pick="jumpToLocation"
      @remove-bookmark="removeBookmark"
      @close="tocOpen = false"
    />

    <ReaderSettings
      v-if="readerSettingsOpen && book"
      :settings="settings"
      :encoding="book.encoding"
      @patch="patchSettings"
      @reencode="onReencode"
      @close="readerSettingsOpen = false"
    />

    <SearchPanel
      v-if="searchOpen && book"
      :text="text"
      :chapters="chapters"
      :book-title="book.title"
      @pick="jumpToLocation"
      @close="searchOpen = false"
    />

    <!-- 书架「阅读外观」仍然用全局外观面板 -->
    <SettingsPanel
      v-if="settingsOpen"
      :settings="settings"
      :encoding="book ? book.encoding : ''"
      :has-book="!!book"
      @update="updateSetting"
      @reencode="onReencode"
      @close="settingsOpen = false"
    />

    <BackupPanel
      v-if="backupOpen"
      :items="shelf"
      @close="backupOpen = false"
      @toast="say"
      @done="loadShelf"
    />

    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>

<style scoped>
.toast {
  z-index: 120;
}
</style>
