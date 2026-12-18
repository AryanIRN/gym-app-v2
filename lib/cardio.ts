/**
 * Cardio-soorten: welk apparaat, welke velden dat apparaat heeft, en hoe je
 * een sessie in één regel samenvat. Eén rij in `cardio_logs` = één sessie;
 * op een dag kunnen er meerdere zijn.
 */

export type CardioSoort = 'loopband' | 'stairmaster' | 'fiets' | 'crosstrainer' | 'roeien'
export type CardioField = 'duur_min' | 'snelheid' | 'incline' | 'niveau' | 'afstand_km' | 'meters'

export interface CardioEntry {
  id: number
  soort: CardioSoort
  duur_min: number | null
  snelheid: number | null
  incline: number | null
  niveau: number | null
  afstand_km: number | null
}

export interface FieldDef {
  key: CardioField
  label: string
  /** korte eenheid achter het getal in de samenvatting */
  unit: string
  decimal: boolean
  min: number
  max: number
}

const F: Record<CardioField, FieldDef> = {
  duur_min:   { key: 'duur_min',   label: 'Minuten',  unit: 'min',  decimal: false, min: 1, max: 600 },
  snelheid:   { key: 'snelheid',   label: 'Km/u',     unit: 'km/u', decimal: true,  min: 0, max: 30 },
  incline:    { key: 'incline',    label: 'Helling',  unit: '%',    decimal: true,  min: 0, max: 40 },
  niveau:     { key: 'niveau',     label: 'Niveau',   unit: '',     decimal: false, min: 0, max: 100 },
  afstand_km: { key: 'afstand_km', label: 'Km',       unit: 'km',   decimal: true,  min: 0, max: 300 },
  meters:     { key: 'meters',     label: 'Meter',    unit: 'm',    decimal: false, min: 0, max: 100000 },
}

export interface CardioType {
  id: CardioSoort
  naam: string
  icon: string
  fields: FieldDef[]
}

export const CARDIO_TYPES: CardioType[] = [
  { id: 'loopband', naam: 'Loopband', icon: 'treadmill', fields: [F.duur_min, F.snelheid, F.incline] },
  { id: 'stairmaster', naam: 'Stairmaster', icon: 'stairs', fields: [F.duur_min, F.niveau] },
  { id: 'fiets', naam: 'Fiets', icon: 'bike', fields: [F.duur_min, { ...F.niveau, label: 'Weerstand' }, F.afstand_km] },
  { id: 'crosstrainer', naam: 'Crosstrainer', icon: 'elliptical', fields: [F.duur_min, { ...F.niveau, label: 'Weerstand' }] },
  { id: 'roeien', naam: 'Roeimachine', icon: 'rower', fields: [F.duur_min, F.meters, { ...F.niveau, label: 'Weerstand', max: 10 }] },
]

export const QUICK_MINUTES = [10, 15, 20, 30, 45]

export function cardioType(soort: string | null | undefined): CardioType {
  return CARDIO_TYPES.find(t => t.id === soort) ?? CARDIO_TYPES[0]
}

/** Getal zoals Nederlanders het lezen: 5,5 en geen overbodige nullen. */
export function nlNum(n: number, digits = 1): string {
  const r = Math.round(n * 10 ** digits) / 10 ** digits
  return String(r).replace('.', ',')
}

/** Waarde van een veld uit een opgeslagen sessie (meters komen uit afstand_km). */
export function fieldValue(e: Partial<CardioEntry>, key: CardioField): number | null {
  if (key === 'meters') return e.afstand_km != null ? Math.round(e.afstand_km * 1000) : null
  const v = e[key]
  return v == null ? null : Number(v)
}

/** Invoer ('5,5', '', 'abc') → getal, null (leeg) of 'fout'. */
export function parseField(raw: string, def: FieldDef): number | null | 'fout' {
  const s = raw.trim().replace(',', '.')
  if (s === '') return null
  if (!/^\d+(\.\d+)?$/.test(s)) return 'fout'
  const n = Number(s)
  if (!def.decimal && !Number.isInteger(n)) return 'fout'
  if (n < def.min || n > def.max) return 'fout'
  return n
}

export type CardioDraft = Partial<Record<CardioField, string>>

