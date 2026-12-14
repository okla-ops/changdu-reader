<script setup>
import { ref, watch, nextTick, onMounted } from 'vue'

const props = defineProps({
  chapters: { type: Array, default: () => [] },
  current: { type: Number, default: 0 }
})

const emit = defineEmits(['pick', 'close'])

const listEl = ref(null)

async function scrollToCurrent() {
  await nextTick()
  const list = listEl.value
  if (!list) return
  const el = list.querySelector('[data-active="true"]')
  if (!el) return
  const top = el.offsetTop - list.clientHeight / 2 + el.offsetHeight / 2
  list.scrollTop = Math.max(0, top)
}

onMounted(scrollToCurrent)
watch(() => props.current, scrollToCurrent)
</script>

<template>
  <div>
    <div class="mask" @click="$emit('close')"></div>
    <div class="sheet toc">
      <div class="sheet-grabber"></div>
      <div class="sheet-head">
        <span class="sheet-title">目录</span>
        <span class="toc-count">{{ chapters.length }} 章</span>
        <button class="icon-btn" aria-label="关闭" @click="$emit('close')">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div ref="listEl" class="toc-list">
        <button
          v-for="(ch, i) in chapters"
          :key="ch.index"
          class="toc-item"
          :class="{ active: i === current }"
          :data-active="i === current"
          @click="$emit('pick', i)"
        >
          <span class="toc-name">{{ ch.title }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.toc {
  max-height: 74vh;
}

.toc-count {
  flex: 1;
  font-size: 12px;
  color: var(--muted);
  letter-spacing: 0.04em;
}

.toc-list {
  flex: 1;
  overflow-y: auto;
  padding: 6px 8px calc(14px + env(safe-area-inset-bottom));
  position: relative;
  scrollbar-width: thin;
}

.toc-item {
  position: relative;
  display: block;
  width: 100%;
  text-align: left;
  padding: 13px 18px 13px 20px;
  border-radius: 10px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--fg-soft);
  transition: background 0.14s, color 0.14s;
}

.toc-item:active {
  background: var(--accent-soft);
}

.toc-name {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toc-item.active {
  color: var(--accent);
  font-weight: 600;
  background: var(--accent-soft);
}

.toc-item.active::before {
  content: '';
  position: absolute;
  left: 6px;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 15px;
  border-radius: 999px;
  background: var(--accent);
}
</style>
