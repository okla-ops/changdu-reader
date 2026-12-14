<script setup>
import { ref } from 'vue'

const props = defineProps({
  settings: { type: Object, required: true },
  encoding: { type: String, default: 'utf-8' }
})

const emit = defineEmits(['update', 'reencode', 'close'])

const THEMES = [
  { id: 'paper', label: '纸白' },
  { id: 'sepia', label: '护眼' },
  { id: 'dark', label: '夜间' }
]

const FONTS = [
  { id: 'serif', label: '宋体' },
  { id: 'sans', label: '黑体' },
  { id: 'kai', label: '楷体' }
]

const ENCODING_LABELS = {
  'utf-8': 'UTF-8',
  gb18030: 'GBK / GB18030',
  'utf-16le': 'UTF-16 LE',
  'utf-16be': 'UTF-16 BE',
  big5: 'Big5（繁体）'
}

const pickedEncoding = ref(props.encoding)

function set(key, value) {
  emit('update', { key, value })
}

function applyEncoding() {
  if (pickedEncoding.value && pickedEncoding.value !== props.encoding) {
    emit('reencode', pickedEncoding.value)
  } else {
    emit('close')
  }
}
</script>

<template>
  <div>
    <div class="mask" @click="$emit('close')"></div>
    <div class="sheet">
      <div class="sheet-head">
        <span class="sheet-title">阅读设置</span>
        <button class="icon-btn" @click="$emit('close')">完成</button>
      </div>

      <div class="settings-body">
        <div class="row">
          <span class="label">字号</span>
          <input
            class="range"
            type="range"
            min="15"
            max="32"
            step="1"
            :value="settings.fontSize"
            @input="set('fontSize', Number($event.target.value))"
          />
          <span class="value">{{ settings.fontSize }}</span>
        </div>

        <div class="row">
          <span class="label">行距</span>
          <input
            class="range"
            type="range"
            min="1.4"
            max="2.6"
            step="0.05"
            :value="settings.lineHeight"
            @input="set('lineHeight', Number($event.target.value))"
          />
          <span class="value">{{ settings.lineHeight.toFixed(2) }}</span>
        </div>

        <div class="row">
          <span class="label">页宽</span>
          <input
            class="range"
            type="range"
            min="480"
            max="1020"
            step="20"
            :value="settings.pageWidth"
            @input="set('pageWidth', Number($event.target.value))"
          />
          <span class="value">{{ settings.pageWidth }}</span>
        </div>

        <div class="row block">
          <span class="label">主题</span>
          <div class="chips">
            <button
              v-for="t in THEMES"
              :key="t.id"
              class="chip"
              :class="{ on: settings.theme === t.id }"
              @click="set('theme', t.id)"
            >
              {{ t.label }}
            </button>
          </div>
        </div>

        <div class="row block">
          <span class="label">字体</span>
          <div class="chips">
            <button
              v-for="f in FONTS"
              :key="f.id"
              class="chip"
              :class="{ on: settings.fontFamily === f.id }"
              :style="{ fontFamily: f.id === 'serif' ? 'var(--serif)' : f.id === 'kai' ? 'var(--kai)' : 'var(--sans)' }"
              @click="set('fontFamily', f.id)"
            >
              {{ f.label }}
            </button>
          </div>
        </div>

        <div class="row block enc">
          <span class="label">文本编码</span>
          <div class="enc-line">
            <select v-model="pickedEncoding" class="select">
              <option value="utf-8">UTF-8</option>
              <option value="gb18030">GBK / GB18030</option>
              <option value="utf-16le">UTF-16 LE</option>
              <option value="big5">Big5（繁体）</option>
            </select>
            <button class="btn-ghost small" @click="applyEncoding">重新解码</button>
          </div>
          <p class="hint">
            当前按 {{ ENCODING_LABELS[encoding] || encoding }} 解码。出现乱码时手动换一种再试，会重建目录。
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-body {
  padding: 16px 22px calc(22px + env(safe-area-inset-bottom));
  overflow-y: auto;
}

.row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}

.row.block {
  display: block;
}

.row:last-child {
  border-bottom: none;
}

.label {
  font-size: 13px;
  color: var(--fg-soft);
  width: 52px;
  flex: none;
}

.row.block .label {
  display: block;
  width: auto;
  margin-bottom: 10px;
}

.range {
  flex: 1;
  accent-color: var(--accent);
  height: 22px;
}

.value {
  width: 42px;
  text-align: right;
  font-size: 12px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.chips {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.chip {
  padding: 9px 20px;
  border-radius: 999px;
  border: 1px solid var(--line);
  font-size: 14px;
  color: var(--fg-soft);
  background: var(--bg);
}

.chip.on {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
  font-weight: 600;
}

.enc-line {
  display: flex;
  gap: 10px;
  align-items: center;
}

.select {
  flex: 1;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--bg);
  color: var(--fg);
  font-size: 14px;
  appearance: none;
}

.btn-ghost.small {
  padding: 9px 16px;
  font-size: 13px;
  flex: none;
}

.hint {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: var(--muted);
}
</style>
