/**
 * 番茄式阅读器端到端回归测试（Node 22+ 原生 WebSocket 驱动无头 Chromium/Edge，不引第三方库）
 *
 * 用法：
 *   先启动 dev server（npm run dev），再执行 npm run test:e2e
 *   线上验收：APP_URL="https://okla-ops.github.io/changdu-reader/?v=11" npm run test:e2e
 * 可选环境变量：
 *   APP_URL   被测页面地址，默认 http://127.0.0.1:5173/
 *   CDP_PORT  无头浏览器调试端口，默认 9237
 *   EDGE_BIN  Edge / Chrome 可执行文件路径（自动探测常见路径）
 *   SAVE_SHOTS  默认 1，在 preview/ 下保存验收截图；设为 0 则不保存
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const APP_URL = process.env.APP_URL || 'http://127.0.0.1:5173/'
const CDP_PORT = Number(process.env.CDP_PORT || 9237)
const SAVE_SHOTS = process.env.SAVE_SHOTS !== '0'
const CDP_BASE = `http://127.0.0.1:${CDP_PORT}`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function findBrowser() {
  const candidates = [
    process.env.EDGE_BIN,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean)
  for (const c of candidates) if (fs.existsSync(c)) return c
  throw new Error('找不到 Edge/Chrome，请用 EDGE_BIN 指定路径')
}

let browserProc = null
let profileDir = null
let ws = null

async function cleanup() {
  try { if (ws) ws.close() } catch (e) { /* ignore */ }
  if (browserProc && !browserProc.killed) {
    try { browserProc.kill('SIGKILL') } catch (e) { /* ignore */ }
  }
  if (profileDir) {
    await sleep(300)
    try { fs.rmSync(profileDir, { recursive: true, force: true }) } catch (e) { /* ignore */ }
  }
}

let failed = 0
let passed = 0
function check(name, cond, detail) {
  if (cond) {
    passed++
    console.log(`  ✓ ${name}`)
  } else {
    failed++
    console.log(`  ✗ ${name}${detail !== undefined ? ' → ' + JSON.stringify(detail) : ''}`)
  }
}

let idSeq = 0
const pending = new Map()
const pageErrors = []

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++idSeq
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
}

async function E(expression) {
  const msg = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  const payload = msg.result || {}
  if (payload.exceptionDetails) {
    const ex = payload.exceptionDetails.exception
    throw new Error('页面执行异常: ' + (ex && (ex.description || ex.value) || JSON.stringify(payload.exceptionDetails)).slice(0, 600))
  }
  return payload.result ? payload.result.value : undefined
}

async function setViewport() {
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
}

async function navigateFresh(url = APP_URL + '?e2e=' + Date.now()) {
  await send('Page.navigate', { url })
  await setViewport()
  await waitFor(`document.readyState === 'complete'`, 12000)
  await setViewport()
}

async function reloadFresh() {
  await send('Page.reload')
  await setViewport()
  await sleep(600)
  await setViewport()
  await waitFor(`document.readyState === 'complete'`, 12000)
  await setViewport()
}

async function waitFor(expr, timeout = 8000) {
  const t0 = Date.now()
  for (;;) {
    const ok = await E(`!!(${expr})`)
    if (ok) return true
    if (Date.now() - t0 > timeout) throw new Error('等待超时: ' + expr.slice(0, 120))
    await sleep(120)
  }
}

