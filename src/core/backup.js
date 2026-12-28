import { books, files, progress, bookmarks } from './storage'

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

function fromBase64(b64) {
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes.buffer
}

function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

/**
 * 导出备份：元数据 + 文件内容 + 阅读进度打成一个 json。
 * 存在意义：iOS Safari 会清理长期未访问站点的本地数据，用户需要一份能带走的副本。
 */
export async function exportBackup() {
  const [metas, progs, marks] = await Promise.all([books.all(), progress.all(), bookmarks.all()])
  const payload = {
    app: 'changdu-reader',
    version: 1,
    exportedAt: new Date().toISOString(),
    progress: progs,
    bookmarks: marks,
    books: []
  }
  for (const meta of metas) {
    const f = await files.get(meta.id)
    payload.books.push({ ...meta, data: f ? toBase64(f.data) : null })
  }
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `changdu-backup-${stamp()}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return { books: payload.books.length, size: blob.size }
}

/** 恢复备份：已存在的 id 会被覆盖 */
export async function importBackup(file) {
  const raw = await file.text()
  let payload
  try {
    payload = JSON.parse(raw)
  } catch (e) {
    throw new Error('这不是有效的备份文件')
  }
  if (!payload || payload.app !== 'changdu-reader' || !Array.isArray(payload.books)) {
    throw new Error('备份格式不匹配')
  }
  let count = 0
  for (const item of payload.books) {
    const { data, ...meta } = item
    if (!meta.id) continue
    await books.put(meta)
    if (data) await files.put(meta.id, fromBase64(data))
    count++
  }
  if (Array.isArray(payload.progress)) {
    for (const p of payload.progress) {
      if (p && p.bookId) await progress.put(p)
    }
  }
  if (Array.isArray(payload.bookmarks)) {
    for (const b of payload.bookmarks) {
      if (b && b.id && b.bookId) await bookmarks.put(b)
    }
  }
  return { books: count }
}
