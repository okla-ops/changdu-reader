/* 拉取图纹素材到 public/backgrounds/ 并压成手机尺寸的 WebP
 *
 * 为什么不在仓库里直接放 webp：这条推送链路只能送文本，二进制进不来。
 * 所以图放在源站，dev/build 前拉一次，已经压好的就跳过：
 *  - 本机跑过一次之后完全离线可用
 *  - CI 每次构建会拉一遍（GitHub Actions 可以出网），产物里就带上图
 *  - 拉取或压缩失败不阻断构建，只告警：没有图时界面退回纯色/渐变纸面
 *
 * 压缩参数按「能看清纹路、又不能让首屏变重」定：720 宽、单张 8–37KB。
 */
import fs from 'node:fs'
import path from 'node:path'
import url from 'node:url'

const here = path.dirname(url.fileURLToPath(import.meta.url))
const outDir = path.resolve(here, '..', 'public', 'backgrounds')

const BACKGROUNDS = [
  { id: 'plum', url: 'https://aka.doubaocdn.com/s/UkuA490V94', width: 720, quality: 68, budget: 26 },
  { id: 'bamboo', url: 'https://aka.doubaocdn.com/s/jp5pW7VodP', width: 720, quality: 68, budget: 30 },
  { id: 'swordsman', url: 'https://aka.doubaocdn.com/s/DWILl1uydv', width: 720, quality: 68, budget: 26 },
  { id: 'night', url: 'https://aka.doubaocdn.com/s/ifXCiMCnen', width: 720, quality: 66, budget: 26 },
  { id: 'cloud', url: 'https://aka.doubaocdn.com/s/hI7g9hwkbn', width: 720, quality: 60, budget: 42, gray: true },

  /* 界面场景图：书架 / 导入 / 欢迎页，每次冷启动从这套里轮换
     同一张图会被铺满整屏，所以压到 720 宽、单张 30–42KB */
  { id: 'cloudsea', url: 'https://aka.doubaocdn.com/s/KMQzOCZn2w', width: 720, quality: 70, budget: 42 },
  { id: 'moonridge', url: 'https://aka.doubaocdn.com/s/khe6L6vlUI', width: 720, quality: 66, budget: 34 },
  { id: 'riverbirds', url: 'https://aka.doubaocdn.com/s/rvAc6f3P4I', width: 720, quality: 70, budget: 34 },
  { id: 'bambooforest', url: 'https://aka.doubaocdn.com/s/uIWjNkeFHF', width: 720, quality: 64, budget: 40 },
  { id: 'autumnbank', url: 'https://aka.doubaocdn.com/s/KRpSVDUSw3', width: 720, quality: 70, budget: 40 },
  { id: 'pavilion', url: 'https://aka.doubaocdn.com/s/j6cHEGUOt5', width: 720, quality: 66, budget: 38 },
  { id: 'greenfalls', url: 'https://aka.doubaocdn.com/s/PhN8L4XIpa', width: 720, quality: 66, budget: 40 },
  { id: 'plumridge', url: 'https://aka.doubaocdn.com/s/FXSjZhtOTO', width: 720, quality: 70, budget: 40 },
  { id: 'nightlake', url: 'https://aka.doubaocdn.com/s/yP7QTYlIBk', width: 720, quality: 66, budget: 34 },
  { id: 'pinesummit', url: 'https://aka.doubaocdn.com/s/E4tUUmX1UE', width: 720, quality: 70, budget: 34 },
  { id: 'bigmoon', url: 'https://aka.doubaocdn.com/s/Vd018QbDz8', width: 720, quality: 66, budget: 36 }
]

const force = process.argv.includes('--force')

let sharp = null
try {
  sharp = (await import('sharp')).default
} catch (e) {
  console.warn('[backgrounds] 没有 sharp，将直接保存原图（体积偏大）')
}

fs.mkdirSync(outDir, { recursive: true })

let ok = 0
let skipped = 0
let failed = 0

for (const bg of BACKGROUNDS) {
  const target = path.join(outDir, bg.id + '.webp')
  if (!force && fs.existsSync(target) && fs.statSync(target).size > 2048) {
    skipped += 1
    continue
  }
  try {
    /* 源站是 302 跳到实际图床，而且 CI 网络上偶尔会超时/半截，
       单次失败一个就是这一张图从此缺席（界面只剩纯色），所以这里重试三轮 */
    let raw = null
    let reason = ''
    for (let t = 1; t <= 3; t++) {
      try {
        const res = await fetch(bg.url, { redirect: 'follow', signal: AbortSignal.timeout(25000) })
        if (!res.ok) throw new Error('HTTP ' + res.status)
        const buf = Buffer.from(await res.arrayBuffer())
        if (buf.length < 2048) throw new Error('返回内容过小 ' + buf.length)
        const ct = String(res.headers.get('content-type') || '')
        if (ct && !/image|octet-stream/.test(ct)) throw new Error('不是图片 ' + ct)
        raw = buf
        break
      } catch (e) {
        reason = e.message || String(e)
        if (t < 3) await new Promise((r) => setTimeout(r, 1500 * t))
      }
    }
    if (!raw) throw new Error(reason)

    let out = raw
    if (sharp) {
      let pipe = sharp(raw).resize({ width: bg.width, withoutEnlargement: true })
      if (bg.gray) pipe = pipe.modulate({ saturation: 0.18, brightness: 1.04 })
      let q = bg.quality
      // 逐档降质量直到进入预算，保证单张不至于过重
      for (;;) {
        out = await pipe.webp({ quality: q, effort: 6 }).toBuffer()
        if (out.length <= bg.budget * 1024 || q <= 42) break
        q -= 5
      }
    }
    fs.writeFileSync(target, out)
    ok += 1
    console.log(`[backgrounds] ${bg.id} ${(out.length / 1024).toFixed(1)}KB`)
  } catch (e) {
    failed += 1
    console.warn(`[backgrounds] ${bg.id} 失败：${e.message || e}（界面退回纯色纸面）`)
  }
}

console.log(`[backgrounds] 新增 ${ok}，已存在 ${skipped}，失败 ${failed}`)
