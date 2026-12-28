/* 长读 Service Worker
 * 策略：
 *  - 导航请求（HTML）：网络优先，失败回落缓存 → 保证更新能拿到新版本，断网也能打开
 *  - 其余同源静态资源：缓存优先 → 首屏后完全离线可用
 *
 * 注意：所有路径都用相对写法（'./'），这样部署在根路径或子路径（GitHub Pages 项目页）
 * 都能正确解析。相对路径以本 sw.js 所在目录为基准。
 */
const CACHE = 'changdu-v10'

const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './backgrounds/plum.webp',
  './backgrounds/bamboo.webp',
  './backgrounds/cloud.webp',
  './backgrounds/swordsman.webp',
  './backgrounds/night.webp'
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(PRECACHE.map((u) => cache.add(u))))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // 页面导航：网络优先
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('./index.html', copy))
          return res
        })
        .catch(() =>
          caches
            .match('./index.html')
            .then((r) => r || caches.match('./'))
            .then((r) => r || new Response('离线状态下无法加载', { status: 503 }))
        )
    )
    return
  }

  // 静态资源：缓存优先
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copy))
        }
        return res
      })
    })
  )
})
