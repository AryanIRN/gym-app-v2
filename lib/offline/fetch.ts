/**
 * Offline-first `fetch` voor de Supabase-client (alleen in de browser).
 *
 * Lezen  (GET/HEAD op /rest/v1): netwerk eerst. Bij geen verbinding, of als het
 *        netwerk na READ_TIMEOUT nog niet geantwoord heeft, het laatst bewaarde
 *        antwoord. Elk geslaagd antwoord wordt lokaal bewaard.
 * Schrijven (POST/PATCH/DELETE): direct naar het netwerk als dat kan. Bij geen
 *        verbinding (of als er al wijzigingen in de wachtrij staan, om de volgorde
 *        te bewaren) gaat de wijziging in de wachtrij, wordt ze meteen lokaal
 *        zichtbaar gemaakt en krijgt de app een "gelukt"-antwoord terug.
 * Al het andere (inloggen, edge functions) gaat ongewijzigd door.
 */
import {
  cacheGet, cachePut, cacheByTable, cacheTrim, outboxAdd, outboxCount, type CacheEntry,
} from './idb'
import { applyWrite, matches, tableOf, type Write } from './query'
import { scheduleFlush, notifyPending } from './sync'
import { resolveIds } from './ids'
import { stampInsert } from './stamp'

export { setAuthTokenProvider } from './auth'

const READ_TIMEOUT = 3500
const nativeFetch: typeof fetch = (...args) => globalThis.fetch(...args)

type Row = Record<string, unknown>

let tempCounter = 0
const newTempId = () => -(Date.now() * 1000 + (tempCounter++ % 1000))

const isRest = (url: URL) => url.pathname.includes('/rest/v1/') && !url.pathname.includes('/rest/v1/rpc/')
const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false

function headersOf(init?: RequestInit, req?: Request): Record<string, string> {
  const h = new Headers(req?.headers)
  new Headers(init?.headers).forEach((v, k) => h.set(k, v))
  const out: Record<string, string> = {}
  h.forEach((v, k) => { out[k] = v })
  return out
}

/**
 * Verzoek zonder ingelogde gebruiker (alleen de publieke sleutel)? Dan geeft de
 * database door RLS niets terug. Zo'n leeg antwoord mogen we niet bewaren,
 * anders lijkt je data offline later verdwenen.
 */
const isAnonymous = (h: Record<string, string>) =>
  !h['authorization'] || h['authorization'] === `Bearer ${h['apikey'] ?? ''}`

const modeOf = (h: Record<string, string>): 'array' | 'object' =>
  (h['accept'] || '').includes('vnd.pgrst.object') ? 'object' : 'array'

const keyOf = (url: URL, mode: string) => `${mode} ${url.pathname}?${url.searchParams.toString()}`

function jsonResponse(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'x-titan-offline': '1', ...extra },
  })
}

function fromCache(entry: CacheEntry, method: string): Response {
  const range = entry.contentRange ?? `0-${Math.max(entry.rows.length - 1, 0)}/${entry.rows.length}`
  if (method === 'HEAD') return new Response(null, { status: 200, headers: { 'content-range': range, 'x-titan-offline': '1' } })
  if (entry.mode === 'object') {
    if (!entry.rows.length) {
      return jsonResponse({ code: 'PGRST116', details: 'offline cache', hint: null, message: 'JSON object requested, multiple (or no) rows returned' }, 406)
    }
    return jsonResponse(entry.rows[0])
  }
  return jsonResponse(entry.rows, 200, { 'content-range': range })
}

/** Leeg antwoord voor iets wat we offline nooit eerder zagen. */
function emptyResponse(mode: 'array' | 'object', method: string): Response {
  return fromCache({ key: '', url: '', mode, table: '', rows: [], contentRange: '*/0', at: 0 }, method)
}

async function remember(url: URL, mode: 'array' | 'object', res: Response): Promise<void> {
  if (!res.ok || res.status === 204) return
  try {
    const data = await res.clone().json()
    const rows = Array.isArray(data) ? data : data ? [data] : []
    await cachePut({
      key: keyOf(url, mode), url: url.toString(), mode, table: tableOf(url),
      rows, contentRange: res.headers.get('content-range'), at: Date.now(),
    })
    if (Math.random() < 0.05) void cacheTrim()
  } catch { /* geen JSON: niet bewaren */ }
}

async function read(url: URL, method: string, h: Record<string, string>, doFetch: () => Promise<Response>): Promise<Response> {
  const mode = modeOf(h)
  const cached = await cacheGet(keyOf(url, mode)).catch(() => undefined)

  if (!isOnline()) return cached ? fromCache(cached, method) : emptyResponse(mode, method)

  const network = doFetch().then(async res => {
    if (method === 'GET' && !isAnonymous(h)) await remember(url, mode, res)
    return res
  })

  if (!cached) {
    try { return await network } catch { return emptyResponse(mode, method) }
  }

  // netwerk vs. timer: traag netwerk (gym-wifi) → bewaarde versie; het netwerk
  // werkt op de achtergrond de cache alsnog bij.
  const timer = new Promise<'slow'>(r => setTimeout(() => r('slow'), READ_TIMEOUT))
  try {
    const first = await Promise.race([network, timer])
    if (first === 'slow') { network.catch(() => {}); return fromCache(cached, method) }
    return first
  } catch {
    return fromCache(cached, method)
  }
}

