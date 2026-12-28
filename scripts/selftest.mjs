/**
 * 核心逻辑自测：不依赖浏览器，直接用 Node 跑编码识别与章节切分。
 * 用法：npm test
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { detectEncoding, decode } from '../src/core/encoding.js'
import { buildChapters, chapterParagraphs } from '../src/core/chapter.js'
import {
  chapterTextMap,
  locateOffset,
  rawToMapOffset,
  bookmarkExcerpt,
  searchBook
} from '../src/core/readerText.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
let failed = 0

function check(name, cond, detail) {
  if (cond) {
    console.log(`  ✓ ${name}`)
  } else {
    failed++
    console.log(`  ✗ ${name}${detail ? ' → ' + detail : ''}`)
  }
}

function toArrayBuffer(file) {
  const buf = readFileSync(file)
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
}

console.log('\n== 编码识别与解码 ==')
for (const [file, expectEnc] of [
  ['samples/示例-UTF8.txt', 'utf-8'],
  ['samples/示例-GBK.txt', 'gb18030']
]) {
  const full = resolve(root, file)
  if (!existsSync(full)) {
    console.log(`  - 跳过 ${file}（文件不存在）`)
    continue
  }
  const ab = toArrayBuffer(full)
  const enc = detectEncoding(ab)
  const text = decode(ab, enc)
  console.log(`  ${file}`)
  check('识别为 ' + expectEnc, enc === expectEnc, '实际 ' + enc)
  check('无替换字符', !text.includes('\uFFFD'))
  check('包含「起风」', text.includes('起风'))
  check('包含「归途」', text.includes('归途'))
}

console.log('\n== 章节切分 ==')
const ab = toArrayBuffer(resolve(root, 'samples/示例-UTF8.txt'))
const text = decode(ab, 'utf-8')
const toc = buildChapters(text)
console.log('  目录：' + toc.map((c) => c.title).join(' | '))
check('切出 3 章', toc.length === 3, '实际 ' + toc.length)
check('首章标题正确', toc[0].title === '第一章 起风', toc[0] && toc[0].title)

const ps = chapterParagraphs(text, toc[0])
check('首段不是标题行', ps[0] !== toc[0].title, ps[0])
check('首段含正文', ps[0].includes('测试的正文'))
check('段落无首尾空白', ps.every((p) => p === p.trim()))

console.log('\n== 无章节标记时的回退 ==')
const plain = '这是一个没有任何章节标题的纯文本。'.repeat(800)
const t2 = buildChapters(plain)
check('仍能切出目录', t2.length > 1, '实际 ' + t2.length)
check('片段标题可读', /^第 \d+ 段$/.test(t2[0].title), t2[0] && t2[0].title)

console.log('\n== 阅读坐标、书签摘要与全文检索 ==')
const sampleText = [
  '第一章 起点',
  '',
  '　　第一段有 Alpha 与青鸾诀，开头在这里。',
  '   第二段继续讲青鸾诀，并且夹着数字12345。',
  '',
  '第二章 渡口',
  '中段一句话，不含目标词。',
  '第三章 终点',
  '终点只有一小段，含 dragon 小写测试。'
].join('\n')
const sampleToc = buildChapters(sampleText)
check('样例切出 3 章', sampleToc.length === 3, '实际 ' + sampleToc.length)
const map0 = chapterTextMap(sampleText, sampleToc[0])
const map1 = chapterTextMap(sampleText, sampleToc[2])
check('坐标段落与阅读段落完全一致', JSON.stringify(map0.paragraphs.map((p) => p.text)) === JSON.stringify(chapterParagraphs(sampleText, sampleToc[0])))
check('坐标拼接长度正确', map0.text.length === map0.length && map0.length === map0.paragraphs[map0.paragraphs.length - 1].end)

const qKey = '青鸾诀'
const firstRaw = sampleText.indexOf(qKey)
const firstMapOffset = rawToMapOffset(map0, firstRaw)
const loc = locateOffset(map0, firstMapOffset)
check('原文偏移换算后能在段内定位同一关键词', loc.paraIndex === 0 && map0.paragraphs[loc.paraIndex].text.slice(loc.localOffset, loc.localOffset + 3) === qKey)
check('越界偏移会被夹紧', locateOffset(map0, -50).paraIndex === 0 && locateOffset(map0, 999999).ratio === 1)
check('书签摘要非空且围绕位置', bookmarkExcerpt(map0, firstMapOffset).includes('青鸾诀'))

const sr = searchBook(sampleText, sampleToc, '青鸾诀', 300)
check('中文关键词跨章精确搜到 2 处', sr.count === 2 && sr.items.length === 2, '实际 ' + sr.count)
check('搜索结果落在正确章号', sr.items.every((it) => it.index === 0) && sr.items[0].paraIndex === 0 && sr.items[1].paraIndex === 1)
check('搜索结果摘要可直接显示命中片段', sr.items.every((it) => it.hit === '青鸾诀' && (it.before + it.hit + it.after).includes('青鸾诀')))

const asciiSr = searchBook(sampleText, sampleToc, 'DRAGON', 300)
check('英文关键词大小写不敏感且章号正确', asciiSr.count === 1 && asciiSr.items[0].index === 2)
const capSr = searchBook(sampleText, sampleToc, '青鸾诀', 1)
check('结果达到上限时正确标记 truncated', capSr.items.length === 1 && capSr.truncated === true)
const exactCap = searchBook(sampleText, sampleToc, '青鸾诀', 2)
check('结果刚好等于上限时不误报 truncated', exactCap.items.length === 2 && exactCap.truncated === false)
check('空关键词不触发搜索', searchBook(sampleText, sampleToc, '   ').count === 0)
check('第二章独立坐标 map1 首段偏移为 0', map1.paragraphs[0].start === 0)

console.log('\n' + (failed ? `✗ 有 ${failed} 项未通过` : '✓ 全部通过') + '\n')
process.exit(failed ? 1 : 0)
