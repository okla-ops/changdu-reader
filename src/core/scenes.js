/* 界面场景背景（书架 / 导入 / 欢迎页各自一张）
 *
 * 和「阅读纸面」(themes.js 的 TEXTURES) 是两回事：
 *  - TEXTURES 是用户自己选的、阅读时压在文字下面的那张纸
 *  - SCENES 是壳层三屏的氛围图，每次冷启动从池子里重新抽一次
 *
 * 每张图自带一套配色（明暗 + 字色 + 主色）和一层 veil：
 * veil 是压在图上的纸色薄膜，把对比压平，字才压得住。
 */

export const SCENES = [
  /* 浅色：可以放列表、卡片，字用深墨 */
  {
    id: 'cloudsea',
    name: '云海',
    file: 'cloudsea.webp',
    mode: 'light',
    paper: '#f4f6f6',
    ink: '#1f2429',
    soft: '#4b545a',
    muted: '#838c92',
    line: '#e0e4e6',
    accent: '#4a6b8a',
    veil: 0.3
  },
  {
    id: 'riverbirds',
    name: '江雁',
    file: 'riverbirds.webp',
    mode: 'light',
    paper: '#f5f9f7',
    ink: '#21302b',
    soft: '#4b5a54',
    muted: '#859089',
    line: '#dfe7e2',
    accent: '#4d7d68',
    veil: 0.22
  },
  {
    id: 'autumnbank',
    name: '秋岸',
    file: 'autumnbank.webp',
    mode: 'light',
    paper: '#f7f0e5',
    ink: '#2b231a',
    soft: '#5c4d3c',
    muted: '#94836d',
    line: '#e7dcc9',
    accent: '#a4632f',
    veil: 0.28
  },
  {
    id: 'pavilion',
    name: '云亭',
    file: 'pavilion.webp',
    mode: 'light',
    paper: '#f4f5f5',
    ink: '#222729',
    soft: '#4d565a',
    muted: '#868e92',
    line: '#e0e3e4',
    accent: '#4a5f6d',
    veil: 0.3
  },
  {
    id: 'greenfalls',
    name: '青瀑',
    file: 'greenfalls.webp',
    mode: 'light',
    paper: '#f0f6f1',
    ink: '#1e2a24',
    soft: '#46574e',
    muted: '#7f8f86',
    line: '#dbe7de',
    accent: '#46776a',
    veil: 0.3
  },
  {
    id: 'plumridge',
    name: '梅崖',
    file: 'plumridge.webp',
    mode: 'light',
    paper: '#f7f6f2',
    ink: '#232323',
    soft: '#514f4b',
    muted: '#8b8882',
    line: '#e3e1db',
    accent: '#6b5c56',
    veil: 0.28
  },
  {
    id: 'pinesummit',
    name: '松巅',
    file: 'pinesummit.webp',
    mode: 'light',
    paper: '#f8f5ec',
    ink: '#26221a',
    soft: '#544c3f',
    muted: '#8e8574',
    line: '#e6decc',
    accent: '#6d5a45',
    veil: 0.26
  },

  /* 深色：只用来开场（欢迎页），字反白 */
  {
    id: 'moonridge',
    name: '月岭',
    file: 'moonridge.webp',
    mode: 'dark',
    paper: '#0f1620',
    ink: '#dfe6ef',
    soft: '#a7b3c2',
    muted: '#6f7d8d',
    line: '#232d38',
    accent: '#8fb3e0',
    veil: 0.4
  },
  {
    id: 'bambooforest',
    name: '雾竹',
    file: 'bambooforest.webp',
    mode: 'dark',
    paper: '#0d1712',
    ink: '#dce9de',
    soft: '#a4b8a8',
    muted: '#6d7f72',
    line: '#1e2b23',
    accent: '#7ba887',
    veil: 0.4
  },
  {
    id: 'nightlake',
    name: '夜湖',
    file: 'nightlake.webp',
    mode: 'dark',
    paper: '#0e1820',
    ink: '#dbe6ec',
    soft: '#a3b4bf',
    muted: '#6c7d89',
    line: '#1d2831',
    accent: '#7fa6c9',
    veil: 0.42
  },
  {
    id: 'bigmoon',
    name: '满月',
    file: 'bigmoon.webp',
    mode: 'dark',
    paper: '#0d1620',
    ink: '#f0e8d6',
    soft: '#c3b79f',
    muted: '#8a8172',
    line: '#1f2a33',
    accent: '#d9b467',
    veil: 0.38
  }
]

export function getScene(id) {
  return SCENES.find((s) => s.id === id) || null
}

/* 书架和导入要放列表、卡片，只用浅色图，字才压得住；
   欢迎页字大、色彩重，深色图反而更有开场感 */
const LIGHT = SCENES.filter((s) => s.mode === 'light').map((s) => s.id)
const ALL = SCENES.map((s) => s.id)

const SCENE_KEY = 'changdu:scenes'

function shuffle(list) {
  const arr = list.slice()
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const t = arr[i]
    arr[i] = arr[j]
    arr[j] = t
  }
  return arr
}

/* 一次冷启动抽一组：欢迎页一张、书架一张、导入一张，互不重复。
   存在 sessionStorage 里，这样中途刷新页面不会突然换图，
   真正杀掉 App 再打开才会换。 */
export function pickScenes() {
  try {
    const raw = sessionStorage.getItem(SCENE_KEY)
    if (raw) {
      const saved = JSON.parse(raw)
      if (saved && saved.splash && saved.shelf && saved.import && getScene(saved.splash)) {
        return { splash: saved.splash, shelf: saved.shelf, import: saved.import }
      }
    }
  } catch (e) {
    /* 隐私模式下 sessionStorage 可能不可用，继续往下抽 */
  }

  const lights = shuffle(LIGHT)
  const picked = {
    splash: shuffle(ALL)[0],
    shelf: lights[0],
    import: lights[1] || lights[0]
  }
  try {
    sessionStorage.setItem(SCENE_KEY, JSON.stringify(picked))
  } catch (e) {
    /* 存不进去就每次重抽，不影响使用 */
  }
  return picked
}

function rgba(hex, alpha) {
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(full, 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

/* 场景图铺满整屏：先一层它的纸色薄膜（压对比），再整页 cover */
export function sceneLayer(scene, veil) {
  if (!scene) return 'none'
  const a = typeof veil === 'number' ? veil : scene.veil
  return `linear-gradient(${rgba(scene.paper, a)}, ${rgba(scene.paper, a)}), url("backgrounds/${scene.file}") center / cover no-repeat`
}

/* 场景自带的配色，挂到该屏的根节点上，子元素读 --fg / --accent 就跟着变 */
export function sceneVars(scene, cardAlpha = 0.62) {
  if (!scene) return {}
  const dark = scene.mode === 'dark'
  return {
    '--fg': scene.ink,
    '--fg-soft': scene.soft,
    '--muted': scene.muted,
    '--line': scene.line,
    '--line-soft': rgba(scene.line, 0.6),
    '--accent': scene.accent,
    '--accent-soft': rgba(scene.accent, dark ? 0.18 : 0.1),
    '--accent-line': rgba(scene.accent, dark ? 0.4 : 0.26),
    '--paper-bg': rgba(scene.paper, cardAlpha),
    '--bg-elev': rgba(scene.paper, 0.94),
    '--shadow': dark ? '0 12px 40px rgba(0, 0, 0, 0.45)' : '0 12px 40px rgba(36, 32, 24, 0.12)',
    '--nav-bg': rgba(scene.paper, 0.86)
  }
}
