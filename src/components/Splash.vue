<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { sceneLayer, sceneVars } from '../core/scenes'

const props = defineProps({
  scene: { type: Object, default: null }
})

const emit = defineEmits(['done'])

const CHARS = '欢迎来到长读'.split('')
const leaving = ref(false)

/* 开场这张图如果偏深，字和印框就跟着反白，不用另外配一套 */
const tone = computed(() => (props.scene ? sceneVars(props.scene, 0.9) : {}))
const dark = computed(() => (props.scene ? props.scene.mode === 'dark' : false))
/* 开场页自己铺这张图（不透明），底下的书架还没露脸 */
const skin = computed(() => {
  if (!props.scene) return {}
  return { background: sceneLayer(props.scene, dark.value ? 0.34 : 0.16) }
})

let holdTimer = null
let exitTimer = null

function finish() {
  if (leaving.value) return
  leaving.value = true
  exitTimer = setTimeout(() => emit('done'), 380)
}

onMounted(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  holdTimer = setTimeout(finish, reduce ? 900 : 2400)
})

onBeforeUnmount(() => {
  clearTimeout(holdTimer)
  clearTimeout(exitTimer)
})
</script>

<template>
  <div
    class="splash"
    :class="{ leaving }"
    :style="[tone, skin]"
    :data-tone="dark ? 'dark' : 'light'"
    @click="finish"
    @touchstart.passive="finish"
  >
    <div class="ink" aria-hidden="true">
      <i class="blob b1"></i>
      <i class="blob b2"></i>
      <i class="blob b3"></i>
    </div>

    <div class="stage">
      <div class="halo" aria-hidden="true"></div>

      <div class="seal" aria-hidden="true">
        <svg viewBox="0 0 100 100">
          <rect x="4" y="4" width="92" height="92" rx="24" />
        </svg>
        <span>读</span>
      </div>

      <h1 class="title">
        <span v-for="(c, i) in CHARS" :key="i" class="ch" :style="{ '--i': i }">{{ c }}</span>
      </h1>

      <div class="rule" aria-hidden="true"></div>
      <p class="tag">把一本书，读成一本书的样子</p>
    </div>

    <div class="foot">
      <div class="load" aria-hidden="true"><i></i></div>
      <p class="hint">轻触任意处进入</p>
    </div>
  </div>
</template>

<style scoped>
.splash {
  position: fixed;
  inset: 0;
  z-index: 300;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(env(safe-area-inset-top) + 20px) 26px calc(env(safe-area-inset-bottom) + 20px);
  /* 背景由下面 backdrop/skin 那层负责，这里透明，避免盖住场景图 */
  background: transparent;
  overflow: hidden;
  opacity: 1;
  transition: opacity 0.38s ease;
  -webkit-tap-highlight-color: transparent;
}

.splash.leaving {
  opacity: 0;
  pointer-events: none;
}

/* ===== 背景：缓缓流动的墨雾 ===== */
.ink {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.blob {
  position: absolute;
  border-radius: 50%;
  background: var(--fg);
  filter: blur(52px);
  opacity: 0;
  will-change: transform;
  animation: mist 18s ease-in-out infinite, mistIn 1.6s ease-out forwards;
}

.b1 {
  width: 64vmin;
  height: 64vmin;
  left: -24vmin;
  top: 6%;
}

.b2 {
  width: 48vmin;
  height: 48vmin;
  right: -18vmin;
  top: 38%;
  animation-delay: 0.3s, 0.25s;
  animation-duration: 22s, 1.6s;
}

.b3 {
  width: 72vmin;
  height: 72vmin;
  left: 14%;
  bottom: -32vmin;
  animation-delay: 0.6s, 0.5s;
  animation-duration: 26s, 1.6s;
}

@keyframes mist {
  0%,
  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  35% {
    transform: translate3d(5vmin, -4vmin, 0) scale(1.14);
  }
  70% {
    transform: translate3d(-4vmin, 3vmin, 0) scale(0.93);
  }
}

@keyframes mistIn {
  to {
    opacity: 0.05;
  }
}

.stage {
  position: relative;
  width: 100%;
  text-align: center;
}

/* 文字底下压一层纸色薄雾：遇到山水画也能看清。
   颜色取自当前场景的纸色，深色图（月夜）就压成暗雾，浅色图就是留白 */
.stage::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 165%;
  height: 128%;
  transform: translate(-50%, -50%);
  background: radial-gradient(ellipse at center, var(--paper-bg) 0%, rgba(0, 0, 0, 0) 68%);
  opacity: 0.9;
  pointer-events: none;
}

.stage > * {
  position: relative;
  z-index: 1;
}

.halo {
  position: absolute;
  left: 50%;
  top: 42%;
  width: 56vmin;
  height: 56vmin;
  margin: -28vmin 0 0 -28vmin;
  border-radius: 50%;
  background: radial-gradient(circle, var(--accent-soft) 0%, transparent 64%);
  opacity: 0;
  animation: halo 3.4s ease-out forwards;
  pointer-events: none;
}

