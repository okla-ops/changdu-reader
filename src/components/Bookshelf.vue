<script setup>
import { ref } from 'vue'
import { exportBackup, importBackup } from '../core/backup'
import { useInstall } from '../core/install'

defineProps({
  items: { type: Array, default: () => [] },
  busy: { type: Boolean, default: false }
})

const emit = defineEmits(['import', 'open', 'remove', 'toast', 'refresh'])

const fileInput = ref(null)
const backupInput = ref(null)
const working = ref(false)

const { showTip, canPrompt, isIOS, install, dismiss } = useInstall()

function pick() {
  fileInput.value && fileInput.value.click()
}

function onChange(e) {
  const list = e.target.files
  if (list && list.length) emit('import', list)
  e.target.value = ''
}

async function onExport() {
  if (working.value) return
  working.value = true
  try {
    const r = await exportBackup()
    emit('toast', `已导出 ${r.books} 本，约 ${(r.size / 1024 / 1024).toFixed(1)} MB`)
  } catch (e) {
    emit('toast', '导出失败：' + (e.message || e))
  } finally {
    working.value = false
  }
}

function pickBackup() {
  backupInput.value && backupInput.value.click()
}

async function onImportBackup(e) {
  const file = e.target.files && e.target.files[0]
  e.target.value = ''
  if (!file) return
  working.value = true
  try {
    const r = await importBackup(file)
    await new Promise((res) => setTimeout(res, 60))
    emit('refresh')
    emit('toast', `已恢复 ${r.books} 本`)
  } catch (err) {
    emit('toast', '恢复失败：' + (err.message || err))
  } finally {
    working.value = false
  }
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
</script>

<template>
  <div class="shelf">
    <header class="shelf-head">
      <div class="brand">
        <span class="brand-name">长读</span>
        <span class="brand-sub">本地长文本阅读器</span>
      </div>
      <button class="btn-primary" :disabled="busy" @click="pick">
        {{ busy ? '读取中…' : '导入文本' }}
      </button>
      <input
        ref="fileInput"
        type="file"
        accept=".txt,.md,.log,.text,text/plain"
        multiple
        hidden
        @change="onChange"
      />
      <input ref="backupInput" type="file" accept=".json,application/json" hidden @change="onImportBackup" />
    </header>

    <div v-if="showTip" class="install-tip">
      <span class="tip-text">
        <template v-if="isIOS">在 Safari 点底部「分享」→「添加到主屏幕」，就能像 App 一样离线阅读。</template>
        <template v-else>可以把这个页面装到桌面，断网也能读。</template>
      </span>
      <button v-if="canPrompt" class="tip-btn" @click="install">安装</button>
      <button class="tip-close" @click="dismiss">×</button>
    </div>

    <div v-if="!items.length" class="empty">
      <div class="empty-mark">
        <span>读</span>
      </div>
      <p class="empty-title">书架还是空的</p>
      <p class="empty-desc">
        选择你自己设备上的 txt 文件开始阅读。<br />
        文件不会上传，只保存在这台设备的浏览器里。
      </p>
      <button class="btn-primary" :disabled="busy" @click="pick">选择文件</button>
      <button class="empty-restore" @click="pickBackup">从备份恢复</button>
    </div>

    <div v-else class="list-wrap">
      <ul class="book-list">
        <li v-for="b in items" :key="b.id" class="book-item">
          <button class="book-open" @click="$emit('open', b)">
            <span class="book-title">{{ b.title }}</span>
            <span class="book-meta">{{ metaOf(b) }}</span>
            <span class="book-bar">
              <i :style="{ width: b.pct + '%' }"></i>
            </span>
            <span class="book-pct">已读 {{ b.pct }}%</span>
          </button>
          <button class="book-del" title="删除" @click="$emit('remove', b)">×</button>
        </li>
      </ul>
    </div>

    <footer class="shelf-foot">
      <div class="foot-actions">
        <button class="foot-link" :disabled="working" @click="onExport">导出备份</button>
        <span class="foot-dot">·</span>
        <button class="foot-link" :disabled="working" @click="pickBackup">恢复备份</button>
      </div>
      <p class="foot-note">
        本工具不提供任何书籍内容。iOS 会在长期不用时清理本地数据，重要内容请定期导出。
      </p>
    </footer>
  </div>
</template>

<style scoped>
.shelf {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.shelf-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: calc(18px + env(safe-area-inset-top)) 20px 14px;
  border-bottom: 1px solid var(--line);
  background: var(--bg);
}

.brand {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.brand-name {
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.brand-sub {
  font-size: 11px;
  color: var(--muted);
  letter-spacing: 0.04em;
}

.empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px;
  gap: 10px;
}

.install-tip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 16px;
  background: var(--accent-soft);
  border-bottom: 1px solid var(--line);
}

.tip-text {
  flex: 1;
  font-size: 12px;
  line-height: 1.6;
  color: var(--accent);
}

.tip-btn {
  flex: none;
  padding: 6px 14px;
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.tip-close {
  flex: none;
  width: 24px;
  height: 24px;
  font-size: 15px;
  color: var(--muted);
}

.empty-mark {
  width: 68px;
  height: 68px;
  border-radius: 20px;
  background: var(--accent-soft);
  color: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 30px;
  margin-bottom: 8px;
}

.empty-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.empty-desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--muted);
}

.empty-restore {
  margin-top: 6px;
  font-size: 13px;
  color: var(--muted);
  text-decoration: underline;
  text-underline-offset: 4px;
}

.list-wrap {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.book-list {
  list-style: none;
  margin: 0 auto;
  padding: 0 16px;
  max-width: 720px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.book-item {
  position: relative;
  display: flex;
  align-items: stretch;
  background: var(--bg-elev);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}

.book-open {
  flex: 1;
  min-width: 0;
  text-align: left;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.book-title {
  font-family: var(--serif);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-meta {
  font-size: 12px;
  color: var(--muted);
}

.book-bar {
  display: block;
  height: 3px;
  border-radius: 2px;
  background: var(--line);
  overflow: hidden;
  margin-top: 3px;
}

.book-bar i {
  display: block;
  height: 100%;
  background: var(--accent);
  border-radius: 2px;
  transition: width 0.3s;
}

.book-pct {
  font-size: 11px;
  color: var(--muted);
}

.book-del {
  width: 46px;
  font-size: 18px;
  color: var(--muted);
  border-left: 1px solid var(--line);
}

.book-del:active {
  background: var(--accent-soft);
  color: var(--danger);
}

.shelf-foot {
  padding: 12px 20px calc(16px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  text-align: center;
}

.foot-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.foot-link {
  font-size: 13px;
  color: var(--accent);
}

.foot-link[disabled] {
  opacity: 0.4;
}

.foot-dot {
  color: var(--muted);
  font-size: 12px;
}

.foot-note {
  margin: 8px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: var(--muted);
}
</style>
