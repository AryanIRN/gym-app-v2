/**
 * Minimale IndexedDB-opslag voor de offline-laag (geen extra dependency).
 *
 * - `cache`  : laatst bekende antwoorden van Supabase-leesverzoeken (sleutel = URL + modus)
 * - `outbox` : wijzigingen die nog naar Supabase moeten, in volgorde (autoincrement)
 */

const DB_NAME = 'titan-offline'
const DB_VERSION = 1

export interface CacheEntry {
  key: string
  url: string
  /** 'array' = gewone select, 'object' = .single()/.maybeSingle() */
  mode: 'array' | 'object'
  table: string
  rows: Record<string, unknown>[]
  contentRange: string | null
  at: number
}

export interface OutboxItem {
  seq?: number
  method: 'POST' | 'PATCH' | 'DELETE'
  url: string
  headers: Record<string, string>
  body: string | null
  table: string
  /** tijdelijke ids die we lokaal aan ingevoegde rijen gaven, in volgorde van de body */
  tempIds: number[]
  at: number
  attempts: number
  /** verstuurd zonder antwoord te krijgen: misschien staat hij er al */
  uncertain?: boolean
}

let dbPromise: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('cache')) {
        const s = db.createObjectStore('cache', { keyPath: 'key' })
        s.createIndex('table', 'table')
      }
      if (!db.objectStoreNames.contains('outbox')) {
        db.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => { dbPromise = null; reject(req.error) }
  })
  return dbPromise
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function store(name: 'cache' | 'outbox', mode: IDBTransactionMode) {
  const db = await open()
  return db.transaction(name, mode).objectStore(name)
}

export const cacheGet = async (key: string): Promise<CacheEntry | undefined> =>
  done((await store('cache', 'readonly')).get(key) as IDBRequest<CacheEntry | undefined>)

export const cachePut = async (entry: CacheEntry): Promise<void> => {
  await done((await store('cache', 'readwrite')).put(entry))
}

export const cacheAll = async (): Promise<CacheEntry[]> =>
  done((await store('cache', 'readonly')).getAll() as IDBRequest<CacheEntry[]>)

export const cacheByTable = async (table: string): Promise<CacheEntry[]> =>
  done((await store('cache', 'readonly')).index('table').getAll(table) as IDBRequest<CacheEntry[]>)

/** Houd de cache klein: verwijder de oudste items boven `max`. */
export async function cacheTrim(max = 400): Promise<void> {
  const all = await done((await store('cache', 'readonly')).getAll() as IDBRequest<CacheEntry[]>)
  if (all.length <= max) return
  const s = await store('cache', 'readwrite')
  all.sort((a, b) => a.at - b.at).slice(0, all.length - max).forEach(e => s.delete(e.key))
}

export const outboxAll = async (): Promise<OutboxItem[]> =>
  done((await store('outbox', 'readonly')).getAll() as IDBRequest<OutboxItem[]>)

export const outboxAdd = async (item: OutboxItem): Promise<void> => {
  await done((await store('outbox', 'readwrite')).add(item))
}

export const outboxPut = async (item: OutboxItem): Promise<void> => {
  await done((await store('outbox', 'readwrite')).put(item))
}

export const outboxDelete = async (seq: number): Promise<void> => {
  await done((await store('outbox', 'readwrite')).delete(seq))
}

export const outboxCount = async (): Promise<number> =>
  done((await store('outbox', 'readonly')).count())

/** Alles wissen (bij uitloggen): bewaarde antwoorden én de wachtrij. */
export async function clearAll(): Promise<void> {
  try {
    const db = await open()
    const tx = db.transaction(['cache', 'outbox'], 'readwrite')
    tx.objectStore('cache').clear()
    tx.objectStore('outbox').clear()
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error) })
  } catch { /* geen IndexedDB: niets te wissen */ }
}
