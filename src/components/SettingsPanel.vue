<script setup>
import { ref } from 'vue'
import { THEMES, rgba } from '../core/themes'

const props = defineProps({
  settings: { type: Object, required: true },
  encoding: { type: String, default: '' },
  hasBook: { type: Boolean, default: false }
})

const emit = defineEmits(['update', 'reencode', 'close'])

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

const pickedEncoding = ref(props.encoding || 'utf-8')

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

/* 主题卡预览：直接用主题自己的背景层和字色，所见即所得 */
function themeStyle(t) {
  return {
    background: t.image || t.bg,
    color: t.ink,
    borderColor: props.settings.theme === t.id ? t.accent : 'transparent'
  }
}

function paperChip(t) {
  return { background: rgba(t.paper, 0.92) }
}
</script>

<template>
  <div>
    <div class="mask" @click="$emit('close')"></div>
    <div class="sheet">
      <div class="sheet-grabber"></div>
      <div class="sheet-head">
        <span class="sheet-title">{{ hasBook ? '阅读设置' : '阅读外观' }}</span>
        <button class="btn-done" @click="$emit('close')">完成</button>
      </div>

      <div class="settings-body">
        <!-- 背景氛围 -->
        <p class="group-title">背景氛围</p>

        <div class="theme-strip">
          <button
            v-for="t in THEMES"
            :key="t.id"
            class="theme-card"
            :class="{ on: settings.theme === t.id }"
            :style="themeStyle(t)"
            @click="set('theme', t.id)"
          >
            <span class="theme-top">
              <span class="theme-aa" :style="paperChip(t)">Aa</span>
            </span>
            <span class="theme-name">{{ t.name }}</span>
          </button>
        </div>

        <div class="row">
          <span class="label">卡片</span>
          <input
            class="range"
            type="range"
            min="0.45"
            max="1"
            step="0.02"
            :value="settings.cardAlpha"
            @input="set('cardAlpha', Number($event.target.value))"
          />
          <span class="value">{{ Math.round(settings.cardAlpha * 100) }}%</span>
        </div>

        <div class="row">
          <span class="label wide-inline">纯净阅读</span>
          <span class="row-hint">关掉背景层，只留纯纸面</span>
          <button
            class="switch"
            :class="{ on: settings.pure }"
            role="switch"
            :aria-checked="settings.pure"
            @click="set('pure', !settings.pure)"
          >
            <i></i>
          </button>
        </div>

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
        <template v-if="hasBook">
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
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-body {
  padding: 4px 20px calc(22px + env(safe-area-inset-bottom));
  overflow-y: auto;
}

.group-title {
  margin: 18px 0 4px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.16em;
  color: var(--muted);
}

/* ===== 背景主题条 ===== */
.theme-strip {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding: 4px 0 10px;
  scroll-snap-type: x proximity;
  scrollbar-width: none;
}
.theme-strip::-webkit-scrollbar {
  display: none;
}

.theme-card {
  flex: none;
  width: 82px;
  height: 104px;
  border-radius: 14px;
  border: 2px solid transparent;
  padding: 8px 7px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  scroll-snap-align: start;
  transition: border-color 0.16s, transform 0.16s var(--ease), box-shadow 0.16s;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.05);
}
.theme-card:active {
  transform: scale(0.97);
}
.theme-card.on {
  box-shadow: 0 0 0 3px var(--accent-soft);
}

.theme-top {
  display: flex;
  justify-content: flex-end;
}

.theme-aa {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 12px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

.theme-name {
  font-size: 11.5px;
  letter-spacing: 0.04em;
  text-align: center;
  opacity: 0.92;
}

/* ===== 行 ===== */
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line-soft);
}

.row.block {
  display: block;
}

.row:last-child {
  border-bottom: none;
}

.label {
  font-size: 12.5px;
  color: var(--fg-soft);
  width: 40px;
  flex: none;
}

.label.wide {
  display: block;
  width: auto;
  margin-bottom: 10px;
}

.label.wide-inline {
  width: auto;
}

.row-hint {
  flex: 1;
  min-width: 0;
  font-size: 10.5px;
  color: var(--muted);
}

/* ===== 滑块 ===== */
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
  width: 38px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid var(--line);
  font-family: var(--serif);
  font-size: 11.5px;
  color: var(--fg-soft);
  background: transparent;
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
  font-size: 11.5px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

/* ===== 开关 ===== */
.switch {
  flex: none;
  width: 44px;
  height: 26px;
  border-radius: 999px;
  background: var(--line);
  padding: 3px;
  transition: background 0.2s;
}
.switch i {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s var(--ease);
}
.switch.on {
  background: var(--accent);
}
.switch.on i {
  transform: translateX(18px);
}

/* ===== 字体 ===== */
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
  background: transparent;
  transition: border-color 0.16s, color 0.16s, background 0.16s;
}

.chip.on {
  border-color: var(--accent-line);
  color: var(--accent);
  background: var(--accent-soft);
  font-weight: 600;
}

/* ===== 编码 ===== */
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
  background: transparent;
  color: var(--fg);
  font-size: 13.5px;
  appearance: none;
}

.btn-ghost.small {
  height: 40px;
  padding: 0 16px;
  font-size: 12.5px;
  flex: none;
  background: transparent;
}

.hint {
  margin: 10px 0 0;
  font-size: 10.5px;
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
