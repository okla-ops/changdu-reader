<script setup>
import { ref } from 'vue'
import { TEXTURES } from '../core/themes'

const props = defineProps({
  settings: { type: Object, required: true },
  encoding: { type: String, default: 'utf-8' }
})

const emit = defineEmits(['patch', 'close', 'reencode'])

const PAPERS = [
  { name: '米白', theme: 'paper', bg: '#f7f4ee' },
  { name: '暖黄', theme: 'parchment', bg: '#f3ead7' },
  { name: '护眼绿', theme: 'eyecare', bg: '#e5eddc' },
  { name: '雾蓝', theme: 'mistblue', bg: '#e8eef7' },
  { name: '夜间', theme: 'graphite', bg: '#191919' }
]

const MODES = [
  { id: 'curl', label: '仿真' },
  { id: 'cover', label: '覆盖' },
  { id: 'slide', label: '平移' },
  { id: 'scroll', label: '上下' },
  { id: 'none', label: '无动画' }
]

const FONT_OPTIONS = [
  { value: 'serif', label: '宋体' },
  { value: 'sans', label: '黑体' },
  { value: 'kai', label: '楷体' }
]

const ENCODINGS = [
  { value: 'utf-8', label: 'UTF-8' },
  { value: 'gb18030', label: 'GB18030（简体中文）' },
  { value: 'gbk', label: 'GBK' },
  { value: 'big5', label: 'Big5（繁体中文）' },
  { value: 'utf-16le', label: 'UTF-16 LE' },
  { value: 'utf-16be', label: 'UTF-16 BE' }
]

const spacingOpen = ref(false)
const advancedOpen = ref(false)
const encDraft = ref(props.encoding || 'utf-8')

function thumbUrl(file) {
  return `url("${new URL('backgrounds/' + file, document.baseURI).href}")`
}

function pickPaper(p) {
  emit('patch', { theme: p.theme, texture: '', pure: false })
}

function pickTexture(file) {
  if (!file) {
    emit('patch', { texture: '', pure: false })
    return
  }
  emit('patch', { texture: file, pure: false, cardAlpha: 0.38, theme: 'parchment' })
}

function stepFont(delta) {
  const next = Math.max(14, Math.min(30, (Number(props.settings.fontSize) || 20) + delta))
  emit('patch', { fontSize: next })
}

function onBrightness(e) {
  emit('patch', { brightness: Math.max(0.35, Math.min(1, Number(e.target.value) / 100)) })
}
</script>

