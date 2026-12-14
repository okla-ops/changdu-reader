<script setup>
defineEmits(['import', 'shelf', 'backup'])

const STEPS = [
  { n: '01', t: '选一个 txt', d: 'MD 也行，编码自动识别' },
  { n: '02', t: '自动分章', d: '章节名抓出来做成目录' },
  { n: '03', t: '点开就读', d: '字号、背景、进度都记得' }
]
</script>

<template>
  <div class="welcome">
    <div class="halo"></div>

    <div class="brand">
      <div class="mark">读</div>
      <h1 class="name">长读</h1>
      <p class="sub">本地长文本阅读器</p>
      <p class="line">把一本书，读成一本书的样子</p>
    </div>

    <ul class="steps">
      <li v-for="s in STEPS" :key="s.n" class="step">
        <span class="step-n">{{ s.n }}</span>
        <span class="step-text">
          <span class="step-t">{{ s.t }}</span>
          <span class="step-d">{{ s.d }}</span>
        </span>
      </li>
    </ul>

    <div class="actions">
      <button class="btn-primary wide" @click="$emit('import')">导入第一本书</button>
      <button class="ghost" @click="$emit('shelf')">先去书架看看</button>
    </div>

    <div class="foot">
      <p class="privacy">文件不会上传，只留在这台设备的浏览器里。</p>
      <button class="restore" @click="$emit('backup')">已有备份？从这里恢复</button>
    </div>
  </div>
</template>

<style scoped>
.welcome {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 26px;
  padding: calc(28px + env(safe-area-inset-top)) 26px calc(24px + env(safe-area-inset-bottom));
  overflow-y: auto;
}

.halo {
  position: absolute;
  top: 6%;
  left: 50%;
  width: 280px;
  height: 280px;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(circle, var(--accent-soft) 0%, transparent 66%);
  opacity: 0.65;
  pointer-events: none;
}

.brand {
  position: relative;
  text-align: center;
}

.mark {
  width: 84px;
  height: 84px;
  margin: 0 auto 20px;
  border-radius: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 38px;
  color: var(--accent);
  background: var(--paper-bg);
  border: 1px solid var(--accent-line);
  box-shadow: 0 18px 40px -22px rgba(30, 40, 60, 0.5);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.name {
  margin: 0;
  font-family: var(--serif);
  font-size: 30px;
  font-weight: 600;
  letter-spacing: 0.3em;
  text-indent: 0.3em;
}

.sub {
  margin: 8px 0 0;
  font-size: 11.5px;
  letter-spacing: 0.22em;
  text-indent: 0.22em;
  color: var(--muted);
}

.line {
  margin: 18px 0 0;
  font-family: var(--serif);
  font-size: 15px;
  letter-spacing: 0.06em;
  color: var(--fg-soft);
}

.steps {
  list-style: none;
  margin: 0;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  border-radius: var(--radius);
  background: var(--paper-bg);
  border: 1px solid var(--line-soft);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.step {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.step-n {
  flex: none;
  font-family: var(--serif);
  font-size: 11px;
  color: var(--accent);
  letter-spacing: 0.06em;
  opacity: 0.8;
}

.step-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.step-t {
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.step-d {
  font-size: 11.5px;
  color: var(--muted);
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: stretch;
}

.btn-primary.wide {
  width: 100%;
  height: 50px;
  font-size: 15.5px;
}

.ghost {
  height: 44px;
  border-radius: 999px;
  font-size: 13.5px;
  color: var(--fg-soft);
}
.ghost:active {
  background: var(--accent-soft);
  color: var(--accent);
}

.foot {
  text-align: center;
}

.privacy {
  margin: 0;
  font-size: 11px;
  line-height: 1.7;
  color: var(--muted);
}

.restore {
  margin-top: 6px;
  font-size: 12px;
  color: var(--accent);
  padding: 6px 10px;
  opacity: 0.9;
}
</style>
