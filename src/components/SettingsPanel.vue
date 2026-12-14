<script setup>
import { ref } from 'vue'

const props = defineProps({
  settings: { type: Object, required: true },
  encoding: { type: String, default: 'utf-8' }
})

const emit = defineEmits(['update', 'reencode', 'close'])

const THEMES = [
  { id: 'paper', label: '纸白', bg: '#f5f4ef', fg: '#1f1f26' },
  { id: 'sepia', label: '护眼', bg: '#f1e7d3', fg: '#423524' },
  { id: 'dark', label: '夜间', bg: '#131317', fg: '#d2d2da' }
]

const FONTS = [
  { id: 'serif', label: '宋体', css: 'var(--serif)' },
  { id: 'sans', label: '黑体', css: 'var(--sans)' },
  { id: 'kai', label: '楷体', css: 'var(--kai)' }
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

function nudge(key, delta, min, max, digits) {
  const v = Number(props.settings[key]) + delta
  const next = Math.min(max, Math.max(min, digits ? Number(v.toFixed(digits)) : Math.round(v)))
  set(key, next)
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
      <div class="sheet-grabber"></div>
      <div class="sheet-head">
        <span class="sheet-title">阅读设置</span>
        <button class="btn-done" @click="$emit('close')">完成</button>
      </div>

      <div class="settings-body">
        <!-- 排版 -->
        <p class="group-title">排版</p>

        <div class="row">
          <span class="label">字号</span>
          <button class="step" aria-label="减小字号" @click="nudge('fontSize', -1, 15, 32)">A-</button>
          <input
            class="range"
            type="range"
            min="15"
            max="32"
            step="1"
            :value="settings.fontSize"
            @input="set('fontSize', Number($event.target.value))"
          />
          <button class="step" aria-label="增大字号" @click="nudge('fontSize', 1, 15, 32)">A+</button>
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

        <!-- 外观 -->
        <p class="group-title">外观</p>

        <div class="row block">
          <span class="label wide">主题</span>
          <div class="themes">
            <button
              v-for="t in THEMES"
              :key="t.id"
              class="theme-card"
              :class="{ on: settings.theme === t.id }"
              :style="{ background: t.bg, color: t.fg }"
              @click="set('theme', t.id)"
            >
              <span class="theme-aa">Aa</span>
              <span class="theme-label">{{ t.label }}</span>
            </button>
          </div>
        </div>

        <div class="row block">
          <span class="label wide">字体</span>
          <div class="chips">
            <button
              v-for="f in FONTS"
              :key="f.id"
              class="chip"
              :class="{ on: settings.fontFamily === f.id }"
              :style="{ fontFamily: f.css }"
              @click="set('fontFamily', f.id)"
            >
              字 {{ f.label }}
            </button>
          </div>
        </div>

        <!-- 文本 -->
        <p class="group-title">文本</p>

        <div class="row block enc">
          <span class="label wide">编码</span>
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
            当前按 {{ ENCODING_LABELS[encoding] || encoding }} 解码。出现乱码时换一种再试，会重建目录。
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-body {
  padding: 6px 22px calc(22px + env(safe-area-inset-bottom));
  overflow-y: auto;
}

.group-title {
  margin: 18px 0 2px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.16em;
  color: var(--muted);
}

.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 0;
  border-bottom: 1px solid var(--line-soft);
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
  width: 40px;
  flex: none;
}

.label.wide {
  display: block;
  width: auto;
  margin-bottom: 10px;
}

.range {
  flex: 1;
  min-width: 0;
  -webkit-appearance: none;
  appearance: none;
  height: 3px;
  border-radius: 999px;
  background: var(--line);
  outline: none;
}

.range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--bg-elev);
  border: 2px solid var(--accent);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16);
  cursor: pointer;
}

.range::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--bg-elev);
  border: 2px solid var(--accent);
  cursor: pointer;
}

.step {
  flex: none;
  width: 40px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--line);
  font-family: var(--serif);
  font-size: 12px;
  color: var(--fg-soft);
  background: var(--bg);
}
.step:active {
  background: var(--accent-soft);
  color: var(--accent);
  border-color: var(--accent-line);
}

.value {
  width: 38px;
  flex: none;
  text-align: right;
  font-size: 12px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

/* 主题卡片 */
.themes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.theme-card {
  height: 62px;
  border-radius: 12px;
  border: 1.5px solid var(--line);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  transition: border-color 0.16s, transform 0.16s var(--ease);
}

.theme-card.on {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-soft);
}

.theme-aa {
  font-family: var(--serif);
  font-size: 18px;
  line-height: 1;
}

.theme-label {
  font-size: 11px;
  opacity: 0.7;
  letter-spacing: 0.04em;
}

/* 字体 */
.chips {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.chip {
  padding: 9px 18px;
  border-radius: 999px;
  border: 1px solid var(--line);
  font-size: 14px;
  color: var(--fg-soft);
  background: var(--bg);
  transition: border-color 0.16s, color 0.16s, background 0.16s;
}

.chip.on {
  border-color: var(--accent-line);
  color: var(--accent);
  background: var(--accent-soft);
  font-weight: 600;
}

/* 编码 */
.enc-line {
  display: flex;
  gap: 10px;
  align-items: center;
}

.select {
  flex: 1;
  min-width: 0;
  height: 40px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: var(--bg);
  color: var(--fg);
  font-size: 14px;
  appearance: none;
}

.btn-ghost.small {
  height: 40px;
  padding: 0 16px;
  font-size: 13px;
  flex: none;
}

.hint {
  margin: 10px 0 0;
  font-size: 11px;
  line-height: 1.75;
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
