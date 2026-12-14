/* 封面配色：按书名哈希取一套稳定的色板，让书架和"继续阅读"卡看起来是一套设计 */
const PALETTES = [
  { from: '#9db2cc', to: '#5b7794', ink: '#ffffff' }, // 雾蓝
  { from: '#b8c7a9', to: '#6e8557', ink: '#ffffff' }, // 苔绿
  { from: '#e0b48c', to: '#b0764c', ink: '#ffffff' }, // 陶土
  { from: '#c4aecd', to: '#7c6492', ink: '#ffffff' }, // 暮紫
  { from: '#d7b3ad', to: '#9c6b63', ink: '#ffffff' }, // 豆沙
  { from: '#a9bcc0', to: '#5f7a80', ink: '#ffffff' }, // 青灰
  { from: '#d9c79b', to: '#a08a52', ink: '#ffffff' }, // 旧金
  { from: '#9fa9b8', to: '#4f5866', ink: '#ffffff' } // 砚灰
]

export function hashOf(str) {
  const t = String(str || '书')
  let h = 0
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.codePointAt(i)) % 100003
  return h
}

export function paletteOf(title) {
  return PALETTES[hashOf(title) % PALETTES.length]
}

export function coverStyle(title) {
  const p = paletteOf(title)
  return {
    background: `linear-gradient(148deg, ${p.from} 0%, ${p.to} 100%)`,
    color: p.ink
  }
}

/* 书脊上的那道高光，用在封面上让平涂有一点厚度 */
export function coverSpine(title) {
  return { background: `linear-gradient(90deg, rgba(0,0,0,0.18), rgba(255,255,255,0.12) 12%, rgba(255,255,255,0) 34%)` }
}

export function firstChar(title) {
  const s = String(title || '书').trim()
  return s ? Array.from(s)[0] : '书'
}
