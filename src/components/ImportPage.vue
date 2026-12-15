<script setup>
import { computed, reactive, ref } from 'vue'
import { detectEncoding, decode } from '../core/encoding'
import { buildChapters } from '../core/chapter'
import { sceneVars } from '../core/scenes'

const props = defineProps({
  items: { type: Array, default: () => [] },
  recent: { type: Array, default: () => [] },
  commit: { type: Function, required: true },
  scene: { type: Object, default: null }
})

const tone = computed(() => sceneVars(props.scene, 0.68))

const emit = defineEmits(['back', 'open', 'toast', 'done'])

const ENCODINGS = [
  { id: 'utf-8', label: 'UTF-8（自动）' },
  { id: 'gb18030', label: 'GBK / GB18030' },
  { id: 'utf-16le', label: 'UTF-16 LE' },
  { id: 'big5', label: 'Big5 繁体' }
]

const DUP_MODES = [
  { id: 'skip', label: '跳过' },
  { id: 'replace', label: '覆盖' },
  { id: 'copy', label: '保留副本' }
]

const fileInput = ref(null)
const entries = ref([])
const dragOver = ref(false)
const working = ref(false)
const done = ref(null)

const pending = computed(() => entries.value.filter((e) => !e.error))
const canCommit = computed(() =>
  pending.value.some((e) => (e.dupBook ? e.dupMode : 'new') !== 'skip')
)

const commitLabel = computed(() => {
  const n = pending.value.filter((e) => (e.dupBook ? e.dupMode : 'new') !== 'skip').length
  if (working.value) return '正在写入…'
  if (!n) return '没有可导入的文件'
  return n === 1 ? '导入这本书' : `导入 ${n} 本书`
})

function pick() {
  fileInput.value && fileInput.value.click()
}

function encLabel(enc) {
  const hit = ENCODINGS.find((e) => e.id === enc)
  return hit ? hit.label.split('（')[0] : enc
}

function formatChars(n) {
  if (!n) return '0 字'
  return n >= 10000 ? `${(n / 10000).toFixed(1)} 万字` : `${n} 字`
}

function previewOf(full) {
  const lines = full.split(/\r?\n+/).map((s) => s.trim()).filter(Boolean).slice(0, 6).join(' ')
  return lines.length > 130 ? lines.slice(0, 130) + '…' : lines
}

/* 解析单个文件：识别编码 → 解码 → 分章 → 出预览 */
async function parse(entry, forcedEncoding) {
  entry.status = 'parsing'
  entry.error = ''
  try {
    if (!entry.buffer) entry.buffer = await entry.file.arrayBuffer()
    if (!entry.buffer.byteLength) throw new Error('文件是空的')
    const enc = forcedEncoding || detectEncoding(entry.buffer)
    const full = decode(entry.buffer, enc)
    if (!full.trim()) throw new Error('没有可读的文字内容')
    entry.encoding = enc
    entry.chars = full.length
    entry.chapters = buildChapters(full)
    entry.preview = previewOf(full)
    entry.status = 'ready'
  } catch (e) {
    entry.status = 'error'
    entry.error = e && e.message ? e.message : String(e)
    entry.chapters = []
    entry.preview = ''
  }
}

function makeEntry(file) {
  const title = file.name.replace(/\.[^.]+$/, '').trim() || '未命名'
  const dupBook = props.items.find((b) => b.fileName === file.name) || null
  return {
    key: file.name + ':' + file.size + ':' + Math.random().toString(36).slice(2, 6),
    file,
    name: file.name,
    title,
    size: file.size,
    buffer: null,
    encoding: '',
    chars: 0,
    chapters: [],
    preview: '',
    dupBook,
    dupMode: 'skip',
    status: 'queued',
    error: ''
  }
}

async function addFiles(fileList) {
  const list = Array.from(fileList || [])
  if (!list.length) return
  const fresh = []
  for (const file of list) {
    const ok = /\.(txt|md|markdown|log|text)$/i.test(file.name) || (file.type || '').startsWith('text/')
    if (!ok) {
      emit('toast', `「${file.name}」不是文本文件，已跳过`)
      continue
    }
    const entry = reactive(makeEntry(file))
    // 同一批里同名重复：直接按副本处理
    if (entries.value.some((x) => x.name === entry.name) && !entry.dupBook) entry.dupMode = 'copy'
    entries.value.push(entry)
    fresh.push(entry)
  }
  for (const entry of fresh) await parse(entry)
}

function onChange(e) {
  const list = e.target.files
  if (list && list.length) addFiles(list)
  e.target.value = ''
}

function onDrop(e) {
  dragOver.value = false
  if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files)
}

function reparse(entry) {
  parse(entry, entry.encoding)
}

function retry(entry) {
  entry.buffer = null
  parse(entry)
}

function removeEntry(entry) {
  entries.value = entries.value.filter((x) => x.key !== entry.key)
}