/**
 * Formulier → kolommen voor `cardio_logs`. Velden die niet bij de soort horen
 * worden leeg gemaakt (zo blijft er geen helling van de loopband hangen als je
 * hem omzet naar fiets). Geeft de velden met een fout terug als dat zo is.
 */
export function draftToRow(soort: CardioSoort, draft: CardioDraft):
  { row: Omit<CardioEntry, 'id'>; errors: [] } | { row: null; errors: CardioField[] } {
  const row: Omit<CardioEntry, 'id'> = { soort, duur_min: null, snelheid: null, incline: null, niveau: null, afstand_km: null }
  const errors: CardioField[] = []
  for (const def of cardioType(soort).fields) {
    const v = parseField(draft[def.key] ?? '', def)
    if (v === 'fout') { errors.push(def.key); continue }
    if (def.key === 'meters') row.afstand_km = v == null ? null : v / 1000
    else row[def.key] = v
  }
  return errors.length ? { row: null, errors } : { row, errors: [] }
}

/** Opgeslagen sessie → formulier. */
export function entryToDraft(e: Partial<CardioEntry>): CardioDraft {
  const d: CardioDraft = {}
  for (const def of cardioType(e.soort).fields) {
    const v = fieldValue(e, def.key)
    if (v != null) d[def.key] = String(v).replace('.', ',')
  }
  return d
}

/** Afgeleid getal: afstand op de loopband, tempo op de roeimachine. */
export function cardioExtra(e: Partial<CardioEntry>): string | null {
  const min = e.duur_min ?? 0
  if (e.soort === 'loopband' && e.snelheid && min) return `≈ ${nlNum((e.snelheid * min) / 60)} km`
  if (e.soort === 'roeien' && e.afstand_km && min) {
    const sec = Math.round((min * 60) / (e.afstand_km * 2)) // per 500 m
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} /500m`
  }
  return null
}

/** Details zonder de duur: "5,5 km/u · 12% · ≈ 1,8 km" of "Niveau 8". */
export function cardioDetails(e: Partial<CardioEntry>): string {
  const parts: string[] = []
  for (const def of cardioType(e.soort).fields) {
    if (def.key === 'duur_min') continue
    const v = fieldValue(e, def.key)
    if (!v) continue
    if (def.key === 'niveau') parts.push(`${def.label} ${nlNum(v)}`)
    else if (def.key === 'incline') parts.push(`${nlNum(v)}%`)
    else if (def.key === 'meters') parts.push(`${v.toLocaleString('nl-NL')} m`)
    else parts.push(`${nlNum(v)} ${def.unit}`)
  }
  const extra = cardioExtra(e)
  if (extra) parts.push(extra)
  return parts.join(' · ')
}

/** Uitleg bij een fout veld: "Meter: een getal van 0 t/m 100.000". */
export function fieldHint(def: FieldDef): string {
  const n = (x: number) => x.toLocaleString('nl-NL')
  return `${def.label}: ${def.decimal ? 'een getal' : 'een heel getal'} van ${n(def.min)} t/m ${n(def.max)}`
}

/** Kop boven de kaart: "2 sessies · 35 min". */
export function dayTotals(list: Partial<CardioEntry>[]): string {
  if (!list.length) return ''
  const min = list.reduce((s, e) => s + (e.duur_min ?? 0), 0)
  const sessies = list.length === 1 ? cardioType(list[0].soort).naam : `${list.length} sessies`
  return min ? `${sessies} · ${min} min` : sessies
}

/** Meest gedane soort (op minuten, anders op aantal). Null als er niks is. */
export function favoriteCardio(list: { soort?: string | null; duur_min?: number | null }[]): CardioType | null {
  if (!list.length) return null
  const score = new Map<string, number>()
  for (const e of list) {
    const s = cardioType(e.soort).id
    score.set(s, (score.get(s) ?? 0) + 1 + (e.duur_min ?? 0) * 1000)
  }
  const best = [...score.entries()].sort((a, b) => b[1] - a[1])[0][0]
  return cardioType(best)
}

/** Vorige keer per soort: de nieuwste sessie van elke soort (lijst nieuwste eerst). */
export function lastPerType<T extends { soort?: string | null }>(newestFirst: T[]): Partial<Record<CardioSoort, T>> {
  const out: Partial<Record<CardioSoort, T>> = {}
  for (const e of newestFirst) {
    const s = cardioType(e.soort).id
    if (!out[s]) out[s] = e
  }
  return out
}
