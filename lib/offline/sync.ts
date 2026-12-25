/**
 * Synchronisatie van de wachtrij: verstuurt offline gemaakte wijzigingen in
 * volgorde zodra er verbinding is. Een tijdelijke id (van een offline-insert)
 * wordt na het versturen vervangen door de echte id, ook in latere wijzigingen
 * in de wachtrij en in de lokale cache.
 *
 * Status gaat naar de UI via het window-event `titan-sync`:
 *   detail = { pending, syncing, online, synced?, failed? }
 */
import { cacheAll, cachePut, outboxAll, outboxDelete, outboxPut, outboxCount, type OutboxItem } from './idb'
import { replaceId } from './query'
import { currentAccessToken } from './auth'
import { rememberId } from './ids'
import { lookupUrl, matchFound } from './stamp'

export interface SyncState { pending: number; syncing: boolean; online: boolean; synced?: number; failed?: number }

let state: SyncState = { pending: 0, syncing: false, online: true }
let flushing: Promise<void> | null = null
let timer: ReturnType<typeof setTimeout> | null = null

export const getSyncState = () => state

function emit(patch: Partial<SyncState>) {
  state = { ...state, ...patch, online: typeof navigator === 'undefined' || navigator.onLine !== false }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<SyncState>('titan-sync', { detail: state }))
}

export function notifyPending(pending: number) { emit({ pending, synced: undefined, failed: undefined }) }

/** Plan een synchronisatie (kort uitgesteld, zodat snelle reeksen samen gaan). */
export function scheduleFlush(delay = 400) {
  if (typeof window === 'undefined') return
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => { timer = null; void flush() }, delay)
}

function rewrite(text: string, map: Map<number, unknown>): string {
  let out = text
  for (const [temp, real] of map) {
    // in URL-filters (id=eq.-123, in.(...)) en JSON-waarden
    out = out.split(String(temp)).join(String(real))
  }
  return out
}

/** Tijdelijke id → echte id: in alle bewaarde antwoorden én in wijzigingen die nog wachten. */
async function swapId(temp: number, real: unknown, after: number) {
  rememberId(temp, real)
  for (const e of await cacheAll()) {
    const rows = replaceId(e.rows, temp, real)
    if (rows.some((r, i) => r !== e.rows[i])) await cachePut({ ...e, rows })
  }
  const one = new Map([[temp, real]])
  for (const item of await outboxAll()) {
    if ((item.seq ?? 0) <= after) continue
    const url = rewrite(item.url, one)
    const body = item.body ? rewrite(item.body, one) : null
    if (url !== item.url || body !== item.body) await outboxPut({ ...item, url, body })
  }
}

async function sendOne(item: OutboxItem): Promise<'ok' | 'retry' | 'lost' | 'drop'> {
  const { url, body } = item
  const headers: Record<string, string> = { ...item.headers }
  // altijd de token van nu (oude wachtrij-items kunnen nog een verlopen token hebben)
  delete headers['authorization']
  const token = await currentAccessToken()
  if (!token) return 'retry' // (nog) niet ingelogd: bewaren tot er weer een sessie is
  headers['authorization'] = `Bearer ${token}`
  if (item.uncertain && item.method === 'POST') {
    // eerder verstuurd zonder antwoord: staat hij er al, dan niet nog een keer
    const check = lookupUrl(url, body)
    if (check) {
      try {
        const r = await fetch(check, { headers: { apikey: headers['apikey'] ?? '', authorization: headers['authorization'] } })
        if (!r.ok) return 'retry'
        const ids = matchFound(body, await r.json())
        if (ids) {
          for (let i = 0; i < item.tempIds.length; i++) if (ids[i] !== item.tempIds[i]) await swapId(item.tempIds[i], ids[i], item.seq ?? 0)
          return 'ok'
        }
      } catch { return 'retry' }
    }
  }
  if (item.method === 'POST' && item.tempIds.length) {
    // we hebben de echte ids terug nodig om tijdelijke ids te vervangen
    const prefer = (headers['prefer'] || '').split(',').map(s => s.trim()).filter(s => s && !s.startsWith('return='))
    headers['prefer'] = [...prefer, 'return=representation'].join(',')
  }
  let res: Response
  try {
    res = await fetch(url, { method: item.method, headers, body })
  } catch {
    return 'lost' // geen antwoord: kan zijn aangekomen
  }
  if (res.status >= 500) return 'lost'
  if (res.status === 401 || res.status === 408 || res.status === 429) return 'retry'
  if (!res.ok) {
    console.warn('[titan-sync] wijziging geweigerd en overgeslagen', item.method, url, res.status, await res.text().catch(() => ''))
    return 'drop'
  }
  if (item.method === 'POST' && item.tempIds.length) {
    const data = await res.json().catch(() => null)
    const rows = Array.isArray(data) ? data : data ? [data] : []
    for (let i = 0; i < item.tempIds.length; i++) {
      const real = rows[i]?.id
      if (real !== undefined && real !== item.tempIds[i]) await swapId(item.tempIds[i], real, item.seq ?? 0)
    }
  }
  return 'ok'
}

/** Verstuur de wachtrij. Stopt bij de eerste netwerkfout en probeert later opnieuw. */
export function flush(): Promise<void> {
  if (flushing) return flushing
  flushing = (async () => {
    const first = await outboxAll().catch(() => [] as OutboxItem[])
    if (!first.length) { emit({ pending: 0, syncing: false }); return }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { emit({ pending: first.length, syncing: false }); return }

    emit({ pending: first.length, syncing: true })
    let synced = 0, failed = 0
    // telkens het oudste item opnieuw lezen: eerdere stappen kunnen ids in latere items herschreven hebben
    for (;;) {
      const item = (await outboxAll()).sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))[0]
      if (!item) break
      const r = await sendOne(item)
      if (r === 'retry' || r === 'lost') {
        await outboxPut({ ...item, attempts: item.attempts + 1, uncertain: item.uncertain || r === 'lost' })
        break
      }
      await outboxDelete(item.seq!)
      if (r === 'ok') synced++; else failed++
    }
    const pending = await outboxCount().catch(() => 0)
    emit({ pending, syncing: false, synced, failed })
    if (pending > 0) scheduleFlush(15000) // later nog eens
  })().finally(() => { flushing = null })
  return flushing
}

let started = false
/** Eenmalig starten: bij opstarten, bij terugkeer van verbinding en bij terugkeer naar de app. */
export function startSync() {
  if (started || typeof window === 'undefined') return
  started = true
  window.addEventListener('online', () => { emit({}); scheduleFlush(300) })
  window.addEventListener('offline', () => emit({}))
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scheduleFlush(300) })
  void outboxCount().then(n => { emit({ pending: n }); if (n) scheduleFlush(1000) }).catch(() => {})
}
