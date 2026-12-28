/* 阅读氛围（背景 + 配色）主题表
 * 全部用 CSS 渐变实现，不依赖任何外部图片：
 *  - 离线可用，也不牵扯图片版权
 *  - 体积为 0，不影响 PWA 缓存
 * 每个主题给出：底色 / 背景层 / 卡片底 / 字色阶 / 主色 / 明暗模式
 */

export const THEMES = [
  {
    id: 'paper',
    name: '宣纸',
    group: '纸感',
    mode: 'light',
    bg: '#f6f3eb',
    image: 'radial-gradient(120% 78% at 50% 0%, #fffdf6 0%, #f6f3eb 58%)',
    paper: '#fffdf8',
    ink: '#23211c',
    soft: '#514c44',
    muted: '#8d877c',
    line: '#e6dfd1',
    accent: '#2f6bff'
  },
  {
    id: 'parchment',
    name: '暖黄',
    group: '纸感',
    mode: 'light',
    bg: '#f3ead7',
    image: '#f3ead7',
    paper: '#faf4e6',
    ink: '#2c261d',
    soft: '#5c5243',
    muted: '#998c75',
    line: '#e1d6bd',
    accent: '#d95b3c'
  },
  {
    id: 'eyecare',
    name: '护眼绿',
    group: '纯色',
    mode: 'light',
    bg: '#e5eddc',
    image: '#e5eddc',
    paper: '#eef5e8',
    ink: '#253020',
    soft: '#4c5944',
    muted: '#84917a',
    line: '#d3dfc8',
    accent: '#4c7c45'
  },
  {
    id: 'mist',
    name: '晨雾',
    group: '自然',
    mode: 'light',
    bg: '#e9eef2',
    image:
      'radial-gradient(80% 55% at 18% 0%, #ffffff 0%, #e9eef2 62%), radial-gradient(70% 50% at 92% 100%, #dde8ee 0%, transparent 72%)',
    paper: '#f8fbfd',
    ink: '#232a30',
    soft: '#4b545c',
    muted: '#85909a',
    line: '#dbe3e9',
    accent: '#3c6fd8'
  },
  {
    id: 'forest',
    name: '森林',
    group: '自然',
    mode: 'light',
    bg: '#e8eee2',
    image:
      'radial-gradient(75% 55% at 12% 0%, #f5f9ec 0%, #e5eddd 62%), radial-gradient(65% 50% at 100% 100%, #d8e6d2 0%, transparent 72%)',
    paper: '#f7faf1',
    ink: '#22291f',
    soft: '#4d5747',
    muted: '#87907f',
    line: '#dce5d4',
    accent: '#3f7d4e'
  },
  {
    id: 'sunset',
    name: '暖阳',
    group: '时段',
    mode: 'light',
    bg: '#fbf0e1',
    image:
      'radial-gradient(85% 65% at 82% 0%, #ffe6c2 0%, #fbf0e1 58%), radial-gradient(70% 55% at 0% 100%, #f7ddc0 0%, transparent 72%)',
    paper: '#fff8ec',
    ink: '#3b2e22',
    soft: '#6a5744',
    muted: '#a08a71',
    line: '#eddfc9',
    accent: '#d0762f'
  },
  {
    id: 'ink',
    name: '水墨',
    group: '艺术',
    mode: 'light',
    bg: '#f2f2ef',
    image:
      'radial-gradient(46% 34% at 14% 8%, rgba(28,28,28,0.07), transparent 72%), radial-gradient(42% 32% at 86% 82%, rgba(28,28,28,0.06), transparent 72%), #f2f2ef',
    paper: '#fbfbf8',
    ink: '#232323',
    soft: '#4f4f4d',
    muted: '#8c8c87',
    line: '#e1e1db',
    accent: '#4a5a68'
  },
  {
    id: 'mistblue',
    name: '雾蓝',
    group: '纯色',
    mode: 'light',
    bg: '#e8eef7',
    image: 'radial-gradient(100% 58% at 50% 0%, #f6faff 0%, #e6edf7 62%)',
    paper: '#f8faff',
    ink: '#20293a',
    soft: '#4a5670',
    muted: '#8794ab',
    line: '#dbe3f0',
    accent: '#3c6fe0'
  },
  {
    id: 'bean',
    name: '豆沙绿',
    group: '纯色',
    mode: 'light',
    bg: '#e8ede4',
    image: 'radial-gradient(100% 58% at 50% 0%, #f7faf2 0%, #e6ece1 64%)',
    paper: '#f8faf4',
    ink: '#262b24',
    soft: '#52594c',
    muted: '#8b9282',
    line: '#dde2d4',
    accent: '#5c7a54'
  },
  {
    id: 'dusk',
    name: '暮色',
    group: '时段',
    mode: 'dark',
    bg: '#241f2e',
    image:
      'radial-gradient(78% 58% at 18% 0%, #3b3050 0%, #241f2e 62%), radial-gradient(70% 60% at 100% 100%, #352a42 0%, transparent 72%)',
    paper: '#2d2739',
    ink: '#dfd8ec',
    soft: '#b4aac5',
    muted: '#887e9b',
    line: '#3a3348',
    accent: '#b08cff'
  },
  {
    id: 'night',
    name: '夜空',
    group: '时段',
    mode: 'dark',
    bg: '#101219',
    image:
      'radial-gradient(65% 48% at 72% 0%, #1b2233 0%, #101219 62%), radial-gradient(50% 40% at 8% 100%, #171b26 0%, transparent 72%)',
    paper: '#171a23',
    ink: '#d4d9e6',
    soft: '#a0a7b8',
    muted: '#6e7587',
    line: '#232734',
    accent: '#7fa4ff'
  },
  {
    id: 'graphite',
    name: '深灰',
    group: '纯色',
    mode: 'dark',
    bg: '#191919',
    image: 'radial-gradient(80% 52% at 50% 0%, #212121 0%, #191919 62%)',
    paper: '#212121',
    ink: '#d7d7d4',
    soft: '#a4a4a0',
    muted: '#73736f',
    line: '#2c2c2c',
    accent: '#9aa7b8'
  }
]

