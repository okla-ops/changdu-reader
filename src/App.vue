<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import Bookshelf from './components/Bookshelf.vue'
import Reader from './components/Reader.vue'
import TocPanel from './components/TocPanel.vue'
import SettingsPanel from './components/SettingsPanel.vue'
import { books, files, progress } from './core/storage'
import { detectEncoding, decode } from './core/encoding'
import { buildChapters, chapterParagraphs } from './core/chapter'

const SETTINGS_KEY = 'changdu:settings'
const DEFAULT_SETTINGS = {
  theme: 'paper',
  fontSize: 19,
  lineHeight: 1.95,
  pageWidth: 720,
  fontFamily: 'serif'
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS }
  } catch (e) {
    return { ...DEFAULT_SETTINGS }
  }
}

const settings = reactive(loadSettings())

const THEME_COLOR = { paper: '#f5f4ef', sepia: '#f1e7d3', dark: '#131317' }

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', THEME_COLOR[theme] || THEME_COLOR.paper)
}

watch(
  settings,
  () => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    } catch (e) {
      /* 隐私模式下写不进去，忽略 */
    }
    applyTheme(settings.theme)
  },
  { deep: true }
)

const shelf = ref([])
const busy = ref(false)
const book = ref(null)
const text = ref('')
const chapters = ref([])
const chapterIndex = ref(0)
const restoreRatio = ref(0)
const tocOpen = ref(false)
const settingsOpen = ref(false)
const toast = ref('')

let toastTimer = null
function say(msg) {
  toast.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 2400)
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

const sections = computed(() => {
  const out = []
  for (let k = 0; k < 2; k++) {
    const i = chapterIndex.value + k
    const ch = chapters.value[i]
    if (!ch) break
    out.push({ i, title: ch.title, paragraphs: chapterParagraphs(text.value, ch) })
  }
  return out
})

const hasMore = computed(() => chapterIndex.value + 2 < chapters.value.length)

async function onImport(fileList) {
  const list = Array.from(fileList || [])
  if (!list.length) return
  busy.value = true
  try {
    for (const file of list) {
      const buffer = await file.arrayBuffer()
      const encoding = detectEncoding(buffer)
      const full = decode(buffer, encoding)
      if (!full.trim()) {
        say(`《${file.name}》是空文件，已跳过`)
        continue
      }
      const toc = buildChapters(full)
      const id = uid()
      await files.put(id, buffer)
      await books.put({
        id,
        title: file.name.replace(/\.[^.]+$/, '') || '未命名',
        fileName: file.name,
        encoding,
        byteLength: buffer.byteLength,
        charCount: full.length,
        chapterCount: toc.length,
        toc,
        addedAt: Date.now()
      })
    }
    await loadShelf()
    say(list.length > 1 ? `已导入 ${list.length} 本` : '已导入')
  } catch (e) {
    say('导入失败：' + (e.message || e))
  } finally {
    busy.value = false
  }
}

async function onOpen(item) {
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
    chapterIndex.value = clampIndex(p ? p.index : 0)
    restoreRatio.value = p ? p.ratio || 0 : 0
    book.value = meta
    tocOpen.value = false
    settingsOpen.value = false
  } catch (e) {
    say('打开失败：' + (e.message || e))
  }
}

let saveTimer = null
let pending = null
function onProgress(p) {
  if (!book.value) return
  pending = p
  clearTimeout(saveTimer)
  saveTimer = setTimeout(flush, 450)
}

async function flush() {
  if (!pending || !book.value) return
  const rec = {
    bookId: book.value.id,
    index: pending.index,
    ratio: pending.ratio,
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
}

function advance() {
  if (!hasMore.value) return
  chapterIndex.value += 1
}

function jumpTo(i) {
  chapterIndex.value = clampIndex(i)
  tocOpen.value = false
}

async function onRemove(item) {
  const ok = window.confirm(`删除《${item.title}》？文件会从本机浏览器中移除。`)
  if (!ok) return
  await books.del(item.id)
  await files.del(item.id)
  await progress.del(item.id)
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
    chapterIndex.value = 0
    restoreRatio.value = 0
    book.value = meta
    settingsOpen.value = false
    await loadShelf()
    say('已按 ' + enc + ' 重新解码')
  } catch (e) {
    say('重新解码失败：' + (e.message || e))
  }
}

function updateSetting({ key, value }) {
  settings[key] = value
}

onMounted(async () => {
  applyTheme(settings.theme)
  try {
    await loadShelf()
  } catch (e) {
    say('本地存储不可用：' + (e.message || e))
  }
})
</script>

<template>
  <div class="app" :data-theme="settings.theme">
    <Bookshelf
      v-if="!book"
      :items="shelf"
      :busy="busy"
      @import="onImport"
      @open="onOpen"
      @remove="onRemove"
      @toast="say"
      @refresh="loadShelf"
    />

    <Reader
      v-else
      :key="book.id + ':' + book.encoding"
      :sections="sections"
      :settings="settings"
      :book-title="book.title"
      :has-more="hasMore"
      :total-chapters="chapters.length"
      :restore-ratio="restoreRatio"
      @back="closeBook"
      @toc="tocOpen = true"
      @settings="settingsOpen = true"
      @advance="advance"
      @progress="onProgress"
    />

    <TocPanel
      v-if="tocOpen && book"
      :chapters="chapters"
      :current="chapterIndex"
      @pick="jumpTo"
      @close="tocOpen = false"
    />

    <SettingsPanel
      v-if="settingsOpen && book"
      :settings="settings"
      :encoding="book.encoding"
      @update="updateSetting"
      @reencode="onReencode"
      @close="settingsOpen = false"
    />

    <div v-if="toast" class="toast">{{ toast }}</div>
  </div>
</template>
