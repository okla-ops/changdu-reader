<script setup>
import { computed, ref } from 'vue'
import { useInstall } from '../core/install'
import { coverStyle, firstChar } from '../core/cover'
import { sceneVars } from '../core/scenes'

const props = defineProps({
  items: { type: Array, default: () => [] },
  busy: { type: Boolean, default: false },
  scene: { type: Object, default: null }
})

/* 这一屏自己的背景图带一套配色：行内垫一层柔和纸色（不磨砂），保证字清楚、背景图干净 */
const tone = computed(() => sceneVars(props.scene, 0.78))

const emit = defineEmits(['import', 'open', 'open-fresh', 'remove', 'toast', 'backup', 'settings'])

const { showTip, canPrompt, isIOS, install } = useInstall()

const searchOpen = ref(false)
const query = ref('')
const menuOpen = ref(false)
const sortBy = ref('recent')
const actionTarget = ref(null)

const SORTS = [
  { id: 'recent', label: '最近导入' },
  { id: 'title', label: '书名' },
  { id: 'progress', label: '阅读进度' }
]

const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  let list = props.items
  if (q) {
    list = list.filter(
      (b) =>
        String(b.title || '').toLowerCase().includes(q) ||
        String(b.fileName || '').toLowerCase().includes(q)
    )
  }
  const out = list.slice()
  if (sortBy.value === 'title') out.sort((a, b) => String(a.title).localeCompare(String(b.title), 'zh'))
  else if (sortBy.value === 'progress') out.sort((a, b) => (b.pct || 0) - (a.pct || 0))
  else out.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))
  return out
})

function onInstallTap() {
  menuOpen.value = false
  if (canPrompt.value) {
    install()
  } else if (isIOS.value) {
    emit('toast', '在 Safari 点底部「分享」→「添加到主屏幕」即可安装')
  } else {
    emit('toast', '在浏览器菜单里选「添加到主屏幕」即可安装')
  }
}

function closeSearch() {
  searchOpen.value = false
  query.value = ''
}

function sizeText(b) {
  if (!b.byteLength) return ''
  if (b.byteLength < 1024 * 1024) return `${Math.round(b.byteLength / 1024)} KB`
  return `${(b.byteLength / 1024 / 1024).toFixed(1)} MB`
}

function metaOf(b) {
  const parts = []
  if (b.chapterCount) parts.push(`${b.chapterCount} 章`)
  if (b.charCount) {
    parts.push(b.charCount >= 10000 ? `${(b.charCount / 10000).toFixed(1)} 万字` : `${b.charCount} 字`)
  }
  const s = sizeText(b)
  if (s) parts.push(s)
  return parts.join(' · ')
}

function onAction(kind) {
  const b = actionTarget.value
  actionTarget.value = null
  if (!b) return
  if (kind === 'open') emit('open', b)
  else if (kind === 'fresh') emit('open-fresh', b)
  else if (kind === 'remove') emit('remove', b)
}
</script>

<template>
  <div class="shelf" :style="tone">
    <header class="shelf-head">
      <h1 class="brand-title">书架</h1>
      <div class="head-actions">
        <button class="icon-btn" aria-label="搜索" @click="searchOpen = !searchOpen">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
          </svg>
        </button>
        <button class="icon-btn" aria-label="更多" @click="menuOpen = !menuOpen">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="5.5" cy="12" r="1.6" />
            <circle cx="12" cy="12" r="1.6" />
            <circle cx="18.5" cy="12" r="1.6" />
          </svg>
        </button>
      </div>
    </header>

    <div v-if="searchOpen" class="search-row">
      <input
        v-model="query"
        class="search-input"
        type="search"
        placeholder="搜书名"
        autofocus
      />
      <button class="search-cancel" @click="closeSearch">取消</button>
    </div>

    <!-- 空书架 -->
    <div v-if="!items.length" class="empty">
      <p class="empty-title">书架还是空的</p>
      <p class="empty-desc">导入设备上的 txt 或 md，文件只留在本机。</p>
      <button class="btn-primary" @click="$emit('import')">导入第一本书</button>
      <button class="empty-restore" @click="$emit('backup')">或从备份恢复</button>
    </div>

    <div v-else class="list-wrap">
      <p v-if="query && !shown.length" class="no-result">没有匹配的书</p>

      <ul class="book-list">
        <li v-for="b in shown" :key="b.id" class="book-item">
          <button class="book-open" @click="$emit('open', b)">
            <span class="cover" :style="coverStyle(b.title)">{{ firstChar(b.title) }}</span>
            <span class="info">
              <span class="book-title">{{ b.title }}</span>
              <span class="book-meta">{{ metaOf(b) }}</span>
            </span>
            <span class="book-pct">{{ b.pct }}%</span>
          </button>
          <button class="book-more" aria-label="更多操作" @click.stop="actionTarget = b">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="5.5" cy="12" r="1.5" />
              <circle cx="12" cy="12" r="1.5" />
              <circle cx="18.5" cy="12" r="1.5" />
            </svg>
          </button>
        </li>
      </ul>

      <p class="shelf-note">书籍仅保存在本机 · 重要内容请定期备份</p>
    </div>

    <!-- 顶栏更多菜单 -->
    <div v-if="menuOpen" class="menu-mask" @click="menuOpen = false"></div>
    <div v-if="menuOpen" class="head-menu">
      <p class="menu-title">排序</p>
      <button
        v-for="s in SORTS"
        :key="s.id"
        class="menu-item"
        :class="{ on: sortBy === s.id }"
        @click="sortBy = s.id; menuOpen = false"
      >
        {{ s.label }}
        <svg v-if="sortBy === s.id" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7" />
        </svg>
      </button>
      <div class="menu-sep"></div>
      <button v-if="showTip" class="menu-item" @click="onInstallTap">安装到主屏幕</button>
      <button class="menu-item" @click="menuOpen = false; $emit('settings')">阅读外观</button>
      <button class="menu-item" @click="menuOpen = false; $emit('backup')">备份与恢复</button>
    </div>

    <!-- 单本操作 -->
    <div v-if="actionTarget" class="mask" @click="actionTarget = null"></div>
    <div v-if="actionTarget" class="sheet action-sheet">
      <div class="sheet-grabber"></div>
      <p class="action-name">{{ actionTarget.title }}</p>
      <button class="action-item" @click="onAction('open')">继续阅读</button>
      <button class="action-item" @click="onAction('fresh')">从头开始</button>
      <button class="action-item danger" @click="onAction('remove')">删除这本书</button>
      <button class="action-item cancel" @click="actionTarget = null">取消</button>
    </div>
  </div>