function buildPlan() {
  const out = []
  for (const e of entries.value) {
    if (e.error) continue
    const mode = e.dupBook ? e.dupMode : 'new'
    if (mode === 'skip') continue
    out.push({
      buffer: e.buffer,
      title: mode === 'copy' ? `${e.title}（2）` : e.title,
      fileName: e.name,
      encoding: e.encoding,
      charCount: e.chars,
      chapterCount: e.chapters.length,
      // 目录要写进 IndexedDB，必须转成纯数据，响应式代理无法被结构化克隆
      toc: JSON.parse(JSON.stringify(e.chapters)),
      replaceId: mode === 'replace' && e.dupBook ? e.dupBook.id : null
    })
  }
  return out
}

async function doCommit() {
  const plan = buildPlan()
  if (!plan.length || working.value) return
  working.value = true
  try {
    const r = await props.commit(plan)
    done.value = { count: r.count, ids: r.ids || [] }
    entries.value = []
    emit('done')
  } catch (e) {
    emit('toast', '导入失败：' + (e && e.message ? e.message : e))
  } finally {
    working.value = false
  }
}

function openFirst() {
  const id = done.value && done.value.ids && done.value.ids[0]
  if (id) emit('open', id)
}
</script>

<template>
  <div class="import" :style="tone">
    <header class="page-head">
      <button class="icon-btn" aria-label="返回书架" @click="$emit('back')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <span class="page-title">导入长文本</span>
      <span class="page-note">TXT · MD</span>
    </header>

    <!-- 完成态 -->
    <div v-if="done" class="done-wrap">
      <div class="done-mark">
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 12.5l4.6 4.6L19 6.5" />
        </svg>
      </div>
      <p class="done-title">已导入 {{ done.count }} 本</p>
      <p class="done-sub">文件已存在这台设备上，随时点开就能读。</p>
      <div class="done-actions">
        <button class="btn-primary wide" @click="openFirst">开始阅读</button>
        <button class="btn-ghost wide" @click="$emit('back')">去书架</button>
      </div>
    </div>

    <template v-else>
      <div class="body">
        <button
          class="dropzone"
          :class="{ over: dragOver }"
          @click="pick"
          @dragover.prevent="dragOver = true"
          @dragleave="dragOver = false"
          @drop.prevent="onDrop"
        >
          <span class="dz-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 16V5" />
              <path d="M7.5 9.5 12 5l4.5 4.5" />
              <path d="M4.5 16v1.8A1.7 1.7 0 0 0 6.2 19.5h11.6a1.7 1.7 0 0 0 1.7-1.7V16" />
            </svg>
          </span>
          <span class="dz-title">选择文件</span>
          <span class="dz-sub">也可以把 txt / md 拖进来，支持多选</span>
        </button>
        <input
          ref="fileInput"
          type="file"
          accept=".txt,.md,.markdown,.log,.text,text/plain"
          multiple
          hidden
          @change="onChange"
        />

        <p class="auto-note">编码自动识别，乱码可以在下面手动换。</p>

        <ul v-if="entries.length" class="queue">
          <li v-for="e in entries" :key="e.key" class="qitem">
            <div class="q-top">
              <span class="q-name">{{ e.name }}</span>
              <button class="q-x" aria-label="移除" @click="removeEntry(e)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <p v-if="e.status === 'parsing'" class="q-status">正在解析…</p>
            <p v-else-if="e.error" class="q-error">
              {{ e.error }}
              <button class="q-retry" @click="retry(e)">重试</button>
            </p>
            <template v-else>
              <p class="q-meta">
                {{ e.chapters.length }} 章 · {{ formatChars(e.chars) }} ·
                {{ e.encoding === 'utf-8' ? 'UTF-8' : encLabel(e.encoding) }}
              </p>
              <p v-if="e.preview" class="q-preview">{{ e.preview }}</p>
            </template>

            <div class="q-tools">
              <select class="q-enc" :value="e.encoding" @change="e.encoding = $event.target.value; reparse(e)">
                <option v-for="enc in ENCODINGS" :key="enc.id" :value="enc.id">{{ enc.label }}</option>
              </select>
              <div v-if="e.dupBook" class="dup">
                <span class="dup-note">书架已有同名</span>
                <button
                  v-for="m in DUP_MODES"
                  :key="m.id"
                  class="chip tiny"
                  :class="{ on: e.dupMode === m.id }"
                  @click="e.dupMode = m.id"
                >
                  {{ m.label }}
                </button>
              </div>
            </div>
          </li>
        </ul>

        <div v-else class="hint-card">
          <p class="hint-line">导入后进度自动保存，下次点开接着读。</p>
          <p class="hint-line dim">文件不上传、不联网，全部留在这台设备的浏览器里。</p>
        </div>

        <div v-if="recent.length" class="recent">
          <p class="recent-title">最近导入</p>
          <p v-for="(r, i) in recent" :key="i" class="recent-item">
            <span class="recent-name">{{ r.title }}</span>
            <span class="recent-meta">{{ r.chapters }} 章 · {{ r.time }}</span>
          </p>
        </div>
      </div>

      <footer v-if="entries.length" class="commit-bar">
        <span class="count">共 {{ entries.length }} 个文件</span>
        <button class="btn-primary" :disabled="!canCommit || working" @click="doCommit">{{ commitLabel }}</button>
      </footer>
    </template>
  </div>
