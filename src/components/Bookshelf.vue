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

/* 按书名生成稳定的封面色，让书架有辨识度（纯视觉，不涉及任何书籍内容） */
function coverStyle(title) {
  const t = String(title || '书')
  let h = 0
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.codePointAt(i)) % 360
  return {
    background: `linear-gradient(150deg, hsl(${h} 32% 60%), hsl(${(h + 26) % 360} 34% 44%))`
  }
}
</script>

<template>
  <div class="shelf">
    <header class="shelf-head">
      <div class="brand">
        <span class="brand-mark">读</span>
        <div class="brand-text">
          <span class="brand-name">长读</span>
          <span class="brand-sub">本地长文本阅读器</span>
        </div>
      </div>
      <button class="btn-primary" :disabled="busy" @click="pick">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
        {{ busy ? '读取中…' : '导入' }}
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
      <button class="tip-close" aria-label="关闭提示" @click="dismiss">×</button>
    </div>

    <div v-if="!items.length" class="empty">
      <div class="empty-mark"><span>读</span></div>
      <p class="empty-title">书架还是空的</p>
      <p class="empty-desc">
        选一个你设备上的 txt，从这里开始读。<br />
        文件不会上传，只留在这台设备的浏览器里。
      </p>
      <button class="btn-primary" :disabled="busy" @click="pick">选择文件</button>
      <button class="empty-restore" @click="pickBackup">或从备份恢复</button>
    </div>

    <div v-else class="list-wrap">
      <ul class="book-list">
        <li v-for="b in items" :key="b.id" class="book-item">
          <button class="book-open" @click="$emit('open', b)">
            <span class="cover" :style="coverStyle(b.title)">{{ String(b.title || '书').slice(0, 1) }}</span>
            <span class="info">
              <span class="book-title">{{ b.title }}</span>
              <span class="meta-row">
                <span class="book-meta">{{ metaOf(b) }}</span>
                <span class="book-pct">{{ b.pct }}%</span>
              </span>
              <span class="book-bar"><i :style="{ width: b.pct + '%' }"></i></span>
            </span>
          </button>
          <button class="book-del" title="删除" aria-label="删除" @click.stop="$emit('remove', b)">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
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
        本工具不提供任何书籍内容。iOS 长期不用会清理本地数据，重要内容请定期导出。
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
  background: var(--bg);
}

/* ===== 顶栏 ===== */
.shelf-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: calc(16px + env(safe-area-inset-top)) 20px 14px;
  border-bottom: 1px solid var(--line-soft);
  background: var(--bg);
  flex: none;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.brand-mark {
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 19px;
  color: var(--accent);
  background: var(--accent-soft);
  border: 1px solid var(--accent-line);
}

.brand-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.brand-name {
  font-family: var(--serif);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.14em;
  line-height: 1.1;
}

.brand-sub {
  font-size: 11px;
  color: var(--muted);
  letter-spacing: 0.02em;
}

/* ===== 安装提示 ===== */
.install-tip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 14px 9px 20px;
  background: var(--accent-soft);
  border-bottom: 1px solid var(--line-soft);
  flex: none;
}

.tip-text {
  flex: 1;
  font-size: 12px;
  line-height: 1.6;
  color: var(--accent);
}

.tip-btn {
  flex: none;
  height: 28px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.tip-close {
  flex: none;
  width: 26px;
  height: 26px;
  font-size: 16px;
  color: var(--muted);
}

/* ===== 空状态 ===== */
.empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px 28px;
  gap: 10px;
}

.empty-mark {
  width: 76px;
  height: 76px;
  border-radius: 24px;
  background: var(--accent-soft);
  border: 1px solid var(--accent-line);
  color: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 32px;
  letter-spacing: 0.04em;
  margin-bottom: 10px;
}

.empty-title {
  margin: 0;
  font-family: var(--serif);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.empty-desc {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.85;
  color: var(--muted);
  max-width: 300px;
}

.empty-restore {
  margin-top: 4px;
  font-size: 13px;
  color: var(--muted);
  padding: 8px;
}

/* ===== 书目列表 ===== */
.list-wrap {
  flex: 1;
  overflow-y: auto;
  padding: 12px 0 4px;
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
  box-shadow: var(--shadow-sm);
  overflow: hidden;
  transition: transform 0.16s var(--ease);
}

.book-item:active {
  transform: scale(0.99);
}

.book-open {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 40px 14px 14px;
  text-align: left;
}

.cover {
  width: 42px;
  height: 58px;
  flex: none;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 21px;
  color: rgba(255, 255, 255, 0.94);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16), 0 3px 10px rgba(0, 0, 0, 0.14);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.18);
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
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 0.01em;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.book-meta {
  font-size: 11.5px;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-pct {
  flex: none;
  font-size: 11px;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.03em;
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

.book-del {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--muted);
  opacity: 0.6;
}
.book-del:active {
  opacity: 1;
  color: var(--danger);
  background: var(--danger-soft);
}

/* ===== 底栏 ===== */
.shelf-foot {
  padding: 12px 22px calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line-soft);
  text-align: center;
  flex: none;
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
  padding: 4px 6px;
}

.foot-link[disabled] {
  opacity: 0.4;
}

.foot-dot {
  color: var(--muted);
  font-size: 12px;
}

.foot-note {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: var(--muted);
}
</style>
