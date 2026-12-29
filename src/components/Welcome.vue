<script setup>
defineEmits(['import', 'shelf', 'backup'])
</script>

<template>
  <div class="welcome">
    <div class="brand">
      <h1 class="name">长读</h1>
      <p class="sub">本地长文本阅读器</p>
      <span class="divider"></span>
      <p class="line">把一本书，读成一本书的样子</p>
    </div>

    <div class="actions">
      <button class="btn-primary wide" @click="$emit('import')">导入第一本书</button>
      <button class="ghost" @click="$emit('shelf')">先去书架看看</button>
    </div>

    <div class="foot">
      <p class="privacy">文件只保存在本机，不会上传</p>
      <button class="restore" @click="$emit('backup')">从备份恢复</button>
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
  justify-content: space-between;
  gap: 20px;
  padding: calc(56px + env(safe-area-inset-top)) 28px calc(26px + env(safe-area-inset-bottom));
  overflow-y: auto;
  color: var(--fg);
}

.brand {
  margin-top: auto;
  text-align: center;
}

.name {
  margin: 0;
  font-family: var(--serif);
  font-size: 36px;
  font-weight: 600;
  letter-spacing: 0.34em;
  text-indent: 0.34em;
}

.sub {
  margin: 12px 0 0;
  font-size: 12px;
  letter-spacing: 0.22em;
  text-indent: 0.22em;
  color: var(--fg-soft);
}

.divider {
  display: block;
  width: 28px;
  height: 1px;
  margin: 24px auto 18px;
  background: var(--accent-line);
}

.line {
  margin: 0;
  font-family: var(--serif);
  font-size: 15px;
  letter-spacing: 0.08em;
  color: var(--fg-soft);
}

.actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  margin-top: auto;
  padding-top: 28px;
}

.btn-primary.wide {
  width: 100%;
  height: 50px;
  font-size: 15.5px;
  border-radius: 14px;
  box-shadow: none;
  /* 深墨底纸色字 / 深底场景自动反白，保证任何背景图上都清楚 */
  background: var(--fg);
  color: var(--bg-elev);
}

.ghost {
  height: 44px;
  font-size: 13.5px;
  color: var(--fg-soft);
}

.foot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
}

.privacy {
  margin: 0;
  font-size: 11px;
  line-height: 1.6;
  color: var(--muted);
}

.restore {
  font-size: 12px;
  color: var(--accent);
  padding: 6px 10px;
}
</style>
