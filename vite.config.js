import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  // 用相对路径打包：dist 放到根路径（如 xxx.pages.dev）或子路径（如 xxx.github.io/changdu-reader/）
  // 都能正常工作，不必为不同托管方改配置重新构建
  base: './',
  plugins: [vue()],
  server: {
    host: true,
    // 允许通过隧道域名（如 *.loca.lt）访问开发服务器
    allowedHosts: true
  },
  preview: {
    host: true,
    // 同上：Vite 5.4.12 起会校验 Host 头，隧道域名需要在白名单里
    allowedHosts: true
  },
  build: {
    target: 'es2019',
    assetsInlineLimit: 2048
  }
})
