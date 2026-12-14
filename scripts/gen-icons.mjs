/**
 * 生成 PWA 图标（纯 Node，无第三方依赖）
 * 用法：node scripts/gen-icons.mjs
 *
 * 画法：深色圆角底 + 一张白色「纸」+ 几行灰色文字线，对应「长读」的意象。
 * 内容刻意收在内切 80% 的安全区内，同一张图也能当 maskable 用。
 */
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = resolve(__dirname, '../public/icons')

/* ---------- 最小 PNG 编码器 ---------- */
const CRC_TABLE = (() => {
  const t = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()

function crc32(buf) {
  let c = -1
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}

function encodePng(size, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

/* ---------- 绘图 ---------- */
function inRoundRect(px, py, x, y, w, h, r) {
  const qx = Math.abs(px - (x + w / 2)) - (w / 2 - r)
  const qy = Math.abs(py - (y + h / 2)) - (h / 2 - r)
  const ax = Math.max(qx, 0)
  const ay = Math.max(qy, 0)
  return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r <= 0
}

function makeCanvas(size) {
  const buf = Buffer.alloc(size * size * 4)
  return {
    size,
    buf,
    blend(x, y, color, alpha) {
      if (alpha <= 0 || x < 0 || y < 0 || x >= size || y >= size) return
      const i = (y * size + x) * 4
      const a = Math.min(1, alpha)
      buf[i] = Math.round(color[0] * a + buf[i] * (1 - a))
      buf[i + 1] = Math.round(color[1] * a + buf[i + 1] * (1 - a))
      buf[i + 2] = Math.round(color[2] * a + buf[i + 2] * (1 - a))
      buf[i + 3] = Math.round(255 * a + buf[i + 3] * (1 - a))
    }
  }
}

/** 用 3x3 超采样填充一个圆角矩形，得到抗锯齿边缘 */
function fillRoundRect(canvas, x, y, w, h, r, color) {
  const { size } = canvas
  const OFFS = [1 / 6, 0.5, 5 / 6]
  const x0 = Math.max(0, Math.floor(x - 1))
  const x1 = Math.min(size - 1, Math.ceil(x + w + 1))
  const y0 = Math.max(0, Math.floor(y - 1))
  const y1 = Math.min(size - 1, Math.ceil(y + h + 1))
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      let hit = 0
      for (const oy of OFFS) {
        for (const ox of OFFS) {
          if (inRoundRect(px + ox, py + oy, x, y, w, h, r)) hit++
        }
      }
      if (hit) canvas.blend(px, py, color, hit / 9)
    }
  }
}

function draw(size) {
  const s = size
  const canvas = makeCanvas(s)

  // 1. 圆角深色底（铺满整画布）
  fillRoundRect(canvas, 0, 0, s, s, s * 0.225, [26, 26, 32])

  // 2. 白色书页：收在内切安全区内，maskable 裁切也不会切到主体
  const pw = s * 0.4
  const ph = s * 0.56
  const px = (s - pw) / 2
  const py = (s - ph) / 2
  fillRoundRect(canvas, px, py, pw, ph, s * 0.035, [247, 246, 243])

  // 3. 文字线
  const lineColor = [150, 148, 143]
  const widths = [0.3, 0.24, 0.28, 0.19, 0.25]
  const lineH = s * 0.026
  const gap = s * 0.062
  const startY = py + s * 0.105
  const startX = px + s * 0.055
  for (let i = 0; i < widths.length; i++) {
    fillRoundRect(
      canvas,
      startX,
      startY + i * gap,
      s * widths[i],
      lineH,
      lineH / 2,
      lineColor
    )
  }

  // 4. 书签丝带：右下角一小条强调色，给图标一个记忆点
  fillRoundRect(
    canvas,
    px + pw - s * 0.085,
    py - s * 0.005,
    s * 0.035,
    s * 0.16,
    s * 0.012,
    [47, 95, 224]
  )

  return canvas.buf
}

mkdirSync(OUT_DIR, { recursive: true })
for (const size of [192, 512]) {
  const buf = draw(size)
  const png = encodePng(size, buf)
  const out = resolve(OUT_DIR, `icon-${size}.png`)
  writeFileSync(out, png)
  console.log(`已生成 ${out} (${(png.length / 1024).toFixed(1)} KB)`)
}