<template>
  <div class="rs-mask" @click="$emit('close')">
    <section class="reader-settings" aria-label="阅读设置面板" @click.stop>
      <div class="rs-grabber"></div>

      <!-- 亮度 -->
      <div class="rs-row brightness-row">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7" />
        </svg>
        <input
          class="rs-range"
          type="range"
          min="35"
          max="100"
          :value="Math.round((settings.brightness ?? 1) * 100)"
          aria-label="亮度"
          @input="onBrightness"
        />
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
          <circle cx="12" cy="12" r="5" />
          <path d="M12 1.8V4.2M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4M4.3 4.3 6 6M18 18l1.7 1.7M19.7 4.3 18 6M6 18l-1.7 1.7" />
        </svg>
      </div>

      <!-- 字号 + 字体 -->
      <div class="rs-row">
        <span class="rs-label">字号</span>
        <div class="font-stepper">
          <button aria-label="减小字号" :disabled="settings.fontSize <= 14" @click="stepFont(-1)">A-</button>
          <span class="fs-num">{{ settings.fontSize }}</span>
          <button aria-label="增大字号" :disabled="settings.fontSize >= 30" @click="stepFont(1)">A+</button>
        </div>
        <label class="font-select-wrap">
          <select
            class="font-select"
            :value="settings.fontFamily"
            aria-label="字体"
            @change="$emit('patch', { fontFamily: $event.target.value })"
          >
            <option v-for="f in FONT_OPTIONS" :key="f.value" :value="f.value">{{ f.label }}</option>
          </select>
        </label>
      </div>

      <!-- 纸色圆点 -->
      <div class="rs-row">
        <span class="rs-label">颜色</span>
        <div class="dot-row">
          <button
            v-for="p in PAPERS"
            :key="p.theme"
            class="color-dot"
            :class="{ on: settings.theme === p.theme && !settings.texture }"
            :style="{ background: p.bg }"
            :aria-label="'纸色-' + p.name"
            :data-theme="p.theme"
            :title="p.name"
            @click="pickPaper(p)"
          >
            <span v-if="settings.theme === p.theme && !settings.texture" class="dot-check">✓</span>
          </button>
        </div>
      </div>

      <!-- 纸纹背景：保留你原有的背景图 -->
      <div class="rs-block">
        <div class="block-head">
          <span class="rs-label">背景</span>
          <span class="block-hint">背景图会直接铺在字下面</span>
        </div>
        <div class="bg-strip">
          <button
            class="bg-tile plain-tile"
            :class="{ on: !settings.texture || settings.pure }"
            aria-label="纯色背景"
            data-texture=""
            @click="pickTexture('')"
          >
            <span>纯色</span>
          </button>
          <button
            v-for="t in TEXTURES"
            :key="t.id"
            class="bg-tile"
            :class="{ on: settings.texture === t.id && !settings.pure }"
            :style="{ backgroundImage: thumbUrl(t.file) }"
            :aria-label="'背景-' + t.name"
            :data-texture="t.id"
            @click="pickTexture(t.id)"
          >
            <span>{{ t.name }}</span>
          </button>
        </div>
        <div v-if="settings.texture && !settings.pure" class="veil-row">
          <span>背景图浓淡</span>
          <input
            class="rs-range"
            type="range"
            min="25"
            max="80"
            :value="Math.round((1 - (settings.cardAlpha ?? 0.38)) * 100)"
            aria-label="背景图浓淡"
            @input="$emit('patch', { cardAlpha: Number((1 - $event.target.value / 100).toFixed(2)) })"
          />
        </div>
      </div>

      <!-- 翻页方式：五种，自己选 -->
      <div class="rs-block">
        <div class="block-head">
          <span class="rs-label">翻页</span>
          <span class="block-hint">五种方式随时切换</span>
        </div>
        <div class="turn-seg">
          <button
            v-for="m in MODES"
            :key="m.id"
            class="turn-btn"
            :class="{ on: (settings.pageMode || 'scroll') === m.id }"
            :data-mode="m.id"
            @click="$emit('patch', { pageMode: m.id })"
          >
            {{ m.label }}
          </button>
        </div>
      </div>

      <!-- 间距设置（折叠） -->
      <button class="fold-head" :aria-expanded="spacingOpen" @click="spacingOpen = !spacingOpen">
        <span>间距设置</span>
        <span class="fold-arrow" :class="{ open: spacingOpen }">›</span>
      </button>
      <div v-if="spacingOpen" class="fold-body">
        <div class="sub-row">
          <span>行距</span>
          <input
            class="rs-range"
            type="range"
            min="1.4"
            max="2.6"
            step="0.05"
            :value="settings.lineHeight"
            @input="$emit('patch', { lineHeight: Number($event.target.value) })"
          />
          <em>{{ Number(settings.lineHeight).toFixed(2) }}</em>
        </div>
        <div class="sub-row">
          <span>段距</span>
          <input
            class="rs-range"
            type="range"
            min="0.2"
            max="1.8"
            step="0.05"
            :value="settings.paraSpacing"
            @input="$emit('patch', { paraSpacing: Number($event.target.value) })"
          />
          <em>{{ Number(settings.paraSpacing).toFixed(2) }}</em>
        </div>
        <div class="sub-row">
          <span>页边距</span>
          <input
            class="rs-range"
            type="range"
            min="14"
            max="48"
            :value="settings.marginX"
            @input="$emit('patch', { marginX: Number($event.target.value) })"
          />
          <em>{{ settings.marginX }}</em>
        </div>
      </div>

      <!-- 更多设置（纯净、微动、编码） -->
      <button class="fold-head" :aria-expanded="advancedOpen" @click="advancedOpen = !advancedOpen">
        <span>更多设置</span>
        <span class="fold-arrow" :class="{ open: advancedOpen }">›</span>
      </button>
      <div v-if="advancedOpen" class="fold-body">
        <div class="switch-row">
          <span>纯净阅读（关闭背景图）</span>
          <button class="switch" :class="{ on: settings.pure }" @click="$emit('patch', { pure: !settings.pure })">
            <i></i>
          </button>
        </div>
        <div class="switch-row">
          <span>三屏背景微动</span>
          <button class="switch" :class="{ on: settings.motion !== false }" @click="$emit('patch', { motion: settings.motion === false })">
            <i></i>
          </button>
        </div>
        <div class="reencode-row">
          <select v-model="encDraft" class="enc-select" aria-label="文本编码">
            <option v-for="e in ENCODINGS" :key="e.value" :value="e.value">{{ e.label }}</option>
          </select>
          <button class="reencode-btn" @click="$emit('reencode', encDraft)">重新解码</button>
        </div>
      </div>

      <div class="rs-footer">
        <button class="done-btn" @click="$emit('close')">完成</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.rs-mask {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: rgba(18, 16, 12, 0.32);
  display: flex;
  align-items: flex-end;
}

.reader-settings {
  width: 100%;
  max-height: 88dvh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  background: var(--bg-elev);
  color: var(--fg);
  border-radius: 18px 18px 0 0;
  padding: 8px 20px calc(16px + env(safe-area-inset-bottom));
  box-shadow: 0 -12px 36px rgba(0, 0, 0, 0.18);
  animation: rsUp 0.22s var(--ease);
}

@keyframes rsUp {
  from { transform: translateY(36px); opacity: 0.85; }
  to { transform: translateY(0); opacity: 1; }
}

.rs-grabber {
  width: 36px;
  height: 4px;
  border-radius: 99px;
  background: var(--line);
  margin: 0 auto 10px;
}

.rs-row {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 50px;
  padding: 6px 0;
}

.brightness-row {
  color: var(--fg-soft);
}

