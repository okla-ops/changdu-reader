<script setup>
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { createSearcher } from '../core/readerText'

const props = defineProps({
  text: { type: String, default: '' },
  chapters: { type: Array, default: () => [] },
  bookTitle: { type: String, default: '' }
})

const emit = defineEmits(['pick', 'close'])

const q = ref('')
const items = ref([])
const count = ref(0)
const searching = ref(false)
const done = ref(false)
const truncated = ref(false)
const inputEl = ref(null)

let timer = 0
let batchTimer = 0
let activeSearcher = null

function runSearch(value) {
  clearTimeout(timer)
  clearTimeout(batchTimer)
  if (activeSearcher) activeSearcher.cancel()
  activeSearcher = null
  q.value = value
  const query = value.trim()
  items.value = []
  count.value = 0
  truncated.value = false
  done.value = !query
  searching.value = false
  if (!query) return

  const s = createSearcher(props.text, props.chapters, query, 300)
  activeSearcher = s
  searching.value = true
  timer = setTimeout(function batch() {
    if (activeSearcher !== s) return
    const r = s.next(16)
    items.value = r.items
    count.value = r.count
    truncated.value = r.truncated
    done.value = r.done
    if (!r.done) batchTimer = setTimeout(batch, 12)
    else searching.value = false
  }, 140)
}

function pick(item) {
  emit('pick', { index: item.index, charOffset: item.charOffset })
}

onMounted(async () => {
  await nextTick()
  setTimeout(() => inputEl.value && inputEl.value.focus(), 80)
})

onBeforeUnmount(() => {
  clearTimeout(timer)
  clearTimeout(batchTimer)
  if (activeSearcher) activeSearcher.cancel()
})
</script>

<template>
  <div class="search-page" role="dialog" aria-label="全文搜索">
    <header class="search-top">
      <div class="search-box">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          ref="inputEl"
          class="search-input"
          type="search"
          enterkeyhint="search"
          placeholder="搜索本书正文…"
          :value="q"
          @input="runSearch($event.target.value)"
        />
      </div>
      <button class="cancel-btn" @click="$emit('close')">取消</button>
    </header>

    <div class="search-sub">
      <span>{{ bookTitle }}</span>
      <span v-if="q.trim() && searching">正在搜索 · 已找到 {{ count }} 处</span>
      <span v-else-if="q.trim() && done && count === 0">没有找到「{{ q.trim() }}」</span>
      <span v-else-if="q.trim()">
        找到 {{ count }} 处<template v-if="truncated">，只显示前 {{ items.length }} 条（换长一点的关键词更准）</template>
      </span>
      <span v-else>本地全文检索，不联网</span>
    </div>

    <div class="search-list">
      <div v-if="!q.trim()" class="search-empty">
        <p>搜一个词试试</p>
        <span>输入人名、地名、功法名或一句话，点结果直接跳到那一段。</span>
      </div>
      <button
        v-for="it in items"
        :key="it.id"
        class="search-item"
        :data-index="it.index"
        :data-offset="it.charOffset"
        @click="pick(it)"
      >
        <span class="si-chapter">{{ it.chapterTitle }}</span>
        <span class="si-text">{{ it.before }}<mark>{{ it.hit }}</mark>{{ it.after }}</span>
      </button>
      <div class="search-bottom-safe"></div>
    </div>
  </div>
</template>

<style scoped>
.search-page {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  flex-direction: column;
  background: var(--bg-elev);
  color: var(--fg);
}

.search-top {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: calc(10px + env(safe-area-inset-top)) 14px 10px;
  border-bottom: 1px solid var(--line-soft);
}

.search-box {
  flex: 1;
  min-width: 0;
  height: 38px;
  border-radius: 19px;
  background: rgba(127, 114, 92, 0.12);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 13px;
  color: var(--muted);
}

.search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14.5px;
  color: var(--fg);
}

.search-input::-webkit-search-cancel-button {
  -webkit-appearance: none;
}

.cancel-btn {
  flex: none;
  font-size: 14px;
  color: var(--fg-soft);
  padding: 6px 2px;
}

.search-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 18px;
  font-size: 11.5px;
  color: var(--muted);
  border-bottom: 1px solid var(--line-soft);
}

.search-sub span:first-child {
  max-width: 44%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.search-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  text-align: left;
  padding: 13px 18px;
  border-bottom: 1px solid var(--line-soft);
}

.search-item:active {
  background: rgba(127, 114, 92, 0.08);
}

.si-chapter {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--fg-soft);
}

.si-text {
  font-size: 14px;
  line-height: 1.65;
  color: var(--fg-soft);
}

.si-text mark {
  background: rgba(224, 88, 60, 0.16);
  color: var(--reader-accent, #d95336);
  border-radius: 2px;
  padding: 0 1px;
}

.search-empty {
  padding: 70px 28px;
  text-align: center;
}

.search-empty p {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--fg-soft);
}

.search-empty span {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.6;
}

.search-bottom-safe {
  height: calc(20px + env(safe-area-inset-bottom));
}
</style>