</template>

<style scoped>
.import {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.page-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: calc(12px + env(safe-area-inset-top)) 14px 8px 6px;
  flex: none;
}

.page-title {
  flex: 1;
  font-family: var(--serif);
  font-size: 15.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.page-note {
  font-size: 10.5px;
  letter-spacing: 0.14em;
  color: var(--muted);
  padding-right: 8px;
}

.body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px 16px 20px;
}

/* ===== 拖拽区 ===== */
.dropzone {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 30px 20px 28px;
  border-radius: var(--radius);
  border: 1px dashed var(--accent-line);
  background: var(--paper-bg);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  transition: border-color 0.18s, background 0.18s, transform 0.18s var(--ease);
}
.dropzone.over {
  border-color: var(--accent);
  background: var(--accent-soft);
  transform: scale(0.995);
}
.dropzone:active {
  transform: scale(0.995);
}

.dz-icon {
  width: 46px;
  height: 46px;
  border-radius: 15px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  background: var(--accent-soft);
  margin-bottom: 2px;
}

.dz-title {
  font-size: 14.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.dz-sub {
  font-size: 11.5px;
  color: var(--muted);
}

.auto-note {
  margin: 12px 2px 0;
  font-size: 11px;
  color: var(--muted);
  letter-spacing: 0.02em;
}

/* ===== 队列 ===== */
.queue {
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.qitem {
  padding: 14px;
  border-radius: var(--radius-sm);
  background: var(--paper-bg);
  border: 1px solid var(--line-soft);
}

.q-top {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.q-name {
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.q-x {
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
}
.q-x:active {
  background: var(--danger-soft);
  color: var(--danger);
}

.q-status {
  margin: 8px 0 0;
  font-size: 11.5px;
  color: var(--accent);
}

.q-error {
  margin: 8px 0 0;
  font-size: 11.5px;
  color: var(--danger);
}

.q-retry {
  margin-left: 8px;
  font-size: 11.5px;
  color: var(--accent);
  text-decoration: underline;
}

.q-meta {
  margin: 6px 0 0;
  font-size: 11px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.q-preview {
  margin: 8px 0 0;
  font-size: 11.5px;
  line-height: 1.75;
  color: var(--fg-soft);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.q-tools {
  margin-top: 11px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.q-enc {
  height: 32px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid var(--line);
  background: var(--bg-elev);
  font-size: 12px;
  color: var(--fg-soft);
  appearance: none;
}

.dup {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.dup-note {
  font-size: 10.5px;
  color: var(--muted);
}

.chip.tiny {
  height: 28px;
  padding: 0 11px;
  font-size: 11.5px;
  background: var(--bg-elev);
}

/* ===== 提示与最近 ===== */
.hint-card {
  margin: 16px 2px 0;
  padding: 14px 16px;
  border-radius: var(--radius-sm);
  background: var(--paper-bg);
  border: 1px solid var(--line-soft);
}

.hint-line {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.85;
  color: var(--fg-soft);
}
.hint-line.dim {
  color: var(--muted);
}

.recent {
  margin: 22px 2px 0;
  padding: 12px 14px 4px;
  border-radius: var(--radius);
  background: var(--paper-bg);
  border: 1px solid var(--line-soft);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.recent-title {
  margin: 0 0 8px;
  font-size: 10.5px;
  letter-spacing: 0.14em;
  color: var(--muted);
}

.recent-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 0;
  padding: 9px 0;
  border-bottom: 1px solid var(--line-soft);
}

.recent-name {
  font-size: 12.5px;
  font-family: var(--serif);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.recent-meta {
  flex: none;
  font-size: 10.5px;
  color: var(--muted);
}

/* ===== 底栏 ===== */
.commit-bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line-soft);
  background: color-mix(in srgb, var(--bg) 86%, transparent);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}

.count {
  flex: 1;
  font-size: 11.5px;
  color: var(--muted);
}

.commit-bar .btn-primary {
  height: 42px;
  padding: 0 20px;
  font-size: 14px;
}

/* ===== 完成态 ===== */
.done-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 20px 30px 60px;
  gap: 10px;
}

.done-mark {
  width: 70px;
  height: 70px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  background: var(--accent-soft);
  border: 1px solid var(--accent-line);
  margin-bottom: 8px;
}

.done-title {
  margin: 0;
  font-family: var(--serif);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.done-sub {
  margin: 0 0 18px;
  font-size: 12px;
  color: var(--muted);
}

.done-actions {
  width: 100%;
  max-width: 300px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.btn-primary.wide,
.btn-ghost.wide {
  width: 100%;
  height: 48px;
}
</style>