.rs-label {
  flex: none;
  width: 36px;
  font-size: 13.5px;
  color: var(--fg-soft);
}

.rs-range {
  flex: 1;
  min-width: 0;
  -webkit-appearance: none;
  appearance: none;
  height: 4px;
  border-radius: 99px;
  background: var(--line);
}

.rs-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.22);
}

.rs-range::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border: none;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.22);
}

.font-stepper {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 44px 1fr;
  align-items: center;
  height: 38px;
  border-radius: 10px;
  background: rgba(127, 114, 92, 0.1);
}

.font-stepper button {
  height: 100%;
  font-size: 15px;
  color: var(--fg);
}

.font-stepper button:disabled {
  opacity: 0.35;
}

.fs-num {
  text-align: center;
  font-size: 14px;
  font-weight: 600;
}

.font-select-wrap {
  flex: none;
  width: 84px;
  height: 38px;
  border-radius: 10px;
  background: rgba(127, 114, 92, 0.1);
  display: flex;
  align-items: center;
}

.font-select {
  width: 100%;
  height: 100%;
  border: none;
  background: transparent;
  text-align: center;
  font-size: 13.5px;
  color: var(--fg);
  outline: none;
}

.dot-row {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 2px;
}

.color-dot {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(90, 80, 60, 0.2);
  display: grid;
  place-items: center;
  color: #3d362b;
  position: relative;
}

.color-dot.on {
  box-shadow: 0 0 0 2px var(--bg-elev), 0 0 0 3.5px var(--fg-soft);
}

.color-dot[data-theme='graphite'] .dot-check {
  color: #f5f1e8;
}

.dot-check {
  font-size: 14px;
  font-weight: 700;
}

.rs-block {
  padding: 10px 0 8px;
}

.block-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;
}

.block-head .rs-label {
  width: auto;
}

.block-hint {
  font-size: 11.5px;
  color: var(--muted);
}

.bg-strip {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding: 2px 2px 6px;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.bg-strip::-webkit-scrollbar {
  display: none;
}

.bg-tile {
  flex: none;
  width: 56px;
  height: 72px;
  border-radius: 8px;
  background-color: var(--bg);
  background-size: cover;
  background-position: center;
  border: 1.5px solid transparent;
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.bg-tile span {
  width: 100%;
  padding: 10px 0 3px;
  font-size: 10px;
  color: #3b3327;
  background: linear-gradient(to top, rgba(255, 252, 244, 0.9), rgba(255, 252, 244, 0));
}

.plain-tile {
  background-color: #f3ead7;
}

.bg-tile.on {
  border-color: var(--reader-accent, #e0583c);
  box-shadow: 0 0 0 1px var(--reader-accent, #e0583c);
}

.veil-row {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--muted);
}

.veil-row span {
  flex: none;
}

.turn-seg {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 2px;
  padding: 4px;
  border-radius: 11px;
  background: rgba(127, 114, 92, 0.12);
}

.turn-btn {
  height: 34px;
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--fg-soft);
  transition: background 0.16s ease, box-shadow 0.16s ease;
}

.turn-btn.on {
  background: var(--bg-elev);
  color: var(--fg);
  font-weight: 600;
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.14);
}

.fold-head {
  width: 100%;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-top: 1px solid var(--line-soft);
  margin-top: 6px;
  font-size: 13.5px;
  color: var(--fg-soft);
}

.fold-arrow {
  font-size: 20px;
  line-height: 1;
  transform: rotate(90deg);
  transition: transform 0.18s ease;
  color: var(--muted);
}

.fold-arrow.open {
  transform: rotate(-90deg);
}

.fold-body {
  padding: 2px 0 10px;
}

.sub-row {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 36px;
  font-size: 12.5px;
  color: var(--fg-soft);
}

.sub-row span {
  width: 44px;
  flex: none;
}

.sub-row em {
  width: 30px;
  flex: none;
  font-style: normal;
  text-align: right;
  color: var(--muted);
  font-size: 11.5px;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 40px;
  font-size: 13px;
  color: var(--fg-soft);
}

.switch {
  width: 42px;
  height: 24px;
  border-radius: 99px;
  background: rgba(127, 114, 92, 0.25);
  padding: 2px;
  display: flex;
  align-items: center;
  transition: background 0.18s ease;
}

.switch i {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transition: transform 0.18s ease;
}

.switch.on {
  background: #5c9e54;
}

.switch.on i {
  transform: translateX(18px);
}

.reencode-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
}

.enc-select {
  flex: 1;
  min-width: 0;
  height: 36px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--bg);
  color: var(--fg);
  padding: 0 8px;
  font-size: 12.5px;
}

.reencode-btn {
  flex: none;
  height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  background: rgba(127, 114, 92, 0.13);
  color: var(--fg);
  font-size: 12.5px;
}

.rs-footer {
  margin-top: 8px;
}

.done-btn {
  width: 100%;
  height: 40px;
  border-radius: 10px;
  background: rgba(127, 114, 92, 0.12);
  color: var(--fg);
  font-size: 14px;
  font-weight: 500;
}
</style>