</template>

<style scoped>
.shelf {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  position: relative;
}

/* ===== 顶栏 ===== */
.shelf-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: calc(16px + env(safe-area-inset-top)) 14px 12px 22px;
  flex: none;
}

.brand-title {
  margin: 0;
  font-family: var(--serif);
  font-size: 22px;
  font-weight: 600;
  letter-spacing: 0.12em;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

/* ===== 搜索 ===== */
.search-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 16px 10px 20px;
  flex: none;
}

.search-input {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--paper-bg);
  font-size: 13.5px;
  outline: none;
}
.search-input:focus {
  border-color: var(--accent-line);
}

.search-cancel {
  flex: none;
  font-size: 13px;
  color: var(--accent);
  padding: 6px 4px;
}

/* ===== 空状态 ===== */
.empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px 30px 40px;
  gap: 10px;
}

.empty-title {
  margin: 0;
  font-family: var(--serif);
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.empty-desc {
  margin: 0 0 14px;
  font-size: 12.5px;
  line-height: 1.9;
  color: var(--muted);
  max-width: 300px;
}

.empty-restore {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--muted);
  padding: 8px;
}

/* ===== 列表 ===== */
.list-wrap {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 2px 16px 14px;
  -webkit-overflow-scrolling: touch;
}

.no-result {
  margin: 26px 0;
  text-align: center;
  font-size: 13px;
  color: var(--muted);
}

.book-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.book-item {
  position: relative;
  display: flex;
  align-items: stretch;
  border-radius: 12px;
  background: var(--paper-bg);
}

.book-open {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 4px 11px 12px;
  text-align: left;
}

.cover {
  width: 40px;
  height: 56px;
  flex: none;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 19px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.18), 0 3px 10px rgba(0, 0, 0, 0.13);
}

.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.book-title {
  font-family: var(--serif);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-meta {
  font-size: 11px;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-pct {
  flex: none;
  align-self: center;
  font-size: 11px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
}

.book-more {
  flex: none;
  width: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  border-radius: 0 12px 12px 0;
}
.book-more:active {
  background: var(--accent-soft);
  color: var(--accent);
}

.shelf-note {
  margin: 18px 6px 2px;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--muted);
  text-align: center;
}

/* ===== 菜单 ===== */
.menu-mask {
  position: fixed;
  inset: 0;
  z-index: 30;
}

.head-menu {
  position: absolute;
  top: calc(52px + env(safe-area-inset-top));
  right: 14px;
  z-index: 31;
  min-width: 150px;
  padding: 6px;
  border-radius: 14px;
  background: var(--bg-elev);
  border: 1px solid var(--line-soft);
  box-shadow: var(--shadow);
  animation: fade 0.14s ease;
}

.menu-title {
  margin: 6px 10px 4px;
  font-size: 10.5px;
  letter-spacing: 0.12em;
  color: var(--muted);
}

.menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border-radius: 9px;
  font-size: 13.5px;
  color: var(--fg-soft);
  text-align: left;
}
.menu-item.on {
  color: var(--accent);
}
.menu-item:active {
  background: var(--accent-soft);
}

.menu-sep {
  height: 1px;
  margin: 5px 8px;
  background: var(--line-soft);
}

/* ===== 单本操作 ===== */
.action-sheet {
  padding: 0 12px calc(10px + env(safe-area-inset-bottom));
}

.action-name {
  margin: 12px 12px 6px;
  font-family: var(--serif);
  font-size: 13px;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.action-item {
  display: block;
  width: 100%;
  padding: 15px 14px;
  border-radius: 12px;
  font-size: 15px;
  text-align: left;
  color: var(--fg);
}
.action-item:active {
  background: var(--accent-soft);
  color: var(--accent);
}
.action-item.danger {
  color: var(--danger);
}
.action-item.cancel {
  margin-top: 4px;
  border-top: 1px solid var(--line-soft);
  border-radius: 0;
  text-align: center;
  color: var(--muted);
  font-size: 14px;
}
</style>
