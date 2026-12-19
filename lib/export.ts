/**
 * Export van alle trainingen, bedoeld om aan een AI (Gemini, ChatGPT, Claude)
 * te geven voor analyse, of om in een spreadsheet te openen.
 *
 *  - Markdown: uitleg + samenvatting per oefening + lichaamsgewicht + cardio +
 *    elke training per dag met alle sets. Getallen met een punt als decimaal
 *    (102.5), zodat een AI ze eenduidig leest.
 *  - CSV: één regel per set.
 */
import { cardioDetails, cardioType, type CardioEntry } from '@/lib/cardio'
import { supabase } from '@/lib/supabase'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { estimate1RM, toNumber } from '@/lib/stats'
import { toLocalDateString } from '@/lib/date'
import type { SetData } from '@/app/types'

export type Period = 'all' | '12m' | '3m'
export type ExportFormat = 'markdown' | 'csv'

interface LogRow { datum: string; oefening_naam: string; categorie: string | null; notitie: string | null; sets_data: SetData[] | null; created_at?: string }
interface WeightRow { datum: string; gewicht: number | string }
type CardioRow = Omit<CardioEntry, 'id'> & { datum: string }
interface SessionRow { datum: string; started_at: string; ended_at: string }

export interface ExportData {
  user: string
  period: Period
  since: string | null
  logs: LogRow[]
  weights: WeightRow[]
  cardio: CardioRow[]
  sessions: SessionRow[]
  weeklyGoal: number | null
}

const INTENSITY: Record<string, string> = { easy: 'makkelijk', solid: 'goed', fail: 'tot falen', failed: 'mislukt' }
const DAYS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']

function sinceFor(period: Period): string | null {
  if (period === 'all') return null
  const d = new Date()
  d.setMonth(d.getMonth() - (period === '12m' ? 12 : 3))
  return toLocalDateString(d)
}

export function parseNote(raw: string | null | undefined): { text: string; intensity: string | null } {
  if (!raw) return { text: '', intensity: null }
  const intensity =
    raw.includes('[FAILED]') ? 'failed'
    : raw.includes('[EASY]') ? 'easy'
    : raw.includes('[SOLID]') || raw.includes('[SUCCESS]') ? 'solid'
    : raw.includes('[FAIL]') ? 'fail'
    : null
  const text = raw.replace(/\[(EASY|SOLID|FAIL|FAILED|WORK|WAR_ROOM|SUCCESS|TITAN_PROTOCOL)\]/g, '').replace(/\s+/g, ' ').trim()
  return { text, intensity }
}

const n = (v: unknown) => { const x = toNumber(v as string | number); return Math.round(x * 100) / 100 }
const isWarm = (s: SetData) => s.type === 'warmup' || s.type === 'opwarmset'
const usable = (s: SetData) => !s.pending && (n(s.gewicht) > 0 || n(s.reps) > 0)

/** Haalt alles op wat in de export gaat. */
export async function loadExportData(user: string, period: Period): Promise<ExportData> {
  const since = sinceFor(period)
  const byUser = (table: string, cols: string) => {
    let q = supabase.from(table).select(cols).eq('username', user).order('datum')
    if (since) q = q.gte('datum', since)
    return q
  }
  const [logs, weights, cardio, sessions, bio] = await Promise.all([
    fetchAllLogs<LogRow>(user, 'datum, oefening_naam, categorie, notitie, sets_data, created_at', since ? q => q.gte('datum', since) : undefined),
    byUser('bodyweight_logs', 'datum, gewicht'),
    byUser('cardio_logs', 'datum, soort, duur_min, snelheid, incline, niveau, afstand_km'),
    byUser('workout_sessions', 'datum, started_at, ended_at'),
    supabase.from('user_bio').select('weekly_goal').eq('username', user).maybeSingle(),
  ])
  return {
    user, period, since,
    logs: logs.filter(l => Array.isArray(l.sets_data) && l.sets_data.some(usable)),
    weights: (weights.data ?? []) as unknown as WeightRow[],
    cardio: ((cardio.data ?? []) as unknown as CardioRow[]).filter(c => (c.duur_min ?? 0) > 0),
    sessions: (sessions.data ?? []) as unknown as SessionRow[],
    weeklyGoal: (bio.data as { weekly_goal?: number } | null)?.weekly_goal ?? null,
  }
}

