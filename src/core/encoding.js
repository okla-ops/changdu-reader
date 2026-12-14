/**
 * 编码识别与解码
 *
 * 中文 txt 的现实：大量文件是 GBK / GB18030，按 UTF-8 硬读会满屏「锟斤拷」。
 * 策略：先看 BOM；没有 BOM 就按 UTF-8 试解一段样本，统计替换字符（\uFFFD）比例；
 * 比例过高再试 GB18030，取「坏字符占比」更低的那个。
 */

export const ENCODINGS = [
  { id: 'auto', label: '自动识别' },
  { id: 'utf-8', label: 'UTF-8' },
  { id: 'gb18030', label: 'GBK / GB18030' },
  { id: 'utf-16le', label: 'UTF-16 LE' },
  { id: 'big5', label: 'Big5（繁体）' }
]

const SAMPLE_BYTES = 80000

function decodeWith(buffer, encoding) {
  try {
    return new TextDecoder(encoding, { fatal: false }).decode(buffer)
  } catch (e) {
    return null
  }
}

function replacementRatio(text) {
  if (!text) return 1
  const sample = text.length > 20000 ? text.slice(0, 20000) : text
  let bad = 0
  for (let i = 0; i < sample.length; i++) {
    if (sample.charCodeAt(i) === 0xfffd) bad++
  }
  return bad / sample.length
}

export function detectEncoding(buffer) {
  const bytes = new Uint8Array(buffer)
  if (bytes.length === 0) return 'utf-8'

  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8'
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le'
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be'

  const sample = buffer.slice(0, Math.min(buffer.byteLength, SAMPLE_BYTES))

  const asUtf8 = decodeWith(sample, 'utf-8') || ''
  if (replacementRatio(asUtf8) < 0.001) return 'utf-8'

  const asGbk = decodeWith(sample, 'gb18030') || ''
  if (replacementRatio(asGbk) < replacementRatio(asUtf8)) return 'gb18030'

  return 'utf-8'
}

/** 解码全文并统一换行、去掉 BOM */
export function decode(buffer, encoding) {
  let enc = encoding
  if (!enc || enc === 'auto') enc = detectEncoding(buffer)
  const text = decodeWith(buffer, enc)
  if (text == null) throw new Error(`当前浏览器不支持 ${enc} 编码`)
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
}

/** 用指定编码试解一小段，给设置面板做「效果预览」 */
export function preview(buffer, encoding, limit = 300) {
  const sample = buffer.slice(0, Math.min(buffer.byteLength, SAMPLE_BYTES))
  const text = decodeWith(sample, encoding)
  if (text == null) return ''
  return text.replace(/^\uFEFF/, '').replace(/\s+/g, ' ').slice(0, limit)
}