@keyframes halo {
  0% {
    opacity: 0;
    transform: scale(0.72);
  }
  45% {
    opacity: 0.7;
  }
  100% {
    opacity: 0.38;
    transform: scale(1.04);
  }
}

/* ===== 印：一圈慢慢画满，中间「读」从雾里落定 ===== */
.seal {
  position: relative;
  width: 76px;
  height: 76px;
  margin: 0 auto 24px;
  display: grid;
  place-items: center;
}

.seal svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.seal rect {
  fill: none;
  stroke: var(--accent);
  stroke-width: 1.1;
  stroke-linejoin: round;
  stroke-dasharray: 332;
  stroke-dashoffset: 332;
  opacity: 0.72;
  animation: draw 1s 0.1s cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

@keyframes draw {
  to {
    stroke-dashoffset: 0;
  }
}

.seal span {
  font-family: var(--serif);
  font-size: 30px;
  line-height: 1;
  color: var(--accent);
  opacity: 0;
  animation: sealIn 0.9s 0.42s cubic-bezier(0.2, 0.9, 0.25, 1) forwards;
}

@keyframes sealIn {
  from {
    opacity: 0;
    transform: scale(0.72);
    filter: blur(7px);
  }
  to {
    opacity: 1;
    transform: scale(1);
    filter: blur(0);
  }
}

/* ===== 标题逐字浮起 ===== */
.title {
  display: flex;
  justify-content: center;
  margin: 0;
  font-family: var(--serif);
  font-size: 27px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--fg);
}

.ch {
  display: inline-block;
  opacity: 0;
  transform: translateY(14px);
  filter: blur(8px);
  animation: rise 0.9s cubic-bezier(0.2, 0.9, 0.25, 1) forwards;
  animation-delay: calc(0.3s + var(--i) * 0.085s);
}

@keyframes rise {
  to {
    opacity: 1;
    transform: translateY(0);
    filter: blur(0);
  }
}

.rule {
  width: 108px;
  height: 1px;
  margin: 18px auto 0;
  background: var(--accent-line);
  transform: scaleX(0);
  transform-origin: center;
  animation: rule 1s 0.9s cubic-bezier(0.2, 0.9, 0.25, 1) forwards;
}

@keyframes rule {
  0% {
    transform: scaleX(0);
    opacity: 0;
  }
  25% {
    opacity: 1;
  }
  100% {
    transform: scaleX(1);
    opacity: 1;
  }
}

.tag {
  margin: 14px 0 0;
  font-family: var(--serif);
  font-size: 13.5px;
  letter-spacing: 0.12em;
  text-indent: 0.12em;
  color: var(--fg-soft);
  opacity: 0;
  animation: fadeUp 0.8s 1.05s ease forwards;
}

@keyframes fadeUp {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ===== 底部：一条流过去的光，和提示 ===== */
.foot {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(env(safe-area-inset-bottom) + 44px);
  text-align: center;
}

.foot::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -34px;
  height: 150px;
  background: linear-gradient(to top, var(--bg) 12%, rgba(0, 0, 0, 0) 100%);
  opacity: 0.6;
  pointer-events: none;
  z-index: -1;
}

.load {
  width: 64px;
  height: 2px;
  margin: 0 auto 13px;
  border-radius: 2px;
  background: var(--line-soft);
  overflow: hidden;
}

.load i {
  display: block;
  width: 100%;
  height: 100%;
  background: var(--accent);
  transform: scaleX(0);
  transform-origin: left;
  opacity: 0.7;
  animation: fill 2.15s 0.15s cubic-bezier(0.35, 0.7, 0.3, 1) forwards;
}

@keyframes fill {
  to {
    transform: scaleX(1);
  }
}

.hint {
  margin: 0;
  width: max-content;
  margin-inline: auto;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 11px;
  letter-spacing: 0.18em;
  text-indent: 0.18em;
  color: var(--fg-soft);
  /* 图片底部经常是亮的（雾、水），这行小字垫一层纸色药丸才看得见 */
  background: var(--paper-bg);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  opacity: 0;
  animation: hintIn 0.7s 1.35s ease forwards;
}

@keyframes hintIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 0.95;
    transform: translateY(0);
  }
}

/* 深色图（夜空、雾竹）上给字加一层暗晕，别被月光吃掉 */
.splash[data-tone='dark'] .title,
.splash[data-tone='dark'] .tag,
.splash[data-tone='dark'] .hint,
.splash[data-tone='dark'] .seal span {
  text-shadow: 0 2px 20px rgba(6, 12, 20, 0.72), 0 1px 3px rgba(6, 12, 20, 0.5);
}

@media (prefers-reduced-motion: reduce) {
  .seal span,
  .ch,
  .rule,
  .tag,
  .hint,
  .load i {
    animation-delay: 0s !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
  }
}
</style>
