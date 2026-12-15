<script setup>
import { computed } from 'vue'
import { sceneVars } from '../core/scenes'

const props = defineProps({
  active: { type: String, default: 'shelf' },
  scene: { type: Object, default: null }
})
defineEmits(['nav'])

/* 底栏跟着当前场景的纸色走，不然书架换色了它还是原来的底 */
const tone = computed(() => sceneVars(props.scene))

const ITEMS = [
  { key: 'shelf', label: '书架' },
  { key: 'import', label: '导入' },
  { key: 'appearance', label: '外观' },
  { key: 'backup', label: '备份' }
]
</script>

<template>
  <nav class="nav" :style="tone">
    <button
      v-for="it in ITEMS"
      :key="it.key"
      class="nav-item"
      :class="{ on: active === it.key }"
      @click="$emit('nav', it.key)"
    >
      <svg v-if="it.key === 'shelf'" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10v16H5.5A1.5 1.5 0 0 1 4 18.5z" />
        <path d="M10 4h8.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H10" />
      </svg>
      <svg v-else-if="it.key === 'import'" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 4v10" />
        <path d="M8 10.5 12 14.5l4-4" />
        <path d="M4.5 16.5v1.8A1.7 1.7 0 0 0 6.2 20h11.6a1.7 1.7 0 0 0 1.7-1.7v-1.8" />
      </svg>
      <svg v-else-if="it.key === 'appearance'" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="8" />
        <path d="M12 4a8 8 0 0 0 0 16z" fill="currentColor" stroke="none" opacity="0.9" />
      </svg>
      <svg v-else width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path d="M7 18h9.5a3.5 3.5 0 0 0 .4-6.98A5 5 0 0 0 7.2 9.6 4.2 4.2 0 0 0 7 18z" />
      </svg>
      <span class="nav-label">{{ it.label }}</span>
    </button>
  </nav>
</template>

<style scoped>
.nav {
  flex: none;
  display: flex;
  align-items: stretch;
  padding: 6px 8px calc(6px + env(safe-area-inset-bottom));
  background: color-mix(in srgb, var(--nav-bg, var(--bg)) 82%, transparent);
  backdrop-filter: blur(18px) saturate(1.4);
  -webkit-backdrop-filter: blur(18px) saturate(1.4);
  border-top: 1px solid var(--line-soft);
  z-index: 20;
}

.nav-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 48px;
  border-radius: 14px;
  color: var(--muted);
  transition: color 0.16s, background 0.16s;
}

.nav-item.on {
  color: var(--accent);
  background: var(--accent-soft);
}

.nav-label {
  font-size: 10.5px;
  letter-spacing: 0.04em;
}
</style>
