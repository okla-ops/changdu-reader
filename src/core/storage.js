/**
 * 本地存储：一层薄薄的 IndexedDB 封装
 *
 * 为什么不用 localStorage：一本书动辄几 MB，localStorage 上限 5MB 且只能存字符串，
 * 存不下就是静默失败，最难排查。
 *
 * 为什么拆成四个 store：
 *  - books     只放元数据（书名、字数、目录），书架列表只读它，不碰文件内容
 *  - files     单独放 ArrayBuffer，只有真正打开某本书时才读
 *  - progress  阅读进度，很小，可频繁写
 *  - bookmarks 本地书签（v2 新增，按 bookId 建索引）
 */

const DB_NAME = 'changdu-reader'
const DB_VERSION = 2

let dbPromise = null

function openDb() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('当前浏览器不支持 IndexedDB'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('books')) db.createObjectStore('books', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('progress')) db.createObjectStore('progress', { keyPath: 'bookId' })
      if (!db.objectStoreNames.contains('bookmarks')) {
        const store = db.createObjectStore('bookmarks', { keyPath: 'id' })
        store.createIndex('bookId', 'bookId', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error('数据库被其他标签页占用，请关闭其他页面后重试'))
  })
  return dbPromise
}

function run(storeName, mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        let tx
        try {
          tx = db.transaction(storeName, mode)
        } catch (e) {
          reject(e)
          return
        }
        const store = tx.objectStore(storeName)
        let out
        const req = fn(store)
        if (req) req.onsuccess = () => (out = req.result)
        tx.oncomplete = () => resolve(out)
        tx.onerror = () => reject(tx.error)
        tx.onabort = () => reject(tx.error || new Error('事务被中止'))
      })
  )
}

export const books = {
  put: (rec) => run('books', 'readwrite', (s) => s.put(rec)),
  all: () => run('books', 'readonly', (s) => s.getAll()),
  get: (id) => run('books', 'readonly', (s) => s.get(id)),
  del: (id) => run('books', 'readwrite', (s) => s.delete(id))
}

export const files = {
  put: (id, data) => run('files', 'readwrite', (s) => s.put({ id, data })),
  get: (id) => run('files', 'readonly', (s) => s.get(id)),
  del: (id) => run('files', 'readwrite', (s) => s.delete(id))
}

export const progress = {
  put: (rec) => run('progress', 'readwrite', (s) => s.put(rec)),
  all: () => run('progress', 'readonly', (s) => s.getAll()),
  get: (bookId) => run('progress', 'readonly', (s) => s.get(bookId)),
  del: (bookId) => run('progress', 'readwrite', (s) => s.delete(bookId))
}

export const bookmarks = {
  put: (rec) => run('bookmarks', 'readwrite', (s) => s.put(rec)),
  all: () => run('bookmarks', 'readonly', (s) => s.getAll()),
  forBook: async (bookId) =>
    (await run('bookmarks', 'readonly', (s) => s.index('bookId').getAll(bookId))) || [],
  del: (id) => run('bookmarks', 'readwrite', (s) => s.delete(id))
}

export async function clearAll() {
  await run('books', 'readwrite', (s) => s.clear())
  await run('files', 'readwrite', (s) => s.clear())
  await run('progress', 'readwrite', (s) => s.clear())
  await run('bookmarks', 'readwrite', (s) => s.clear())
}
