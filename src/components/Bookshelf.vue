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

/* 这一屏自己的背景图带一套配色，挂到根节点上，卡片和字跟着变 */
const tone = computed(() => sceneVars(props.scene, 0.6))

const emit = defineEmits(['import', 'open', 'open-fresh', 'remove', 'toast', 'backup', 'settings'])

const { showTip, canPrompt, isIOS, install, dismiss } = useInstall()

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

/* 接着读：优先取"读到了一半、进度最大"的那本，其次取第一本 */
const continueItem = computed(() => {
  if (!props.items.length) return null
  const started = props.items.filter((b) => (b.pct || 0) > 0 && (b.pct || 0) < 100)
  if (started.length) return started.reduce((a, b) => ((b.pct || 0) > (a.pct || 0) ? b : a))
  const done = props.items.filter((b) => (b.pct || 0) >= 100)
  if (done.length) return done[0]
  return null
})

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
      <div class="brand">
        <span class="brand-mark">读</span>
        <span class="brand-name">长读</span>
      </div>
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

    <div v-if="showTip" class="install-tip">
      <span class="tip-text">
        <template v-if="isIOS">在 Safari 点底部「分享」→「添加到主屏幕」，就能像 App 一样离线阅读。</template>
        <template v-else>可以把这个页面装到桌面，断网也能读。</template>
      </span>
      <button v-if="canPrompt" class="tip-btn" @click="install">安装</button>
      <button class="tip-close" aria-label="关闭提示" @click="dismiss">×</button>
    </div>

    <!-- 空书架 -->
    <div v-if="!items.length" class="empty">
      <div class="empty-mark"><span>读</span></div>
      <p class="empty-title">书架还是空的</p>
      <p class="empty-desc">
        选一个你设备上的 txt 或 md，从这里开始读。<br />
        文件不会上传，只留在这台设备的浏览器里。
      </p>
      <button class="btn-primary" @click="$emit('import')">导入第一本书</button>
      <button class="empty-restore" @click="$emit('backup')">或从备份恢复</button>
    </div>

    <div v-else class="list-wrap">
      <!-- 接着读 -->
      <button v-if="continueItem" class="resume" @click="$emit('open', continueItem)">
        <span class="resume-cover" :style="coverStyle(continueItem.title)">
          {{ firstChar(continueItem.title) }}
        </span>
        <span class="resume-body">
          <span class="resume-kicker">接着上次读</span>
          <span class="resume-title">{{ continueItem.title }}</span>
          <span class="resume-bar"><i :style="{ width: (continueItem.pct || 0) + '%' }"></i></span>
        </span>
        <span class="resume-pct">{{ continueItem.pct || 0 }}%</span>
      </button>

      <p v-if="query && !shown.length" class="no-result">没有匹配的书</p>

      <ul class="book-list">
        <li v-for="b in shown" :key="b.id" class="book-item">
          <button class="book-open" @click="$emit('open', b)">
            <span class="cover" :style="coverStyle(b.title)">{{ firstChar(b.title) }}</span>
            <span class="info">
              <span class="book-title">{{ b.title }}</span>
              <span class="book-meta">{{ metaOf(b) }}</span>
              <span class="book-bar"><i :style="{ width: b.pct + '%' }"></i></span>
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

      <p class="shelf-note">本工具不提供任何书籍内容 · iOS 长期不用会清理本地数据，重要内容请定期备份</p>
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
  padding: calc(12px + env(safe-area-inset-top)) 14px 10px 20px;
  flex: none;
}

.brand {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.brand-mark {
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 16px;
  color: var(--accent);
  background: var(--accent-soft);
  border: 1px solid var(--accent-line);
}

.brand-name {
  font-family: var(--serif);
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.18em;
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

/* ===== 安装提示 ===== */
.install-tip {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 16px 8px;
  padding: 9px 12px 9px 14px;
  border-radius: 14px;
  background: var(--accent-soft);
  flex: none;
}

.tip-text {
  flex: 1;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--accent);
}

.tip-btn {
  flex: none;
  height: 26px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  font-size: 11.5px;
  font-weight: 600;
}

.tip-close {
  flex: none;
  width: 24px;
  height: 24px;
  font-size: 15px;
  color: var(--accent);
  opacity: 0.7;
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

.empty-mark {
  width: 74px;
  height: 74px;
  border-radius: 24px;
  background: var(--paper-bg);
  border: 1px solid var(--accent-line);
  color: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 31px;
  margin-bottom: 8px;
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
  padding: 4px 16px 18px;
  -webkit-overflow-scrolling: touch;
}

.resume {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 14px;
  margin: 4px 0 14px;
  border-radius: var(--radius);
  background: var(--paper-bg);
  border: 1px solid var(--accent-line);
  box-shadow: 0 10px 30px -22px rgba(30, 40, 70, 0.55);
  text-align: left;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.resume-cover {
  width: 46px;
  height: 62px;
  flex: none;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 22px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.18), 0 4px 12px rgba(0, 0, 0, 0.16);
}

.resume-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.resume-kicker {
  font-size: 10.5px;
  letter-spacing: 0.14em;
  color: var(--accent);
}

.resume-title {
  font-family: var(--serif);
  font-size: 15.5px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.resume-bar {
  display: block;
  height: 3px;
  border-radius: 999px;
  background: var(--line);
  overflow: hidden;
}
.resume-bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--accent);
}

.resume-pct {
  flex: none;
  font-size: 13px;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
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
  gap: 9px;
}

.book-item {
  position: relative;
  display: flex;
  align-items: stretch;
  border-radius: var(--radius);
  background: var(--paper-bg);
  border: 1px solid var(--line-soft);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  transition: transform 0.16s var(--ease);
}
.book-item:active {
  transform: scale(0.993);
}

.book-open {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 13px 6px 13px 13px;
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

.book-bar {
  display: block;
  height: 3px;
  border-radius: 999px;
  background: var(--line);
  overflow: hidden;
}
.book-bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--accent);
  transition: width 0.3s var(--ease);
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
  width: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  border-radius: 0 var(--radius) var(--radius) 0;
}
.book-more:active {
  background: var(--accent-soft);
  color: var(--accent);
}

.shelf-note {
  margin: 22px 6px 4px;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 10.5px;
  line-height: 1.8;
  color: var(--muted);
  text-align: center;
  opacity: 0.9;
  /* 背景图有墨色的时候，这行小字底下垫一层纸色，不然糊在树影里 */
  background: var(--paper-bg);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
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