function setText(s: SetData): string {
  const w = n(s.gewicht), r = n(s.reps)
  const base = s.type === 'pr' ? `${w}kg PR-poging ${s.status === 'failed' ? 'mislukt' : 'gelukt'}` : w > 0 ? `${w}×${r}` : `lichaamsgewicht×${r}`
  const tag = isWarm(s) ? ' (opwarm)' : s.type === 'backoff' ? ' (back-off)' : s.type === 'dropset' ? ' (dropset)' : ''
  return base + tag
}

export function summary(d: ExportData) {
  const days = new Set(d.logs.map(l => l.datum))
  const sets = d.logs.reduce((a, l) => a + (l.sets_data ?? []).filter(usable).length, 0)
  return { days: days.size, exercises: new Set(d.logs.map(l => nameKey(l.oefening_naam))).size, logs: d.logs.length, sets }
}

export function toMarkdown(d: ExportData): string {
  const s = summary(d)
  const out: string[] = []
  const periodTxt = d.since ? `vanaf ${d.since}` : 'volledige geschiedenis'
  out.push(`# TITAN trainingsexport — ${d.user}`)
  out.push('')
  out.push(`Geëxporteerd op ${toLocalDateString()} · ${periodTxt} · ${s.days} trainingsdagen · ${s.exercises} oefeningen · ${s.sets} sets${d.weeklyGoal ? ` · weekdoel ${d.weeklyGoal} sessies` : ''}.`)
  out.push('')
  out.push('**Leeswijzer:** gewicht in kg, decimalen met een punt. Een set is `gewicht×reps`. "(opwarm)" = opwarmset (telt niet mee voor records). Intensiteit per oefening: makkelijk / goed / tot falen / mislukt. Geschatte 1RM volgens Epley. Lichaamsgewicht-oefeningen (bv. pull-ups) staan met 0 kg of extra gewicht.')
  out.push('')

  // samenvatting per oefening
  type Agg = { naam: string; cat: string; sessions: Set<string>; first: string; last: string; best: { w: number; r: number; datum: string }; maxReps: number; e1rm: number; e1rmFirst: number; e1rmLast: number }
  const agg = new Map<string, Agg>()
  for (const l of d.logs) {
    const k = nameKey(l.oefening_naam)
    const work = (l.sets_data ?? []).filter(x => usable(x) && !isWarm(x) && x.status !== 'failed')
    const top = work.reduce((m, x) => (n(x.gewicht) > m.w ? { w: n(x.gewicht), r: n(x.reps) } : m), { w: 0, r: 0 })
    const e1 = work.reduce((m, x) => Math.max(m, estimate1RM(n(x.gewicht), n(x.reps)) || 0), 0)
    const a = agg.get(k) ?? { naam: l.oefening_naam, cat: l.categorie || '—', sessions: new Set<string>(), first: l.datum, last: l.datum, best: { w: 0, r: 0, datum: l.datum }, maxReps: 0, e1rm: 0, e1rmFirst: e1, e1rmLast: e1 }
    a.sessions.add(l.datum)
    if (l.datum < a.first) { a.first = l.datum; a.e1rmFirst = e1 }
    if (l.datum >= a.last) { a.last = l.datum; if (e1) a.e1rmLast = e1 }
    if (top.w > a.best.w) a.best = { ...top, datum: l.datum }
    a.maxReps = Math.max(a.maxReps, ...work.map(x => n(x.reps)), 0)
    a.e1rm = Math.max(a.e1rm, e1)
    agg.set(k, a)
  }
  out.push('## Samenvatting per oefening')
  out.push('')
  out.push('| Oefening | Categorie | Sessies | Eerste | Laatste | Beste set (datum) | Beste e1RM | e1RM eerste → laatste |')
  out.push('|---|---|---|---|---|---|---|---|')
  for (const a of [...agg.values()].sort((x, y) => y.sessions.size - x.sessions.size)) {
    // lichaamsgewicht-oefeningen (0 kg): het hoogste aantal reps telt
    const best = a.best.w > 0 ? `${a.best.w}×${a.best.r} (${a.best.datum})` : a.maxReps > 0 ? `lichaamsgewicht × ${a.maxReps}` : '—'
    const trend = a.e1rmFirst && a.e1rmLast ? `${Math.round(a.e1rmFirst)} → ${Math.round(a.e1rmLast)}` : '—'
    out.push(`| ${a.naam} | ${a.cat} | ${a.sessions.size} | ${a.first} | ${a.last} | ${best} | ${a.e1rm ? Math.round(a.e1rm) : '—'} | ${trend} |`)
  }
  out.push('')

  if (d.weights.length) {
    out.push('## Lichaamsgewicht')
    out.push('')
    out.push(d.weights.map(w => `${w.datum}: ${n(w.gewicht)} kg`).join(' · '))
    out.push('')
  }
  if (d.cardio.length) {
    out.push('## Cardio')
    out.push('')
    for (const c of d.cardio) {
      const det = cardioDetails(c)
      out.push(`- ${c.datum}: ${cardioType(c.soort).naam}, ${c.duur_min ?? 0} min${det ? ` (${det})` : ''}`)
    }
    out.push('')
  }

  // trainingen per dag
  const minutes = new Map<string, number>()
  for (const x of d.sessions) minutes.set(x.datum, (minutes.get(x.datum) ?? 0) + Math.max(0, (Date.parse(x.ended_at) - Date.parse(x.started_at)) / 60000))
  const byDay = new Map<string, LogRow[]>()
  for (const l of d.logs) byDay.set(l.datum, [...(byDay.get(l.datum) ?? []), l])
  out.push('## Trainingen')
  out.push('')
  for (const [datum, logs] of [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const dow = DAYS[new Date(datum + 'T12:00:00').getDay()]
    const min = minutes.get(datum)
    out.push(`### ${datum} (${dow})${min ? ` · ${Math.round(min)} min` : ''}`)
    for (const l of logs.sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))) {
      const { text, intensity } = parseNote(l.notitie)
      const sets = (l.sets_data ?? []).filter(usable).map(setText).join(', ')
      const extra = [intensity ? INTENSITY[intensity] : '', text ? `"${text}"` : ''].filter(Boolean).join(' · ')
      out.push(`- ${l.oefening_naam}: ${sets}${extra ? ` — ${extra}` : ''}`)
    }
    out.push('')
  }
  return out.join('\n')
}

