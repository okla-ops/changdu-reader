/* 阅读位置与全文检索的纯函数工具：
 * 位置统一用「章号 index + 章内字符偏移 charOffset」表示。
 * charOffset 的坐标系 = 本章正文段落（去掉空行与首行重复标题、首尾空白后）用 \n 连接起来的字符串。
 * 这样换字号、行距、翻页方式，坐标含义都不变；书签、目录、搜索、进度共用这一套。 */

export function chapterTextMap(text, chapter) {
  const slice = text.slice(chapter.start, chapter.end)
  const lines = slice.split('\n')
  const paragraphs = []
  let rawPos = 0
  let mapPos = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const t = line.trim()
    const lineStart = chapter.start + rawPos
    rawPos += line.length + 1
    if (!t) continue
    if (i === 0 && paragraphs.length === 0 && t === chapter.title) continue

    const leading = line.length - line.trimStart().length
    const start = mapPos
    paragraphs.push({
      text: t,
      start,
      end: start + t.length,
      rawStart: lineStart + leading,
      rawEnd: lineStart + leading + t.length
    })
    mapPos = start + t.length + 1
  }

  const length = paragraphs.length ? mapPos - 1 : 0
  return {
    paragraphs,
    length,
    text: paragraphs.map((p) => p.text).join('\n')
  }
}

/* 直接从段落数组构造坐标（分页子组件手里已经有段落时用） */
export function mapFromParagraphs(paragraphs) {
  const out = []
  let pos = 0
  for (const raw of paragraphs) {
    const text = String(raw || '').trim()
    if (!text) continue
    out.push({ text, start: pos, end: pos + text.length })
    pos += text.length + 1
  }
  return {
    paragraphs: out,
    length: out.length ? pos - 1 : 0,
    text: out.map((p) => p.text).join('\n')
  }
}

export function clampOffset(map, offset) {
  const n = Number.isFinite(Number(offset)) ? Number(offset) : 0
  return Math.max(0, Math.min(map.length || 0, Math.floor(n)))
}

/* 把章内字符偏移落到具体第几段、段内第几个字 */
export function locateOffset(map, offset) {
  const paras = map.paragraphs
  if (!paras.length) return { paraIndex: 0, localOffset: 0, ratio: 0 }
  const o = clampOffset(map, offset)

  let lo = 0
  let hi = paras.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (paras[mid].end < o) lo = mid + 1
    else hi = mid
  }
  const p = paras[lo]
  const localOffset = Math.max(0, Math.min(p.text.length, o - p.start))
  return {
    paraIndex: lo,
    localOffset,
    ratio: map.length ? o / map.length : 0
  }
}

/* 原文 rawOffset → 坐标系 charOffset（搜索在原文里命中，再换算成阅读坐标） */
export function rawToMapOffset(map, rawOffset) {
  const paras = map.paragraphs
  if (!paras.length) return 0
  for (let i = 0; i < paras.length; i++) {
    const p = paras[i]
    if (rawOffset <= p.rawEnd) {
      const local = rawOffset < p.rawStart ? 0 : rawOffset - p.rawStart
      return Math.min(p.end, p.start + local)
    }
  }
  return map.length
}

export function excerptParts(map, charOffset, matchLength = 0, radius = 30) {
  const o = clampOffset(map, charOffset)
  const len = Math.max(0, matchLength)
  const s = Math.max(0, o - radius)
  const e = Math.min(map.length, o + len + radius)
  // 换行替换成空格（长度不变），保证切片下标不错位
  const flat = map.text.slice(s, e).replace(/\n/g, ' ')
  const h = Math.max(0, o - s)
  return {
    before: (s > 0 ? '…' : '') + flat.slice(0, h),
    hit: flat.slice(h, h + len),
    after: flat.slice(h + len) + (e < map.length ? '…' : '')
  }
}

export function bookmarkExcerpt(map, offset, radius = 34) {
  const { before, hit, after } = excerptParts(map, offset, 0, radius)
  return (before + hit + after).replace(/^…/, '').trim() || '章首位置'
}

/* 可分批执行的全文搜索器：UI 每批扫十几章，中间让出主线程，页面不会卡住 */
export function createSearcher(text, chapters, query, maxResults = 300) {
  const q = String(query || '').trim().toLowerCase()
  const hay = q ? text.toLowerCase() : ''
  const results = []
  let ci = 0
  let found = 0
  let hitCap = false
  let cancelled = false

  return {
    get done() {
      return cancelled || !q || ci >= chapters.length || hitCap
    },
    get count() {
      return found
    },
    cancel() {
      cancelled = true
    },
    next(batchChapters = 16) {
      if (!q || cancelled || hitCap) return { done: true, items: [], count: 0, truncated: hitCap }
      const endCi = Math.min(chapters.length, ci + Math.max(1, batchChapters))

      while (ci < endCi && !hitCap) {
        const ch = chapters[ci]
        const chEnd = ch.end
        let cursor = ch.start
        const matches = []
        for (;;) {
          const at = hay.indexOf(q, cursor)
          if (at < 0 || at >= chEnd) break
          matches.push(at)
          cursor = at + Math.max(1, q.length)
          // 多探到第 maxResults+1 条时停止：既不截断刚好等于上限的正常结果，也知道确实还有剩余
          if (matches.length > maxResults - results.length) break
        }

        if (matches.length) {
          const map = chapterTextMap(text, ch)
          for (const rawAt of matches) {
            if (results.length >= maxResults) {
              found += 1
              hitCap = true
              break
            }
            found += 1
            const co = rawToMapOffset(map, rawAt)
            const parts = excerptParts(map, co, q.length, 26)
            results.push({
              id: `${ci}:${rawAt}`,
              index: ci,
              chapterTitle: ch.title,
              charOffset: co,
              paraIndex: locateOffset(map, co).paraIndex,
              ...parts
            })
          }
        }
        ci += 1
      }

      return { done: this.done, items: results.slice(), count: found, truncated: hitCap }
    }
  }
}

export function searchBook(text, chapters, query, maxResults = 300) {
  const s = createSearcher(text, chapters, query, maxResults)
  let last = { items: [], done: true, count: 0, truncated: false }
  while (!s.done) last = s.next(200)
  return last
}
