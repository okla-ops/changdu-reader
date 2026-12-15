<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import Splash from './components/Splash.vue'
import Backdrop from './components/Backdrop.vue'
import Welcome from './components/Welcome.vue'
import Bookshelf from './components/Bookshelf.vue'
import ImportPage from './components/ImportPage.vue'
import Reader from './components/Reader.vue'
import TocPanel from './components/TocPanel.vue'
import SettingsPanel from './components/SettingsPanel.vue'
import BackupPanel from './components/BackupPanel.vue'
import BottomNav from './components/BottomNav.vue'
import { books, files, progress } from './core/storage'
import { detectEncoding, decode } from './core/encoding'
import { buildChapters, chapterParagraphs } from './core/chapter'
import { applyTheme } from './core/themes'
import { pickScenes, getScene, sceneVars } from './core/scenes'

const SETTINGS_KEY = 'changdu:settings'
const ENTERED_KEY = 'changdu:entered'
const RECENT_KEY = 'changdu:recent'

const DEFAULT_SETTINGS = {
  theme: 'paper',
  texture: '',
  fontSize: 19,
  lineHeight: 1.95,
  pageWidth: 720,
  fontFamily: 'serif',
  cardAlpha: 0.9,
  pure: false,
  /* 背景微动：整屏背景极慢漂移，关掉就完全静止（省电 / 头晕） */
  motion: true
}

/* 老版本的三套配色映射到新的氛围主题，避免升级后一片空白 */
const THEME_MIGRATE = { paper: 'paper', sepia: 'parchment', dark: 'graphite' }

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const saved = JSON.parse(raw)
    const merged = {
      ...DEFAULT_SETTINGS,
      ...saved,
      theme: THEME_MIGRATE[saved.theme] || saved.theme || 'paper'
    }
    /* 老版本的图纹是压在卡片里的水印，卡片几乎不透明；
       背景图改成整页铺后要放透一次，否则整页纸把画全挡住。只迁移一次，用户之后可自己调 */
    if (merged.texture && !merged.alphaFit && Number(merged.cardAlpha) > 0.78) {
      merged.cardAlpha = 0.62
      merged.alphaFit = 1
    }
    /* 卡片改成整页纸后，同一浓度会显得更厚，再放透一次 */
    if (merged.texture && !merged.alphaFit2 && Number(merged.cardAlpha) > 0.52) {
      merged.cardAlpha = 0.52
      merged.alphaFit2 = 1
    }
    return merged
  } catch (e) {
    return { ...DEFAULT_SETTINGS }
  }
}

const settings = reactive(loadSettings())
/* 挂载前先把配色写进 CSS 变量，避免欢迎页第一帧是白底 */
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
/* 每次冷启动都先放一遍欢迎页（自动进、可点跳过） */
const booting = ref(true)

/* 壳层三屏各有自己的一张背景：欢迎、书架、导入，一次冷启动抽一组，
   中途切视图不换，真正杀掉 App 重开才换 */
const scenes = pickScenes()
const scene = computed(() => {
  if (booting.value || view.value === 'welcome') return getScene(scenes.splash)
  if (view.value === 'shelf') return getScene(scenes.shelf)
  if (view.value === 'import') return getScene(scenes.import)
  /* 阅读页用自己的那张纸，不再盖场景图 */
  return null
})
const motionOn = computed(() => settings.motion !== false)
/* 场景配色挂到最外层，弹层（外观、目录、备份）也跟着纸色走；
   阅读页 scene 为 null，仍然用用户自己选的那张纸 */
const appTone = computed(() => (scene.value ? sceneVars(scene.value, 0.88) : {}))

const shelf = ref([])
const book = ref(null)
const text = ref('')
const chapters = ref([])
const chapterIndex = ref(0)
const restoreRatio = ref(0)
/* 打开一本 / 从目录点进来，要落到的那一章和它内部的比例。
   窗口里还带着上一章，所以不能默认「第一节就是目标」 */
const focusIndex = ref(0)
const focusRatio = ref(0)
const tocOpen = ref(false)
const settingsOpen = ref(false)
const backupOpen = ref(false)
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

/* 阅读页铺的范围：视口顶那一章前后各留几节。
   上面留一节是为了能往回翻 —— 只给当前和下一章时，从目录跳进某一章后头顶是空的，
   想往上翻根本没东西可滚。下面留几节是为了「这章还没读完就贴到底」不至于发生，
   短章连着来的时候最明显。chapterIndex 由滚动位置一路报上来，范围就自然往前滑。 */
const tailExtra = ref(0)
const jumpSeq = ref(0)
/* 一次铺一整块：目标章上面 4 节、下面 4 节，下面再接、上面不动。
   关键：一次阅读里「上面的内容永不消失」，所以滑动中一个 scrollTop 都不用改，
   也不会重排上方内容 —— 手机上手滑到哪儿字就走到哪儿，不会被拽走、也不会画面定格。
   上面的 4 节给「往回翻」留路；下面不够了就往后面接，接在后面不影响上面的位置。 */