async function clickSel(sel) {
  await E(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('找不到元素 ${sel}'); el.click(); return true })()`)
}

async function tapCenterOf(sel) {
  await E(`(() => {
    const el = document.querySelector(${JSON.stringify(sel)})
    if (!el) throw new Error('找不到可点元素 ${sel}')
    const r = el.getBoundingClientRect(), x = r.left + r.width * 0.5, y = r.top + r.height * 0.45
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 31, clientX: x, clientY: y, button: 0 }))
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 31, clientX: x, clientY: y, button: 0 }))
  })()`)
}

async function tapSide(fx) {
  await E(`(() => {
    const el = document.querySelector('.paged-viewport')
    if (!el) throw new Error('没有分页视口')
    const r = el.getBoundingClientRect(), x = r.left + r.width * ${fx}, y = r.top + r.height * 0.45
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 32, clientX: x, clientY: y, button: 0 }))
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 32, clientX: x, clientY: y, button: 0 }))
  })()`)
}

async function swipe(fromFx, toFx) {
  const y = 0.44
  await E(`(() => {
    const el = document.querySelector('.paged-viewport'), r = el.getBoundingClientRect()
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 33, clientX: r.left + r.width * ${fromFx}, clientY: r.top + r.height * ${y}, button: 0 }))
  })()`)
  for (let i = 1; i <= 5; i++) {
    const f = fromFx + (toFx - fromFx) * (i / 5)
    await E(`(() => {
      const el = document.querySelector('.paged-viewport'), r = el.getBoundingClientRect()
      el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 33, clientX: r.left + r.width * ${f}, clientY: r.top + r.height * ${y}, button: 0 }))
    })()`)
    await sleep(28)
  }
  await E(`(() => {
    const el = document.querySelector('.paged-viewport'), r = el.getBoundingClientRect()
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 33, clientX: r.left + r.width * ${toFx}, clientY: r.top + r.height * ${y}, button: 0 }))
  })()`)
}

async function shot(file) {
  if (!SAVE_SHOTS) return
  const s = await send('Page.captureScreenshot', { format: 'png' })
  fs.writeFileSync(path.join(ROOT, 'preview', file), Buffer.from(s.result.data, 'base64'))
}

async function ensureChromeVisible() {
  const hidden = await E(`document.querySelector('.top-bar')?.classList.contains('hide')`)
  if (hidden) {
    const hasPaged = await E(`!!document.querySelector('.paged-viewport')`)
    await tapCenterOf(hasPaged ? '.paged-viewport' : '.scroller')
    await sleep(320)
  }
}

async function openToc() {
  await ensureChromeVisible()
  await clickSel('button[aria-label="目录"]')
  await waitFor(`!!document.querySelector('.toc-drawer')`)
  await sleep(120)
}

async function tocPick(i) {
  await openToc()
  await clickSel(`.toc-item[data-index="${i}"]`)
  await sleep(520)
}

async function setMode(mode, captureSettings = false) {
  await ensureChromeVisible()
  await clickSel('button[aria-label="阅读设置"]')
  await waitFor(`!!document.querySelector('.reader-settings')`)
  await sleep(120)
  await clickSel(`.turn-btn[data-mode="${mode}"]`)
  await sleep(140)
  if (captureSettings) await shot('fanqie-02-settings.png')
  await clickSel('.done-btn')
  await sleep(400)
}

async function scrollTopVisibleIndex() {
  return E(`(() => {
    const sc = document.querySelector('.scroller')
    if (!sc) return -1
    const sr = sc.getBoundingClientRect()
    let idx = -1
    for (const el of sc.querySelectorAll('.chapter')) {
      const r = el.getBoundingClientRect()
      if (r.top - sr.top <= 75) idx = Number(el.getAttribute('data-i'))
    }
    return idx
  })()`)
}

async function pagedState() {
  return E(`(() => {
    const leaf = document.querySelector('.idle-leaf')
    const pgTxt = document.querySelector('.page-mini')?.textContent || ''
    const m = pgTxt.match(/(\\d+)\\s*\\/\\s*(\\d+)/)
    return {
      footer: document.querySelector('.ch-name')?.textContent || '',
      title: leaf?.querySelector('.chapter-title')?.textContent || '',
      page: m ? Number(m[1]) : 0,
      pages: m ? Number(m[2]) : 0,
      posPct: document.querySelector('.pos')?.textContent || '',
      text: leaf?.textContent || '',
      trans: !!document.querySelector('.trans-root'),
      hasScroller: !!document.querySelector('.scroller')
    }
  })()`)
}

async function openBookByTitle(titlePart) {
  await waitFor(`!document.querySelector('.splash')`, 12000)
  await waitFor(`document.querySelectorAll('.book-open').length > 0`, 12000)
  await E(`(() => {
    const btn = Array.from(document.querySelectorAll('.book-open')).find((b) => b.textContent.includes(${JSON.stringify(titlePart)}))
    if (!btn) throw new Error('书架找不到书: ${titlePart}')
    btn.click()
  })()`)
  await waitFor(`!!document.querySelector('.reader')`)
  await sleep(900)
}

async function backToShelf() {
  await clickSel('button[aria-label="返回书架"]')
  await waitFor(`!!document.querySelector('.book-open')`)
  await sleep(250)
}

async function main() {
  const browserBin = findBrowser()
  profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'changdu-e2e-'))
  browserProc = spawn(
    browserBin,
    [
      '--headless=new',
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--window-size=390,844',
      'about:blank'
    ],
    { stdio: 'ignore' }
  )

  // 等 CDP 起来
  let targets = null
  for (let i = 0; i < 80; i++) {
    try {
      targets = await (await fetch(CDP_BASE + '/json/list')).json()
      if (targets && targets.length) break
    } catch (e) { /* retry */ }
    await sleep(200)
  }
  if (!targets) throw new Error('无头浏览器启动超时')
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0]
  ws = new WebSocket(pageTarget.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data)
    if (m.id && pending.has(m.id)) {
      const h = pending.get(m.id)
      pending.delete(m.id)
      h.resolve(m)
    } else if (m.method === 'Runtime.exceptionThrown') {
      const ex = m.params.exceptionDetails
      pageErrors.push(ex.exception?.description || ex.text)
    }
  }

  await send('Runtime.enable')
  await send('Page.enable')
  await setViewport()

  console.log('\n== 0. 播种本地书库（IndexedDB 不带版本号打开） ==')
  await send('Page.navigate', { url: APP_URL })
  await setViewport()
  await sleep(2200)
  await E(`(async () => {
    const enc = new TextEncoder()
    let t1 = ''
    for (let i = 1; i <= 20; i++) {
      t1 += '第' + i + '章 测试标题' + i + '\\n\\n'
      const n = i <= 6 ? 18 : (i % 3 === 0 ? 4 : 15)
      for (let k = 1; k <= n; k++) {
        let extra = ''
        if (i === 14 && k === 5) extra = '这里藏着霜刃青鸾诀的独门心法。'
        if ((i === 4 && k === 3) || (i === 18 && k === 2)) extra = '此处出现玄冰灵符。'
        t1 += '第' + i + '章第' + k + '段，山风掠过青石古道，少年收剑入鞘，回头看了一眼远处的灯火。' + extra + '\\n\\n'
      }
    }
    let t2 = ''
    const seg = '短章测试正文段落内容。'.repeat(4)
    for (let i = 1; i <= 20; i++) t2 += '第' + i + '章 短章' + i + '\\n\\n短文甲标记' + i + '，' + seg + '\\n\\n短文乙标记' + i + '，' + seg + '\\n\\n'
    const b1 = enc.encode(t1), b2 = enc.encode(t2)
    const db = await new Promise((res, rej) => {
      const req = indexedDB.open('changdu-reader')
      req.onupgradeneeded = () => {
        const d = req.result
        if (!d.objectStoreNames.contains('books')) d.createObjectStore('books', { keyPath: 'id' })
        if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', { keyPath: 'id' })
        if (!d.objectStoreNames.contains('progress')) d.createObjectStore('progress', { keyPath: 'bookId' })
        if (!d.objectStoreNames.contains('bookmarks')) {
          const st = d.createObjectStore('bookmarks', { keyPath: 'id' })
          st.createIndex('bookId', 'bookId')
        }
      }
      req.onsuccess = () => res(req.result)
      req.onerror = () => rej(req.error)
    })
    const names = ['books', 'files', 'progress', 'bookmarks'].filter((n) => db.objectStoreNames.contains(n))
    const tx = db.transaction(names, 'readwrite')
    const base = Date.now()
    tx.objectStore('books').put({ id: 'reg20', title: '番茄回归二十章', fileName: 'a.txt', encoding: 'utf-8', byteLength: b1.length, charCount: t1.length, chapterCount: 0, toc: null, addedAt: base + 2 })
    tx.objectStore('files').put({ id: 'reg20', data: b1.buffer })
    tx.objectStore('progress').put({ bookId: 'reg20', index: 2, ratio: 0, updatedAt: base })
    tx.objectStore('books').put({ id: 'short20', title: '短章连读验收', fileName: 'b.txt', encoding: 'utf-8', byteLength: b2.length, charCount: t2.length, chapterCount: 0, toc: null, addedAt: base + 1 })
    tx.objectStore('files').put({ id: 'short20', data: b2.buffer })
    await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error) })
    db.close()
    localStorage.setItem('changdu:entered', '1')
    localStorage.removeItem('changdu:settings')
  })()`)
  await reloadFresh()

  console.log('\n== 1. 默认暖黄纸、菜单手势与上下滚动跳章/回翻 ==')
  await openBookByTitle('番茄回归二十章')
  const initInfo = await E(`({ theme: JSON.parse(localStorage.getItem('changdu:settings')).theme, mode: JSON.parse(localStorage.getItem('changdu:settings')).pageMode, bg: getComputedStyle(document.querySelector('.reader')).backgroundColor, hasScroller: !!document.querySelector('.scroller') })`)
  check('默认暖黄护眼纸与「上下」翻页', initInfo.theme === 'parchment' && initInfo.mode === 'scroll' && initInfo.hasScroller, initInfo)
  check('默认纸色为暖黄 rgb(243,234,215)', initInfo.bg === 'rgb(243, 234, 215)', initInfo.bg)

  // 中间点按收起菜单，再点按唤出
  await tapCenterOf('.scroller')
  await sleep(320)
  check('轻点屏幕中间收起菜单栏', await E(`document.querySelector('.top-bar').classList.contains('hide')`))
  await tapCenterOf('.scroller')
  await sleep(320)
  check('再次轻点中间唤出菜单栏', await E(`!document.querySelector('.top-bar').classList.contains('hide')`))

  for (const i of [14, 3, 11, 4]) {
    await tocPick(i)
    const vis = await scrollTopVisibleIndex()
    const foot = await E(`document.querySelector('.ch-name')?.textContent`)
    check(`目录点第 ${i + 1} 章：正文顶章与页脚章名一致`, vis === i && foot.includes(`第${i + 1}章 `), { vis, foot })
  }

  await tocPick(14)
  await E(`(() => { const sc = document.querySelector('.scroller'); sc.scrollTop -= 900; sc.dispatchEvent(new Event('scroll')); })()`)
  await sleep(300)
  const upIdx = await scrollTopVisibleIndex()
  check('目录跳进第15章后可以往上翻回第14章', upIdx >= 0 && upIdx < 14, upIdx)

  await backToShelf()
  await openBookByTitle('短章连读验收')
  await tocPick(2)
  const seq = await E(`(async () => {
    const sc = document.querySelector('.scroller')
    const out = []
    for (let n = 0; n < 70; n++) {
      sc.scrollTop += 140
      sc.dispatchEvent(new Event('scroll'))
      await new Promise((r) => setTimeout(r, 45))
      let idx = -1
      const sr = sc.getBoundingClientRect()
      for (const el of sc.querySelectorAll('.chapter')) if (el.getBoundingClientRect().top - sr.top <= 75) idx = Number(el.getAttribute('data-i'))
      out.push(idx)
      if (sc.scrollHeight - sc.scrollTop - sc.clientHeight < 20) break
    }
    return out
  })()`)
  let monotonic = true
  let maxJump = 0
  for (let i = 1; i < seq.length; i++) {
    if (seq[i] < seq[i - 1]) monotonic = false
    maxJump = Math.max(maxJump, seq[i] - seq[i - 1])
  }
  check('20 个超短章连续下滚不回跳、不跨章乱跳', monotonic && maxJump <= 1, { monotonic, maxJump, head: seq.slice(0, 12) })
  check('短章连读能滚到全书末尾', seq[seq.length - 1] >= 18, seq[seq.length - 1])

  await backToShelf()
  await openBookByTitle('番茄回归二十章')

  console.log('\n== 2. 模拟 iOS 忽略 scrollTop 写入时目录跳章 ==')
  await reloadFresh()
  await openBookByTitle('番茄回归二十章')
  await E(`(() => {
    const d = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop')
    window.__origScrollTopDesc = d
    Object.defineProperty(Element.prototype, 'scrollTop', { configurable: true, get: d.get, set: function () {} })
  })()`)
  for (const i of [10, 3, 16, 5]) {
    await tocPick(i)
    const vis = await scrollTopVisibleIndex()
    const foot = await E(`document.querySelector('.ch-name')?.textContent`)
    check(`拦截 scrollTop 后点第 ${i + 1} 章仍落在该章`, vis === i && foot.includes(`第${i + 1}章 `), { vis, foot })
  }
  await E(`Object.defineProperty(Element.prototype, 'scrollTop', window.__origScrollTopDesc)`)
  await reloadFresh()
  await openBookByTitle('番茄回归二十章')

  console.log('\n== 3. 五种翻页格式：设置顺序、翻页、手势、跨章与切回上下 ==')
  await tocPick(2)
  await ensureChromeVisible()
  await clickSel('button[aria-label="阅读设置"]')
  await waitFor(`!!document.querySelector('.reader-settings')`)
  const turnLabels = await E(`Array.from(document.querySelectorAll('.turn-btn')).map((b) => b.textContent.trim())`)
  check('翻页分段按钮严格为 仿真/覆盖/平移/上下/无动画', JSON.stringify(turnLabels) === JSON.stringify(['仿真', '覆盖', '平移', '上下', '无动画']), turnLabels)
  await clickSel('.done-btn')
  await sleep(200)

  for (const mode of ['curl', 'cover', 'slide', 'none']) {
    await setMode(mode, mode === 'cover')
    let st = await pagedState()
    check(`${mode}：进入分页且页脚与正文标题一致`, !st.hasScroller && st.title && st.footer === st.title && st.pages >= 1, st)

    const beforeP = st.page
    await tapSide(0.88)
    await sleep(520)
    st = await pagedState()
    check(`${mode}：点击右侧翻到下一页且无残留图层`, !st.trans && st.footer === st.title && (st.page > beforeP || st.pages === 1 || st.page === 1), { beforeP, after: st })

    await tapSide(0.12)
    await sleep(520)
    st = await pagedState()
    check(`${mode}：点击左侧往回翻页`, !st.trans && st.footer === st.title, st)

    // 章节起点往回翻：应落到上一章最后一页，而不是页码 0 或卡住
    await tocPick(2)
    st = await pagedState()
    const ch3FirstPage = st.page
    await tapSide(0.12)
    await sleep(560)
    st = await pagedState()
    check(`${mode}：第3章第1页往前翻跨到第2章最后一页`, st.footer.includes('第2章 ') && st.page === st.pages && st.footer === st.title, { ch3FirstPage, st })

    // 横滑手势往后翻：回到第3章第1页再滑一次
    await swipe(0.86, 0.2)
    await sleep(520)
    st = await pagedState()
    check(`${mode}：横滑手势翻页生效且位置正确`, !st.trans && st.footer.includes('第3章 ') && st.footer === st.title, st)
    await swipe(0.86, 0.2)
    await sleep(520)
    st = await pagedState()
    check(`${mode}：连续横滑推进页码/章节`, !st.trans && st.footer === st.title && (st.page > 1 || st.footer.includes('第4章 ')), st)

    // 分页模式下目录跳章
    await tocPick(10)
    st = await pagedState()
    check(`${mode}：目录跳第11章正文标题同步`, st.footer.includes('第11章 ') && st.footer === st.title, st)

    if (mode === 'curl') {
      await shot('fanqie-01-reading-menu.png')
    }
  }

  // 从第11章的某个分页模式切回上下，验证窗口对齐不回旧章
  const preSwitchTitle = (await pagedState()).title
  await setMode('scroll')
  const visAfterSwitch = await scrollTopVisibleIndex()
  const expectedIdx = Number(new RegExp('第([0-9]+)章').exec(preSwitchTitle)?.[1] || 1) - 1
  check('从分页切回「上下」时仍停在当前章，不弹回旧窗口', visAfterSwitch === expectedIdx, { visAfterSwitch, expectedIdx, preSwitchTitle })

  // 分页下字号调整保持当前章
  await setMode('cover')
  await tocPick(4)
  const chBeforeFont = (await pagedState()).footer
  await ensureChromeVisible()
  await clickSel('button[aria-label="阅读设置"]')
  await sleep(200)
  await clickSel('button[aria-label="增大字号"]')
  await clickSel('button[aria-label="增大字号"]')
  await sleep(300)
  await clickSel('button[aria-label="减小字号"]')
  await clickSel('button[aria-label="减小字号"]')
  await sleep(300)
  await clickSel('.done-btn')
  await sleep(300)
  check('分页中调整字号后章节不丢、正文标题同步', (await pagedState()).footer === chBeforeFont && (await pagedState()).title === chBeforeFont)

  console.log('\n== 4. 书签（增/切/删/持久化/跨章回跳） ==')
  await setMode('cover')
  await tocPick(7)
  await tapSide(0.88)
  await sleep(450)
  await tapSide(0.88)
  await sleep(450)
  const bmBefore = await pagedState()
  await clickSel('button[aria-label="书签"]')
  await sleep(280)
  check('添加书签提示与本地写入成功', await E(`document.querySelector('.toast')?.textContent === '已加入书签'`))

  await tocPick(1)
  await openToc()
  await clickSel('[data-tab="marks"]')
  await sleep(200)
  check('目录抽屉「书签」页显示刚加的书签', await E(`document.querySelectorAll('.mark-row').length === 1`))
  await waitFor(`!document.querySelector('.toast')`, 5000)
  await shot('fanqie-06-bookmarks.png')
  await clickSel('.mark-main')
  await sleep(600)
  const bmAfter = await pagedState()
  check('点书签精确跳回原章原页，正文标题一致', bmAfter.footer === bmBefore.footer && bmAfter.page === bmBefore.page && bmAfter.footer === bmAfter.title, { bmBefore, bmAfter })

  // 同位置再点书签图标 = 移除
  await clickSel('button[aria-label="书签"]')
  await sleep(250)
  check('同位置再次点书签可取消', await E(`document.querySelector('.toast')?.textContent === '已移除书签'`))
  await clickSel('button[aria-label="书签"]')
  await sleep(250) // 再加回，测刷新持久化

  await openToc()
  await clickSel('[data-tab="toc"]')
  await clickSel('.order-btn')
  const firstIdx = await E(`document.querySelector('.toc-item')?.getAttribute('data-index')`)
  check('目录支持倒序排列', firstIdx === '19', firstIdx)
  await clickSel('.order-btn')
  await waitFor(`!document.querySelector('.toast')`, 5000)
  await shot('fanqie-05-toc-drawer.png')
  await clickSel('button[aria-label="关闭目录"]')

  console.log('\n== 5. 全文搜索定位与翻页模式切换 ==')
  // 分页模式搜索跳段
  await ensureChromeVisible()
  await clickSel('button[aria-label="全文搜索"]')
  await waitFor(`!!document.querySelector('.search-page')`)
  await E(`document.querySelector('.search-input').value = '霜刃青鸾诀'; document.querySelector('.search-input').dispatchEvent(new Event('input', { bubbles: true }))`)
  await waitFor(`document.querySelectorAll('.search-item').length >= 1`, 8000)
  await sleep(350)
  await shot('fanqie-07-search.png')
  await clickSel('.search-item')
  await sleep(650)
  let st = await pagedState()
  check('分页模式点搜索结果跳到第14章且正文显示命中词', st.footer.includes('第14章 ') && st.footer === st.title && st.text.includes('霜刃青鸾诀'), { footer: st.footer, title: st.title, has: st.text.includes('霜刃青鸾诀') })

  // 上下模式搜索多个结果里的第二个（第18章）
  await setMode('scroll')
  await ensureChromeVisible()
  await clickSel('button[aria-label="全文搜索"]')
  await sleep(200)
  await E(`document.querySelector('.search-input').value = '玄冰灵符'; document.querySelector('.search-input').dispatchEvent(new Event('input', { bubbles: true }))`)
  await waitFor(`document.querySelectorAll('.search-item').length >= 2`, 8000)
  await sleep(450)
  const searchCount = await E(`document.querySelectorAll('.search-item').length`)
  check('全文搜索跨章命中 2 处「玄冰灵符」', searchCount === 2, searchCount)
  await E(`document.querySelectorAll('.search-item')[1].click()`)
  await sleep(700)
  const visibleHit = await E(`(() => {
    const rTop = innerHeight
    return Array.from(document.querySelectorAll('.para')).some((p) => {
      if (!p.textContent.includes('玄冰灵符')) return false
      const r = p.getBoundingClientRect()
      return r.bottom > 40 && r.top < rTop
    })
  })()`)
  const scrollFoot = await E(`document.querySelector('.ch-name')?.textContent`)
  check('上下模式点第2个搜索结果落到第18章且关键词可见', scrollFoot.includes('第18章 ') && visibleHit, { scrollFoot, visibleHit })

  // 刷新后重开：进度和书签都从本地恢复
  await sleep(700)
  await reloadFresh()
  await openBookByTitle('番茄回归二十章')
  const reopenedFoot = await E(`document.querySelector('.ch-name')?.textContent`)
  check('刷新重开书后恢复到搜索跳转后的第18章', reopenedFoot.includes('第18章 '), reopenedFoot)
  await openToc()
  await clickSel('[data-tab="marks"]')
  await sleep(150)
  check('刷新后书签仍在 IndexedDB 里', await E(`document.querySelectorAll('.mark-row').length === 1`))
  await clickSel('button[aria-label="关闭目录"]')

  console.log('\n== 6. 背景图、夜间模式与无报错 ==')
  await setMode('none')
  await tocPick(7)
  await ensureChromeVisible()
  await clickSel('button[aria-label="阅读设置"]')
  await sleep(200)
  await clickSel('[data-texture="plum"]')
  await sleep(200)
  await clickSel('.done-btn')
  await sleep(500)
  const bgInfo = await E(`(async () => {
    const bg = getComputedStyle(document.querySelector('.page-bg')).backgroundImage
    const leafBg = getComputedStyle(document.querySelector('.idle-leaf')).backgroundImage
    const m = bg.match(/url\\(["']?([^"')]+)["']?\\)/)
    const url = m ? m[1] : ''
    const ok = await new Promise((res) => { const im = new Image(); im.onload = () => res(im.naturalWidth > 0); im.onerror = () => res(false); im.src = url })
    return { bg, leafBg, url, ok, veil: Number(getComputedStyle(document.querySelector('.paper-veil')).opacity) }
  })()`)
  check('纸纹背景 URL 指向 /backgrounds/ 且图片真实加载成功（不 404 到 assets 下）',
    bgInfo.bg.includes('/backgrounds/plum.webp') && !bgInfo.bg.includes('/assets/backgrounds/') && bgInfo.ok && bgInfo.leafBg.includes('/backgrounds/plum.webp') && bgInfo.veil < 0.4,
    bgInfo)

  await ensureChromeVisible()
  await tapCenterOf('.paged-viewport')
  await sleep(320)
  await shot('fanqie-03-plum-background.png')

  await ensureChromeVisible()
  await E(`Array.from(document.querySelectorAll('.menu-tab')).find((b) => b.textContent.includes('夜间'))?.click()`)
  await sleep(300)
  check('一键夜间模式生效', await E(`JSON.parse(localStorage.getItem('changdu:settings')).theme === 'graphite'`))
  await tapCenterOf('.paged-viewport')
  await sleep(320)
  await shot('fanqie-04-night.png')

  // 补一张仿真翻页动画中段截图
  await E(`Array.from(document.querySelectorAll('.menu-tab')).find((b) => b.textContent.includes('日间'))?.click()`)
  await sleep(200)
  await setMode('curl')
  await E(`(() => { const s=JSON.parse(localStorage.getItem('changdu:settings')); s.texture=''; localStorage.setItem('changdu:settings', JSON.stringify(s)); })()`)
  await reloadFresh()
  await openBookByTitle('番茄回归二十章')
  await tapCenterOf('.paged-viewport')
  await sleep(320) // 隐藏菜单看纯净卷页
  // 交互式横滑停在一半截图
  await E(`(() => {
    const el = document.querySelector('.paged-viewport'), r = el.getBoundingClientRect(), y = r.top + r.height * 0.45
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 71, clientX: r.right - 20, clientY: y, button: 0 }))
  })()`)
  for (const x of [0.8, 0.68, 0.58]) {
    await E(`(() => {
      const el = document.querySelector('.paged-viewport'), r = el.getBoundingClientRect(), y = r.top + r.height * 0.45
      el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 71, clientX: r.left + r.width * ${x}, clientY: y, button: 0 }))
    })()`)
    await sleep(45)
  }
  await sleep(120)
  check('截图时仿真翻页正处在过渡态且欢迎动画已关闭', await E(`!!document.querySelector('.trans-root') && !document.querySelector('.splash')`))
  await shot('fanqie-08-curl-mid.png')
  await E(`(() => {
    const el = document.querySelector('.paged-viewport'), r = el.getBoundingClientRect(), y = r.top + r.height * 0.45
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 71, clientX: r.left + r.width * 0.5, clientY: y, button: 0 }))
  })()`)
  await sleep(500)
  const curlEnd = await pagedState()
  check('仿真翻页动画结束后干净落位、无残留图层', !curlEnd.trans && curlEnd.footer === curlEnd.title, curlEnd)

  const realErrors = pageErrors.filter((e) => !/favicon/i.test(String(e)))
  check('全程无未捕获 JS 异常', realErrors.length === 0, realErrors.slice(0, 3))

  console.log(`\n${failed ? '✗' : '✓'} 浏览器回归：通过 ${passed} 项，失败 ${failed} 项\n`)
}

main()
  .catch((e) => {
    failed++
    console.error('\n回归脚本异常中止：', e && e.stack ? e.stack : e)
  })
  .finally(async () => {
    await cleanup()
    process.exit(failed ? 1 : 0)
  })