export const THEME_GROUPS = ['纸感', '自然', '时段', '艺术', '纯色']

/* 背景图：整页铺满一张画，自带一套配色。
 *  - 和上面的渐变主题是并列关系，选它就是整页背景，不再套主题色
 *  - veil 是压在图上的它自己的纸色薄膜（0.07），只为把对比压平到正文看得清
 *  - card 是这张图下建议的纸面不透明度：纸太厚会把画挡没
 * 都是 WebP 静态资源（720 宽，单张 8–37KB，总共约 90KB），离线可用。
 */
export const TEXTURES = [
  {
    id: 'plum',
    name: '折枝梅',
    file: 'plum.webp',
    mode: 'light',
    bg: '#efe9dc',
    paper: '#f8f4ea',
    ink: '#23201a',
    soft: '#514b41',
    muted: '#8a8477',
    line: '#e3dccd',
    accent: '#2f6bff',
    veil: 0.07,
    card: 0.5
  },
  {
    id: 'bamboo',
    name: '竹影',
    file: 'bamboo.webp',
    mode: 'light',
    bg: '#e7ece7',
    paper: '#f6f9f5',
    ink: '#1f251f',
    soft: '#4b554b',
    muted: '#858f84',
    line: '#dbe4d9',
    accent: '#3f7d4e',
    veil: 0.07,
    card: 0.52
  },
  {
    id: 'cloud',
    name: '云纹',
    file: 'cloud.webp',
    mode: 'light',
    bg: '#f1e9d6',
    paper: '#f8f2e2',
    ink: '#2a251d',
    soft: '#574f42',
    muted: '#8f8672',
    line: '#e5dbc2',
    accent: '#9a6530',
    veil: 0.07,
    card: 0.56
  },
  {
    id: 'swordsman',
    name: '剑客',
    file: 'swordsman.webp',
    mode: 'light',
    bg: '#e9edf1',
    paper: '#f6f8fa',
    ink: '#1e242b',
    soft: '#4a545f',
    muted: '#848d99',
    line: '#dbe2e9',
    accent: '#3c6fd8',
    veil: 0.07,
    card: 0.54
  },
  {
    id: 'night',
    name: '墨夜',
    file: 'night.webp',
    mode: 'dark',
    bg: '#0e1218',
    paper: '#151a22',
    ink: '#d6dbe5',
    soft: '#a3aaba',
    muted: '#6f7686',
    line: '#232936',
    accent: '#7fa4ff',
    veil: 0.07,
    card: 0.5
  }
]

