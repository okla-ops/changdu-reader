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
      <div class="sheet-head">
        <span class="sheet-title">目录</span>
        <span class="toc-count">{{ chapters.length }} 章</span>
        <button class="icon-btn" @click="$emit('close')">关闭</button>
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
  max-height: 72vh;
}

.sheet-head {
  gap: 10px;
}

.toc-count {
  flex: 1;
  font-size: 12px;
  color: var(--muted);
}

.toc-list {
  flex: 1;
  max-height: 58vh;
  overflow-y: auto;
  padding: 6px 0 calc(12px + env(safe-area-inset-bottom));
  position: relative;
}

.toc-item {
  display: block;
  width: 100%;
  text-align: left;
  padding: 13px 22px;
  font-size: 14px;
  color: var(--fg-soft);
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.toc-item:active {
  background: var(--accent-soft);
}

.toc-item.active {
  color: var(--accent);
  font-weight: 600;
  background: var(--accent-soft);
}

.toc-name {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
