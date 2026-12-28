<script setup>
import { ref, computed, watch, nextTick, onMounted } from 'vue'

const props = defineProps({
  chapters: { type: Array, default: () => [] },
  current: { type: Number, default: 0 },
  bookTitle: { type: String, default: '' },
  bookmarks: { type: Array, default: () => [] },
  initialTab: { type: String, default: 'toc' }
})

const emit = defineEmits(['pick', 'close', 'removeBookmark'])

const tab = ref(props.initialTab === 'marks' ? 'marks' : 'toc')
const desc = ref(false)
const listEl = ref(null)
const markListEl = ref(null)

const ordered = computed(() => {
  const list = props.chapters.map((c, i) => ({ ...c, i }))
  return desc.value ? list.reverse() : list
})

const sortedMarks = computed(() =>
  props.bookmarks.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
)

function fmtTime(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

async function scrollToCurrent() {
  await nextTick()
  const list = listEl.value
  if (!list || tab.value !== 'toc') return
  const el = list.querySelector('[data-active="true"]')
  if (!el) return
  const top = el.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
  list.scrollTop = Math.max(0, top - list.clientHeight / 2 + el.offsetHeight / 2)
}

function toggleOrder() {
  desc.value = !desc.value
  scrollToCurrent()
}

watch(() => props.current, scrollToCurrent)
watch(tab, (v) => {
  if (v === 'toc') scrollToCurrent()
})

onMounted(scrollToCurrent)
</script>

<template>
  <div class="toc-mask" @click="$emit('close')">
    <aside class="toc-drawer" aria-label="目录抽屉" @click.stop>
      <header class="toc-top">
        <div class="toc-book">
          <span class="toc-book-title">{{ bookTitle || '目录' }}</span>
          <span class="toc-book-sub">共 {{ chapters.length }} 章</span>
        </div>
        <button class="close-x" aria-label="关闭目录" @click="$emit('close')">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      <div class="toc-tabs" role="tablist">
        <button
          class="toc-tab"
          :class="{ on: tab === 'toc' }"
          data-tab="toc"
          role="tab"
          :aria-selected="tab === 'toc'"
          @click="tab = 'toc'"
        >
          目录
        </button>
        <button
          class="toc-tab"
          :class="{ on: tab === 'marks' }"
          data-tab="marks"
          role="tab"
          :aria-selected="tab === 'marks'"
          @click="tab = 'marks'"
        >
          书签{{ bookmarks.length ? ` ${bookmarks.length}` : '' }}
        </button>
        <button v-if="tab === 'toc'" class="order-btn" aria-label="切换正序倒序" @click="toggleOrder">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M7 4v16M7 4L3.5 7.5M7 4l3.5 3.5M17 20V4M17 20l3.5-3.5M17 20l-3.5-3.5" />
          </svg>
          {{ desc ? '倒序' : '正序' }}
        </button>
      </div>

      <div v-if="tab === 'toc'" ref="listEl" class="toc-list">
        <button
          v-for="c in ordered"
          :key="c.i"
          class="toc-item"
          :data-index="c.i"
          :data-active="c.i === current ? 'true' : 'false'"
          @click="$emit('pick', { index: c.i, charOffset: 0 })"
        >
          <span class="toc-title">{{ c.title }}</span>
          <span v-if="c.i === current" class="now-dot">在读</span>
        </button>
        <div class="toc-safe"></div>
      </div>

      <div v-else ref="markListEl" class="mark-list">
        <div v-if="!sortedMarks.length" class="mark-empty">
          <p>还没有书签</p>
          <span>阅读时点右上角的书签图标，就会把当前位置存到本机。</span>
        </div>
        <div v-for="b in sortedMarks" :key="b.id" class="mark-row" :data-mark-id="b.id">
          <button
            class="mark-main"
            :data-index="b.index"
            :data-offset="b.charOffset"
            @click="$emit('pick', { index: b.index, charOffset: b.charOffset })"
          >
            <span class="mark-chapter">{{ b.chapterTitle || `第 ${b.index + 1} 章` }}</span>
            <span class="mark-excerpt">{{ b.excerpt }}</span>
            <span class="mark-time">{{ fmtTime(b.createdAt) }}</span>
          </button>
          <button class="mark-del" aria-label="删除书签" @click="$emit('removeBookmark', b.id)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M5 7h14M9 7V5h6v2M8 7l.6 12h6.8L16 7" />
            </svg>
          </button>
        </div>
        <div class="toc-safe"></div>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.toc-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(20, 18, 14, 0.36);
  display: flex;
}

.toc-drawer {
  width: 82%;
  max-width: 360px;
  height: 100%;
  background: var(--bg-elev);
  color: var(--fg);
  display: flex;
  flex-direction: column;
  box-shadow: 14px 0 40px rgba(0, 0, 0, 0.16);
  animation: slideIn 0.2s var(--ease);
}

@keyframes slideIn {
  from { transform: translateX(-24px); opacity: 0.7; }
  to { transform: translateX(0); opacity: 1; }
}

.toc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: calc(16px + env(safe-area-inset-top)) 18px 10px;
}

.toc-book {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.toc-book-title {
  font-size: 15px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toc-book-sub {
  font-size: 11.5px;
  color: var(--muted);
}

.close-x {
  flex: none;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  color: var(--fg-soft);
}

.toc-tabs {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 0 20px;
  border-bottom: 1px solid var(--line-soft);
}

.toc-tab {
  position: relative;
  height: 44px;
  font-size: 14.5px;
  color: var(--muted);
}

.toc-tab.on {
  color: var(--fg);
  font-weight: 600;
}

.toc-tab.on::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 20px;
  height: 2.5px;
  border-radius: 2px;
  transform: translateX(-50%);
  background: var(--reader-accent, #e0583c);
}

.order-btn {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12.5px;
  color: var(--fg-soft);
  height: 34px;
  padding: 0 6px;
}

.toc-list,
.mark-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 6px 12px 0;
}

.toc-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  padding: 9px 12px;
  border-radius: 8px;
  text-align: left;
  font-size: 14px;
  line-height: 1.4;
  color: var(--fg-soft);
  content-visibility: auto;
  contain-intrinsic-size: 44px;
}

.toc-item[data-active='true'] {
  background: rgba(224, 88, 60, 0.09);
  color: var(--reader-accent, #e0583c);
  font-weight: 600;
}

.toc-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.now-dot {
  flex: none;
  font-size: 11px;
  font-weight: 500;
  color: var(--reader-accent, #e0583c);
}

.mark-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 4px;
  border-bottom: 1px solid var(--line-soft);
}

.mark-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
  text-align: left;
  padding: 6px 4px;
}

.mark-chapter {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--fg-soft);
}

.mark-excerpt {
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--fg);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.mark-time {
  font-size: 11px;
  color: var(--muted);
}

.mark-del {
  flex: none;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  color: var(--muted);
}

.mark-empty {
  padding: 64px 22px;
  text-align: center;
  color: var(--fg-soft);
}

.mark-empty p {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
}

.mark-empty span {
  font-size: 12px;
  line-height: 1.6;
  color: var(--muted);
}

.toc-safe {
  height: calc(18px + env(safe-area-inset-bottom));
}
</style>
