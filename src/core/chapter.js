/**
 * 章节切分
 *
 * 目标：把一整本书切成可跳转的目录，并且单章长度可控（避免一屏渲染几万字）。
 *
 * 做法：
 *  1. 扫描行首，匹配「第 X 章 / 回 / 节 / 卷 / 篇 / 集」以及「序 / 楔子 / 后记 / 番外」等
 *  2. 命中够多（>=3）就按标记切；切点记录字符偏移，渲染时再按偏移取
 *  3. 一章超过 MAX_CHAPTER_CHARS 就按段落二次切分，标题后缀「（续 N）」
 *  4. 命中太少（没有章节标记的纯文本）就按定长分段，保证永远有目录
 */

const CHAPTER_RE =
  /^[ \t\u3000]*(第[〇零一二三四五六七八九十百千万两0-9０-９]{1,12}[章回节節卷篇集部])([^。！？，；：、]{0,28})$/
const SPECIAL_RE =
  /^[ \t\u3000]*(序章|序言|自序|序|楔子|引子|引言|前言|后记|後記|尾声|尾聲|终章|終章|附录|附錄|番外)([^。！？，；：、]{0,28})$/

const MAX_CHAPTER_CHARS = 12000
const FALLBACK_CHUNK = 6000
const MAX_TITLE_CHARS = 34

function isHeading(line) {
  const t = line.trim()
  if (!t) return false
  if (t.length > MAX_TITLE_CHARS) return false
  if (/[。！？；]$/.test(t)) return false
  return CHAPTER_RE.test(t) || SPECIAL_RE.test(t)
}

export function buildChapters(text) {
  if (!text) return []

  // 记录每一行的起始字符偏移
  const marks = []
  let offset = 0
  const rawLines = text.split('\n')
  for (const line of rawLines) {
    if (isHeading(line)) {
      marks.push({ title: line.trim(), start: offset })
    }
    offset += line.length + 1
  }

  // 密度保护：平均每 100 字一个「章节」显然是把正文误判了
  const tooDense = marks.length > 3 && text.length / marks.length < 100
  if (marks.length >= 3 && !tooDense) {
    if (marks[0].start > 200) {
      marks.unshift({ title: '开篇', start: 0 })
    }
    const out = []
    for (let i = 0; i < marks.length; i++) {
      const start = marks[i].start
      const end = i + 1 < marks.length ? marks[i + 1].start : text.length
      pushSplit(out, marks[i].title, text, start, end)
    }
    return out
  }

  // 回退：定长分段
  const out = []
  let i = 0
  let n = 1
  while (i < text.length) {
    let end = Math.min(i + FALLBACK_CHUNK, text.length)
    if (end < text.length) {
      const nl = text.lastIndexOf('\n', end)
      if (nl > i + FALLBACK_CHUNK * 0.6) end = nl
    }
    out.push({ index: out.length, title: `第 ${n} 段`, start: i, end })
    i = end
    n++
  }
  return out
}

function pushSplit(out, title, text, start, end) {
  let i = start
  let part = 1
  while (i < end) {
    let segEnd = Math.min(i + MAX_CHAPTER_CHARS, end)
    if (segEnd < end) {
      const nl = text.lastIndexOf('\n', segEnd)
      if (nl > i + MAX_CHAPTER_CHARS * 0.5) segEnd = nl
    }
    out.push({
      index: out.length,
      title: part === 1 ? title : `${title}（续${part}）`,
      start: i,
      end: segEnd
    })
    i = segEnd
    part++
  }
}

/** 取某一章的段落数组：去掉首行重复的标题，去掉空行，保留段落结构 */
export function chapterParagraphs(text, chapter) {
  const slice = text.slice(chapter.start, chapter.end)
  const lines = slice.split('\n')
  const out = []
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim()
    if (!t) continue
    if (i === 0 && out.length === 0 && t === chapter.title) continue
    out.push(t)
  }
  return out
}