const csvCell = (v: unknown) => {
  let s = v === null || v === undefined ? '' : String(v)
  // tekst die met = + - @ begint, voert Excel/Sheets uit als formule: neutraliseren
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(d: ExportData): string {
  const rows: unknown[][] = [['datum', 'oefening', 'categorie', 'set', 'gewicht_kg', 'reps', 'type', 'status', 'geschatte_1rm', 'intensiteit', 'notitie']]
  for (const l of [...d.logs].sort((a, b) => (a.datum + (a.created_at ?? '')).localeCompare(b.datum + (b.created_at ?? '')))) {
    const { text, intensity } = parseNote(l.notitie)
    ;(l.sets_data ?? []).filter(usable).forEach((s, i) => {
      const w = n(s.gewicht), r = n(s.reps)
      rows.push([l.datum, l.oefening_naam, l.categorie ?? '', i + 1, w, r, isWarm(s) ? 'opwarm' : s.type || 'werk', s.status ?? '', isWarm(s) ? '' : Math.round(estimate1RM(w, r) || 0) || '', intensity ? INTENSITY[intensity] : '', text])
    })
  }
  return rows.map(r => r.map(csvCell).join(',')).join('\n')
}

/** Kant-en-klare vraag om met de export mee te plakken. */
export const AI_PROMPT =
  'Hieronder staat mijn volledige trainingslog uit mijn gym-app. Analyseer mijn progressie per oefening, ' +
  'wijs zwakke punten en stagnatie aan, kijk of mijn volume en frequentie per spiergroep in balans zijn, ' +
  'en geef concrete aanbevelingen voor de komende 8 weken.'
