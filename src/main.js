import { createApp } from 'vue'
import App from './App.vue'
import './styles/base.css'

createApp(App).mount('#app')

// 注册 Service Worker：只在 https 或 localhost 下有效
// 用相对路径注册，保证部署在子路径（如 GitHub Pages 项目页）时仍能命中 sw.js
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = new URL('./sw.js', document.baseURI).href
    navigator.serviceWorker.register(swUrl, { scope: './' }).catch(() => {
      /* 静默失败：开发环境下没有 SW 也能用 */
    })
  })
}
