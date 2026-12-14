/**
 * 核心逻辑自测：不依赖浏览器，直接用 Node 跑编码识别与章节切分。
 * 用法：npm test
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { detectEncoding, decode } from '../src/core/encoding.js'
import { buildChapters, chapterParagraphs } from '../src/core/chapter.js'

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
const sample = resolve(root, 'samples/示例-UTF8.txt')
if (existsSync(sample)) {
  const ab = toArrayBuffer(sample)
  const text = decode(ab, 'utf-8')
  const toc = buildChapters(text)
  console.log('  目录：' + toc.map((c) => c.title).join(' | '))
  check('切出 3 章', toc.length === 3, '实际 ' + toc.length)
  check('首章标题正确', toc[0].title === '第一章 起风', toc[0] && toc[0].title)

  const ps = chapterParagraphs(text, toc[0])
  check('首段不是标题行', ps[0] !== toc[0].title, ps[0])
  check('首段含正文', ps[0].includes('测试的正文'))
  check('段落无首尾空白', ps.every((p) => p === p.trim()))
} else {
  console.log('  - 跳过（samples/ 下没有示例文件）')
}

console.log('\n== 无章节标记时的回退 ==')
const plain = '这是一个没有任何章节标题的纯文本。'.repeat(800)
const t2 = buildChapters(plain)
check('仍能切出目录', t2.length > 1, '实际 ' + t2.length)
check('片段标题可读', /^第 \d+ 段$/.test(t2[0].title), t2[0] && t2[0].title)

console.log('\n' + (failed ? `✗ 有 ${failed} 项未通过` : '✓ 全部通过') + '\n')
process.exit(failed ? 1 : 0)