const BLOCK = 9
const winFrom = ref(0)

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
    const ch = chapters.value[i]
    if (!ch) break
    out.push({ i, title: ch.title, paragraphs: chapterParagraphs(text.value, ch) })
  }
  return out
})

/* 铺到的最后一节后面还有章 */
const moreBelow = computed(() => winRange.value.to < chapters.value.length - 1)

/* 导入页把解析好的书目交过来，这里统一写库 */
async function commitImport(plan) {
  const ids = []
  for (const item of plan) {
    const id = item.replaceId || uid()
    if (item.replaceId) await progress.del(id)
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
    chapterIndex.value = clampIndex(p ? p.index : 0)
    restoreRatio.value = p ? p.ratio || 0 : 0
    focusIndex.value = chapterIndex.value
    focusRatio.value = restoreRatio.value
    tailExtra.value = 0
    winFrom.value = clampWin(chapterIndex.value - 4)
    jumpGuard = null
    jumpSeq.value += 1
    book.value = meta
    tocOpen.value = false
    settingsOpen.value = false
    backupOpen.value = false
    view.value = 'reader'
  } catch (e) {
    say('打开失败：' + (e.message || e))
  }
}

/* 从头开始：清掉这本的进度再打开 */
async function onOpenFresh(item) {
  if (!item || !item.id) return
  await progress.del(item.id)
  await loadShelf()
  await onOpen(item)
}

let saveTimer = null
let pending = null

/* 从目录点进来时，把「我要落到第几章」记一下：
   刚铺好的一瞬间，旧位置的滚动透传上来 / 浏览器自己调整滚动，都会报一个别的章号，
   要是照单全收，跳过去的位置当场被顶回去，看着就像点了没反应。 */
let jumpGuard = null

function onProgress(p) {
  if (!book.value) return
  if (jumpGuard) {
    if (p.user || p.index === jumpGuard.i) {
      /* 落到目标章了，或者用户自己又滑走了：以当前为准 */
      jumpGuard = null
    } else if (Date.now() - jumpGuard.at < 2400 && jumpGuard.retry < 3) {
      /* 没落到目标章：重挂一次。第一次照常（上面留 4 节），
         再不行就把目标章直接做成第一节 —— 那样正文顶上一定是它，
         根本不需要把滚动位置写对，iOS 忽略写入也不怕 */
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
  /* 阅读位置就是视口顶那一章：只管进度，不动铺的范围 */
  if (p.index !== chapterIndex.value) chapterIndex.value = p.index
  pending = p
  clearTimeout(saveTimer)
  saveTimer = setTimeout(flush, 450)
}

/* 快到底了但下面还有章：再铺一节出来。
   铺在下面对上面的位置没有任何影响，所以滑动中加也不用改 scrollTop */
function onNeedMore() {
  if (!moreBelow.value) return
  tailExtra.value = Math.min(tailExtra.value + 1, 400)
}

/* 立刻把进度落盘：跳章、重开都要以这一章为准。
   手机上的页面可能被系统回收重载，回来时读的是这份进度，
   要是还存着上次那章，重载后就又“跳回”原处了 */
function saveNow(index, ratio) {
  if (!book.value) return
  clearTimeout(saveTimer)
  pending = { index, ratio }
  flush()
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
  settingsOpen.value = false
  tocOpen.value = false
  view.value = 'shelf'
  await loadShelf()
}

function jumpTo(i) {
  chapterIndex.value = clampIndex(i)
  focusIndex.value = chapterIndex.value
  focusRatio.value = 0
  tailExtra.value = 0
  /* 记下目标章：落位没到位就自己重来，不让它停在原来的位置 */
  winFrom.value = clampWin(chapterIndex.value - 4)
  jumpGuard = { i: chapterIndex.value, at: Date.now(), retry: 0 }
  /* 让阅读页整个重铺一次，才能把选中的那一章顶到视口上 */
  jumpSeq.value += 1
  tocOpen.value = false
  /* 进度当场存成这一章：之后无论怎么重载，回来的都是这一章 */
  saveNow(chapterIndex.value, 0)
}

async function onRemove(item) {
  const ok = window.confirm(`删除《${item.title}》？文件会从本机浏览器里移除。`)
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
    focusIndex.value = 0
    focusRatio.value = 0
    tailExtra.value = 0
    winFrom.value = 0
    jumpGuard = null
    jumpSeq.value += 1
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

onMounted(async () => {
  applyTheme(settings)
  try {
    await loadShelf()
  } catch (e) {
    say('本地存储不可用：' + (e.message || e))
  }
})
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
      :settings="settings"
      :book-title="book ? book.title : ''"
      :more-below="moreBelow"
      :total-chapters="chapters.length"
      :restore-ratio="focusRatio"
      :focus-i="focusIndex"
      @back="closeBook"
      @toc="tocOpen = true"
      @settings="settingsOpen = true"
      @need-more="onNeedMore"
      @progress="onProgress"
    />

    <BottomNav v-if="showNav" :active="navActive" :scene="scene" @nav="go" />

    <TocPanel
      v-if="tocOpen && book"
      :chapters="chapters"
      :current="chapterIndex"
      @pick="jumpTo"
      @close="tocOpen = false"
    />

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
