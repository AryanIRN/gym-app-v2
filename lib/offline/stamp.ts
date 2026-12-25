/**
 * Voorkomt dubbele rijen. Valt de verbinding weg nadat de database je set al
 * opsloeg maar vóór het antwoord binnen was, dan sturen we hem opnieuw. Elke
 * nieuwe rij krijgt daarom op het toestel een uniek tijdstip mee (created_at);
 * daaraan is te zien of hij er al staat.
 */
import { tableOf } from './query'

type Row = Record<string, unknown>

/** Tabellen met created_at waar dezelfde rij twee keer zou kunnen ontstaan. */
const STAMPED = new Set(['logs', 'workout_sessions', 'cardio_logs'])

let last = 0
/** Oplopend tijdstip: nooit twee keer hetzelfde, ook niet binnen één milliseconde. */
function nextStamp(): string {
  last = Math.max(Date.now(), last + 1)
  return new Date(last).toISOString()
}

const rowsOf = (body: string | null): Row[] => {
  try {
    const v = JSON.parse(body || 'null')
    return Array.isArray(v) ? v : v ? [v] : []
  } catch { return [] }
}

/** Geeft url en body terug met een tijdstip op elke nieuwe rij die er nog geen heeft. */
export function stampInsert(url: URL, body: string | null): { url: URL; body: string | null } {
  if (!STAMPED.has(tableOf(url)) || !body) return { url, body }
  const rows = rowsOf(body)
  if (!rows.length || rows.every(r => r.created_at)) return { url, body }
  const stamped = rows.map(r => (r.created_at ? r : { ...r, created_at: nextStamp() }))
  const out = new URL(url)
  // supabase-js noemt bij een lijst rijen de kolommen apart; de rest wordt genegeerd
  const cols = out.searchParams.get('columns')
  if (cols && !cols.includes('"created_at"')) out.searchParams.set('columns', `${cols},"created_at"`)
  return { url: out, body: JSON.stringify(Array.isArray(JSON.parse(body)) ? stamped : stamped[0]) }
}

/** Zoekopdracht waarmee je nagaat of deze rijen al in de database staan; null = niet na te gaan. */
export function lookupUrl(url: string, body: string | null): string | null {
  const u = new URL(url)
  const rows = rowsOf(body)
  if (!STAMPED.has(tableOf(u)) || !rows.length || !rows.every(r => r.created_at && r.username)) return null
  const q = new URL(u.origin + u.pathname)
  q.searchParams.set('select', 'id,created_at')
  q.searchParams.set('username', `eq.${rows[0].username}`)
  q.searchParams.set('created_at', `in.(${rows.map(r => `"${r.created_at}"`).join(',')})`)
  return q.toString()
}

/** De echte ids in de volgorde van de body, of null als niet alle rijen gevonden zijn. */
export function matchFound(body: string | null, found: Row[]): unknown[] | null {
  const ids = rowsOf(body).map(r => found.find(f => Date.parse(String(f.created_at)) === Date.parse(String(r.created_at)))?.id)
  return ids.length && ids.every(id => id !== undefined) ? ids : null
}