export function getTexture(id) {
  return TEXTURES.find((t) => t.id === id) || null
}

/* 图片地址必须拼成绝对地址：这个变量最终是被 /assets/index-*.css 里的规则消费的，
   写相对路径会按「CSS 文件所在目录」解析——线上就变成 /changdu-reader/assets/backgrounds/xxx.webp，
   多一层 assets，404，界面上只剩底色。按当前文档地址拼一次，根路径、子路径、带 ?v= 都成立。 */
export function textureUrl(file) {
  let href = `backgrounds/${file}`
  try {
    if (typeof document !== 'undefined' && document.baseURI) {
      href = new URL(href, document.baseURI).href
    }
  } catch (e) {
    /* 极端情况退回相对路径 */
  }
  return `url("${href}")`
}

export function getTheme(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0]
}

function hexToRgb(hex) {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/* 把当前背景与配色写进 CSS 变量；标题栏/进度条/卡片都读这些变量 */
export function applyTheme(settings) {
  const root = document.documentElement
  /* 背景图与渐变主题二选一：选了图，字色与纸色都用这张图自带的那套 */
  const tex = settings.pure ? null : getTexture(settings.texture)
  const t = tex || getTheme(settings.theme)
  const dark = t.mode === 'dark'

  root.style.setProperty('--bg', t.bg)
  if (tex) {
    /* 图就是背景：叠极淡一层它自己的纸色，再整页 cover */
    root.style.setProperty(
      '--bg-image',
      `linear-gradient(${rgba(tex.paper, tex.veil)}, ${rgba(tex.paper, tex.veil)}), ${textureUrl(tex.file)} center / cover no-repeat`
    )
  } else {
    root.style.setProperty('--bg-image', settings.pure ? t.bg : t.image || t.bg)
  }

  /* 卡片只是一层半透明纸，不承担任何图片 */
  root.style.setProperty('--card-image', 'none')
  root.style.setProperty('--bg-elev', t.paper)
  root.style.setProperty('--fg', t.ink)
  root.style.setProperty('--fg-soft', t.soft)
  root.style.setProperty('--muted', t.muted)
  root.style.setProperty('--line', t.line)
  root.style.setProperty('--line-soft', rgba(t.line, 0.6))
  root.style.setProperty('--accent', t.accent)
  root.style.setProperty('--accent-soft', rgba(t.accent, dark ? 0.16 : 0.1))
  root.style.setProperty('--accent-line', rgba(t.accent, dark ? 0.36 : 0.28))
  root.style.setProperty('--danger', dark ? '#ef6b60' : '#cf4a3f')
  root.style.setProperty('--danger-soft', dark ? 'rgba(239,107,96,0.14)' : 'rgba(207,74,63,0.1)')
  root.style.setProperty('--paper-bg', rgba(t.paper, Number(settings.cardAlpha ?? 0.9)))
  /* 背景图模式下不做毛玻璃：磨砂会把画糊成一片色块，图就白铺了；
     而且滤镜会给正文纸另开一层合成层，iOS 上有时候就卡成「字不跟着滚」 */
  root.style.setProperty(
    '--paper-filter',
    tex ? 'none' : `blur(${dark ? 10 : 8}px) saturate(1.05)`
  )
  root.style.setProperty('--shadow', dark ? '0 12px 40px rgba(0, 0, 0, 0.5)' : '0 12px 40px rgba(36, 32, 24, 0.12)')
  root.dataset.mode = t.mode

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', t.bg)
}