function parseBody(body: BodyInit | null | undefined): unknown {
  if (typeof body !== 'string') return undefined
  try { return JSON.parse(body) } catch { return undefined }
}

/** Maak een wijziging lokaal zichtbaar in alle bewaarde antwoorden van die tabel. */
export async function applyLocally(w: Write): Promise<void> {
  const entries = await cacheByTable(tableOf(w.url)).catch(() => [])
  await Promise.all(entries.map(e => {
    const rows = applyWrite(new URL(e.url), e.rows, w)
    if (rows === e.rows) return Promise.resolve()
    return cachePut({ ...e, rows, contentRange: null, at: e.at })
  }))
}

function toWrite(method: 'POST' | 'PATCH' | 'DELETE', url: URL, h: Record<string, string>, payload: unknown, tempIds: number[] = []): Write {
  if (method === 'POST') {
    const list = (Array.isArray(payload) ? payload : payload ? [payload] : []) as Row[]
    const rows = list.map((r, i) => (tempIds[i] !== undefined && r.id === undefined ? { ...r, id: tempIds[i] } : r))
    const merge = (h['prefer'] || '').includes('merge-duplicates')
    const conflict = merge ? (url.searchParams.get('on_conflict') || 'id').split(',') : undefined
    return { method, url, rows, conflict }
  }
  if (method === 'PATCH') return { method, url, patch: (payload ?? {}) as Row }
  return { method, url }
}

async function queue(method: 'POST' | 'PATCH' | 'DELETE', url: URL, h: Record<string, string>, body: string | null, uncertain = false): Promise<Response> {
  const payload = parseBody(body)
  const list = method === 'POST' ? (Array.isArray(payload) ? payload : payload ? [payload] : []) as Row[] : []
  const tempIds = list.map(r => (r.id === undefined ? newTempId() : (r.id as number)))
  const w = toWrite(method, url, h, payload, tempIds)

  // zonder inlog-token bewaren: die verloopt; bij het versturen komt de dan geldige erbij
  const { authorization: _token, ...stored } = h
  void _token
  await outboxAdd({ method, url: url.toString(), headers: stored, body, table: tableOf(url), tempIds, at: Date.now(), attempts: 0, uncertain })
  await applyLocally(w)
  notifyPending(await outboxCount())
  scheduleFlush()

  // antwoord zoals PostgREST het zou geven
  const wantsRows = (h['prefer'] || '').includes('return=representation')
  if (!wantsRows) return new Response(null, { status: method === 'POST' ? 201 : 204, headers: { 'x-titan-offline': '1' } })
  const rows: Row[] = method === 'POST' ? (w.rows ?? [])
    : (await cacheByTable(tableOf(url)).catch(() => []))
      .flatMap(e => e.rows).filter(r => matches(r, url.searchParams, true))
  if (modeOf(h) === 'object') return rows[0] ? jsonResponse(rows[0], method === 'POST' ? 201 : 200) : jsonResponse(null, 406)
  return jsonResponse(rows, method === 'POST' ? 201 : 200)
}

export const offlineFetch: typeof fetch = async (input, init) => {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') return nativeFetch(input, init)

  const req = input instanceof Request ? input : undefined
  let url = new URL(req ? req.url : String(input))
  if (!isRest(url)) return nativeFetch(input, init)

  const method = (init?.method || req?.method || 'GET').toUpperCase()
  const h = headersOf(init, req)
  const doFetch = () => nativeFetch(input, init)

  if (method === 'GET' || method === 'HEAD') return read(url, method, h, doFetch)
  if (method !== 'POST' && method !== 'PATCH' && method !== 'DELETE') return doFetch()

  let body = typeof init?.body === 'string' ? init.body : null
  // een scherm kan nog een tijdelijke id hebben die intussen een echte kreeg
  url = new URL(resolveIds(url.toString()))
  if (body) body = resolveIds(body)
  if (method === 'POST') ({ url, body } = stampInsert(url, body))
  // eerdere wijzigingen wachten nog → achteraan aansluiten, zodat de volgorde klopt
  const pending = await outboxCount().catch(() => 0)
  if (!isOnline() || pending > 0) return queue(method, url, h, body)

  try {
    const res = req ? await doFetch() : await nativeFetch(url.toString(), { ...init, body: body ?? init?.body })
    if (res.ok) {
      // ook online: bewaarde antwoorden bijwerken, zodat ze later offline kloppen
      const data = res.status !== 204 ? await res.clone().json().catch(() => undefined) : undefined
      const echoed = method === 'POST' && data !== undefined ? data : parseBody(body)
      void applyLocally(toWrite(method, url, h, echoed))
    }
    return res
  } catch {
    // geen antwoord ontvangen → in de wachtrij; hij kan wél aangekomen zijn
    return queue(method, url, h, body, true)
  }
}
