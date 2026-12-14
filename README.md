# 长读 · 本地长文本阅读器

浏览器里的 TXT 阅读器。把文件拖进浏览器就能读，可以装到手机主屏当 App 用，断网也能读。

**本工具不提供任何书籍内容**，只是一个阅读环境；文件不上传、不存在服务端，全部留在自己设备上。

在线地址：https://okla-ops.github.io/changdu-reader/

## 能做什么

| 能力 | 说明 |
| --- | --- |
| 编码自适应 | 自动识别 UTF-8 / GB18030（GBK），乱码可手动切换重解码 |
| 章节切分 | 识别「第 X 章 / 回 / 节 / 卷」等标记；没有标记就定长分段 |
| 大文本不卡 | 只渲染当前章 + 下一章，整本书常驻内存但不进 DOM |
| 阅读进度 | 记住读到哪一章、章内百分比，重开回到原处 |
| 排版 | 字号 / 行距 / 页宽 / 三种主题 / 三种字体 |
| 离线 | Service Worker 预缓存外壳，断网仍可打开 |
| 备份 | 导出 / 恢复 JSON 备份（iOS 会清理本地数据，建议定期导出）|

## 技术要点

1. **编码识别**：先看 BOM；没有 BOM 就按 UTF-8 试解样本，统计替换字符 `\uFFFD` 占比，超过阈值再试 GB18030，取坏字符更少者。
2. **章节切分**：只记录字符偏移，不复制正文；单章超过 12000 字按段落二次切分，避免一章几万字卡住渲染。
3. **存储分层**：IndexedDB 拆成 `books` / `files` / `progress` 三个 store，书架列表只读元数据，不碰文件内容。

## 本地运行

```bash
npm install
npm run icons    # 生成 PWA 图标（纯 Node，无依赖）
npm run dev
npm test         # 核心逻辑自测
npm run build
npm run preview
```

## 部署

推送到 `main` 后，GitHub Actions（`.github/workflows/deploy.yml`）会自动安装依赖、生成图标、构建，并发布到 GitHub Pages。

构建使用 `base: './'`，产物不绑定根路径，既能放在 `用户名.github.io/仓库名/` 这种子路径，也能放在自定义域名的根路径。

## 安装到手机

- **Android**：用 Chrome 打开，底部会弹「安装应用」；或右上角 ⋮ → 安装应用。
- **iOS**：用 Safari 打开 → 分享 → 添加到主屏幕。若分享面板里没有该项，滑到底部点「编辑操作」手动开启。

注意：自带浏览器（微信、QQ、手机内置）基本不支持 Service Worker，装出来的版本断网打不开。

## 目录结构

```
src/
  core/        encoding 编码识别 · chapter 章节切分 · storage IndexedDB · backup 备份 · install 安装引导
  components/  Bookshelf 书架 · Reader 阅读器 · TocPanel 目录 · SettingsPanel 设置
public/        manifest.webmanifest · sw.js
scripts/       gen-icons 图标生成 · selftest 自测
```

## 声明

仅提供阅读工具，不内置、不提供、不分发任何书籍内容。请自行确认所阅读内容的合法来源。
