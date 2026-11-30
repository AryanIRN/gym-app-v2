/**
 * Een klein stukje PostgREST nagebouwd, net genoeg om offline:
 *  - te bepalen of een (nieuwe of gewijzigde) rij bij een bewaard leesverzoek hoort;
 *  - een insert / update / delete lokaal toe te passen op bewaarde antwoorden.
 *
 * Ondersteunt de filters die de app gebruikt: eq, neq, gt(e), lt(e), like, ilike,
 * in, is. Onbekende filters (or=, and=, not.) gelden als "weet niet": een
 * offline-insert verschijnt dan niet in dat antwoord, maar gaat nooit verloren.
 */

type Row = Record<string, unknown>

const META = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'])

export function tableOf(url: URL): string {
  return url.pathname.replace(/^.*\/rest\/v1\//, '').split('/')[0]
}

function cmp(a: unknown, b: string): number {
  const na = Number(a), nb = Number(b)
  if (a !== null && a !== '' && !Number.isNaN(na) && b !== '' && !Number.isNaN(nb)) return na - nb
  return String(a ?? '').localeCompare(b)
}

function like(value: unknown, pattern: string, ci: boolean): boolean {
  const esc = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[*%]/g, '.*')
  return new RegExp(`^${esc}$`, ci ? 'i' : '').test(String(value ?? ''))
}

/** true / false, of null als we het filter niet kennen. */
function test(row: Row, col: string, expr: string): boolean | null {
  const dot = expr.indexOf('.')
  if (dot < 0) return null
  const op = expr.slice(0, dot)
  const raw = expr.slice(dot + 1)
  const v = row[col]
  switch (op) {
    case 'eq': return String(v ?? '') === raw
    case 'neq': return String(v ?? '') !== raw
    case 'gt': return cmp(v, raw) > 0
    case 'gte': return cmp(v, raw) >= 0
    case 'lt': return cmp(v, raw) < 0
    case 'lte': return cmp(v, raw) <= 0
    case 'like': return like(v, raw, false)
    case 'ilike': return like(v, raw, true)
    case 'in': {
      const list = raw.replace(/^\(|\)$/g, '').split(',').map(s => s.replace(/^"|"$/g, ''))
      return list.includes(String(v ?? ''))
    }
    case 'is':
      if (raw === 'null') return v === null || v === undefined
      if (raw === 'true') return v === true
      if (raw === 'false') return v === false
      return null
    default: return null
  }
}

/** Matcht de rij alle filters? `strict` = onbekende filters tellen als "nee". */
export function matches(row: Row, params: URLSearchParams, strict: boolean): boolean {
  for (const [col, expr] of params) {
    if (META.has(col)) continue
    const r = test(row, col, expr)
    if (r === false) return false
    if (r === null && strict) return false
  }
  return true
}

export function sortRows(rows: Row[], params: URLSearchParams): Row[] {
  const order = params.get('order')
  if (!order) return rows
  const keys = order.split(',').map(part => {
    const [col, ...mods] = part.split('.')
    return { col, desc: mods.includes('desc') }
  })
  return [...rows].sort((a, b) => {
    for (const k of keys) {
      const av = a[k.col], bv = b[k.col]
      if (av === bv) continue
      const d = av === null || av === undefined ? 1 : bv === null || bv === undefined ? -1
        : cmp(av, String(bv))
      if (d !== 0) return k.desc ? -d : d
    }
    return 0
  })
}

export interface Write {
  method: 'POST' | 'PATCH' | 'DELETE'
  url: URL
  /** POST: de in te voegen rijen (met id); PATCH: de velden */
  rows?: Row[]
  patch?: Row
  /** upsert-kolommen (POST met merge-duplicates) */
  conflict?: string[]
}

/** Pas een wijziging toe op de rijen van één bewaard leesverzoek. */
export function applyWrite(entryUrl: URL, rows: Row[], w: Write): Row[] {
  const params = entryUrl.searchParams
  let out = rows
  if (w.method === 'POST' && w.rows) {
    for (const r of w.rows) {
      if (w.conflict?.length) {
        const i = out.findIndex(x => w.conflict!.every(c => String(x[c]) === String(r[c])))
        if (i >= 0) { out = out.map((x, j) => (j === i ? { ...x, ...r } : x)); continue }
      }
      if (matches(r, params, true)) out = [...out, r]
    }
  } else if (w.method === 'PATCH' && w.patch) {
    out = out.map(x => (matches(x, w.url.searchParams, true) ? { ...x, ...w.patch } : x))
    // een rij die door de wijziging niet meer bij dit verzoek hoort, valt eruit
    out = out.filter(x => matches(x, params, false))
  } else if (w.method === 'DELETE') {
    out = out.filter(x => !matches(x, w.url.searchParams, true))
  }
  return sortRows(out, params)
}

/** Vervang een tijdelijke id overal (ook als foreign key) door de echte. */
export function replaceId(rows: Row[], tempId: number, realId: unknown): Row[] {
  return rows.map(r => {
    let changed = false
    const n: Row = {}
    for (const [k, v] of Object.entries(r)) {
      if (v === tempId) { n[k] = realId; changed = true } else n[k] = v
    }
    return changed ? n : r
  })
}
