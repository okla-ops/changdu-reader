<script setup>
import { computed, ref } from 'vue'
import { exportBackup, importBackup } from '../core/backup'

const props = defineProps({
  items: { type: Array, default: () => [] }
})

const emit = defineEmits(['close', 'toast', 'done'])

const LAST_KEY = 'changdu:lastBackup'
const fileInput = ref(null)
const working = ref('')
const lastAt = ref(Number(localStorage.getItem(LAST_KEY) || 0))

const unbacked = computed(() => {
  if (!props.items.length) return 0
  if (!lastAt.value) return props.items.length
  return props.items.filter((b) => (b.addedAt || 0) > lastAt.value).length
})

const lastText = computed(() => {
  if (!lastAt.value) return '还没有备份过'
  const diff = Date.now() - lastAt.value
  const d = new Date(lastAt.value)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  if (diff < 60 * 1000) return '刚刚'
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`
  if (diff < 24 * 60 * 60 * 1000) return `今天 ${hh}:${mm}`
  if (diff < 48 * 60 * 60 * 1000) return `昨天 ${hh}:${mm}`
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`
})

async function onExport() {
  if (working.value) return
  working.value = 'export'
  try {
    const r = await exportBackup()
    const now = Date.now()
    localStorage.setItem(LAST_KEY, String(now))
    lastAt.value = now
    emit('toast', `已导出 ${r.books} 本，约 ${(r.size / 1024 / 1024).toFixed(1)} MB`)
  } catch (e) {
    emit('toast', '导出失败：' + (e.message || e))
  } finally {
    working.value = ''
  }
}

function pick() {
  fileInput.value && fileInput.value.click()
}

async function onRestore(e) {
  const file = e.target.files && e.target.files[0]
  e.target.value = ''
  if (!file) return
  working.value = 'restore'
  try {
    const r = await importBackup(file)
    await new Promise((res) => setTimeout(res, 80))
    emit('done')
    emit('toast', `已恢复 ${r.books} 本`)
  } catch (err) {
    emit('toast', '恢复失败：' + (err.message || err))
  } finally {
    working.value = ''
  }
}
</script>

<template>
  <div>
    <div class="mask" @click="$emit('close')"></div>
    <div class="sheet">
      <div class="sheet-grabber"></div>
      <div class="sheet-head">
        <span class="sheet-title">备份与恢复</span>
        <button class="btn-done" @click="$emit('close')">完成</button>
      </div>

      <div class="backup-body">
        <div class="status">
          <div class="status-head">
            <span class="status-title">本机数据</span>
            <span class="status-badge" :class="{ warn: unbacked > 0 }">
              {{ unbacked > 0 ? `${unbacked} 本未备份` : '已备份' }}
            </span>
          </div>
          <p class="status-line">上次备份：{{ lastText }}</p>
          <p class="status-line dim">当前书架 {{ items.length }} 本，全部存在这台设备的浏览器里。</p>
        </div>

        <button class="act" :disabled="!!working" @click="onExport">
          <span class="act-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 4v11" />
              <path d="M8 11.5 12 15.5l4-4" />
              <path d="M4.5 17.5V19a1.5 1.5 0 0 0 1.5 1.5h12A1.5 1.5 0 0 0 19.5 19v-1.5" />
            </svg>
          </span>
          <span class="act-text">
            <span class="act-title">{{ working === 'export' ? '正在打包…' : '导出备份文件' }}</span>
            <span class="act-sub">一个 json，含书目、正文、阅读进度和书签</span>
          </span>
        </button>

        <button class="act" :disabled="!!working" @click="pick">
          <span class="act-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 16V5" />
              <path d="M8 9l4-4 4 4" />
              <path d="M4.5 17.5V19a1.5 1.5 0 0 0 1.5 1.5h12A1.5 1.5 0 0 0 19.5 19v-1.5" />
            </svg>
          </span>
          <span class="act-text">
            <span class="act-title">{{ working === 'restore' ? '正在恢复…' : '从备份恢复' }}</span>
            <span class="act-sub">同名书籍会被覆盖，进度和书签一起回来</span>
          </span>
        </button>
        <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="onRestore" />

        <p class="note">
          iOS 会清理长期不用的网站的本地数据。重要内容请定期导出，换设备时也能带走。
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.backup-body {
  padding: 14px 20px calc(22px + env(safe-area-inset-bottom));
  overflow-y: auto;
}

.status {
  padding: 16px;
  border-radius: var(--radius-sm);
  background: color-mix(in srgb, var(--fg) 4%, transparent);
  border: 1px solid var(--line-soft);
}

.status-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.status-title {
  font-size: 13px;
  font-weight: 600;
  font-family: var(--serif);
  letter-spacing: 0.04em;
}

.status-badge {
  font-size: 10.5px;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  letter-spacing: 0.02em;
}
.status-badge.warn {
  background: var(--danger-soft);
  color: var(--danger);
}

.status-line {
  margin: 9px 0 0;
  font-size: 12px;
  color: var(--fg-soft);
}
.status-line.dim {
  color: var(--muted);
  font-size: 11px;
}

.act {
  display: flex;
  align-items: center;
  gap: 13px;
  width: 100%;
  padding: 15px 4px;
  border-bottom: 1px solid var(--line-soft);
  text-align: left;
}

.act-icon {
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent);
  background: var(--accent-soft);
}

.act-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.act-title {
  font-size: 13.5px;
  font-weight: 500;
}

.act-sub {
  font-size: 10.5px;
  color: var(--muted);
}

.act[disabled] {
  opacity: 0.5;
}

.note {
  margin: 16px 2px 0;
  font-size: 10.5px;
  line-height: 1.8;
  color: var(--muted);
}

.btn-done {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  color: var(--accent);
  background: var(--accent-soft);
}
</style>
