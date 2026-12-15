<script setup>
import { computed } from 'vue'
import { sceneLayer } from '../core/scenes'

const props = defineProps({
  scene: { type: Object, default: null },
  /* 动效强度：0 关闭，1 默认（很慢的漂移） */
  motion: { type: Number, default: 1 }
})

const layer = computed(() => sceneLayer(props.scene))
const tone = computed(() => (props.scene ? props.scene.mode : 'light'))
</script>

<template>
  <div class="backdrop" :data-tone="tone">
    <div class="layer base" :style="{ background: layer }"></div>
    <div
      class="layer drift"
      :class="{ still: !motion }"
      :style="{ background: layer, '--drift': motion ? '56s' : '0s' }"
    ></div>
    <div class="soft"></div>
  </div>
</template>

<style scoped>
/* 整屏背景：两层同一张图，上面那层极慢地游走，
   两层错开一点，看上去像纸下的光在动 */
.backdrop {
  position: fixed;
  inset: 0;
  /* 放在内容下面； .app 有 isolation，负层级不会漏到 body 之外 */
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
  background: var(--bg);
}

.layer {
  position: absolute;
  inset: 0;
  background-size: cover !important;
  background-position: center !important;
  background-repeat: no-repeat !important;
  will-change: transform;
}

.drift {
  opacity: 0.62;
  animation: drift var(--drift, 56s) ease-in-out infinite alternate;
}

/* 一层极淡的纸雾，把照片压回"纸"的感觉，也让字更稳 */
.soft {
  position: absolute;
  inset: 0;
  background: radial-gradient(120% 80% at 50% 0%, rgba(255, 255, 255, 0.28), transparent 62%);
}

.backdrop[data-tone='dark'] .soft {
  background: radial-gradient(120% 80% at 50% 0%, rgba(0, 0, 0, 0.2), transparent 62%);
}

@keyframes drift {
  from {
    transform: scale(1.02) translate3d(0, 0, 0);
  }
  to {
    transform: scale(1.1) translate3d(-2.2%, -1.6%, 0);
  }
}

.drift.still {
  animation: none;
  transform: scale(1.04);
}

@media (prefers-reduced-motion: reduce) {
  .drift {
    animation: none;
    transform: scale(1.04);
  }
}
</style>
