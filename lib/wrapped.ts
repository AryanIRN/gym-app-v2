/**
 * TITAN Wrapped — het jaaroverzicht. Puur rekenwerk (geen Supabase), zodat
 * alles los te testen is; het ophalen zit in lib/wrappedData.ts.
 *
 * De logs komen binnen over de hele geschiedenis t/m het gekozen jaar
 * (chronologisch), zodat PR's in dat jaar tegen alles van daarvoor tellen.
 */
import { minutesByDay } from '@/lib/trainingTime'
import { favoriteCardio } from '@/lib/cardio'
import type { SetData } from '@/app/types'
import { nameKey } from '@/lib/logs'
import { isWarmupSet, toNumber } from '@/lib/stats'

export interface WrappedLog {
  oefening_naam: string
  datum: string
  created_at?: string | null
  sets_data: SetData[] | null
}
export interface WrappedSession { datum: string; duration_sec: number | null }
export interface WrappedCardio { datum: string; duur_min: number | null; soort?: string | null }

export type TimeOfDay = 'ochtend' | 'middag' | 'avond' | 'nacht'
export interface Comparison { emoji: string; count: number; label: string }
export interface Persona { id: string; title: string; text: string }

export interface WrappedStats {
  year: number
  days: number
  weeks: number
  /** weken die in dit jaar al verstreken zijn (tot vandaag, of 52/53 voor een afgesloten jaar) */
  weeksElapsed: number
  volume: number
  sets: number
  reps: number
  /** minuten met de sessietimer; null als er geen sessies zijn */
  minutes: number | null
  cardioDays: number
  cardioMinutes: number
  /** meest gedane cardio-apparaat (naam), null als onbekend */
  cardioTop: string | null
  exercises: number
  topExercise: { naam: string; sets: number; days: number } | null
  heaviest: { naam: string; weight: number; reps: number; datum: string } | null
  prs: number
  bestProgress: { naam: string; from: number; to: number } | null
  weekStreak: number
  months: number[]
  bestMonth: number | null
  topWeekday: number | null // 0 = maandag
  timeOfDay: TimeOfDay | null
  firstDay: string | null
  comparison: Comparison | null
  persona: Persona
}

export const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']
export const WEEKDAYS = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag']

const isFailed = (s: SetData) => s.status === 'failed' || s.status === 'fail'

function parse(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Maandag-gebaseerde weekindex, zodat opeenvolgende weken telbaar zijn. */
export function weekIndex(iso: string): number {
  const date = parse(iso)
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7))
  return Math.round(monday.getTime() / (7 * 86400000))
}

/**
 * Over welk jaar gaat Wrapped nu? In januari nog over het vorige jaar,
 * de rest van het jaar over het lopende jaar (tot nu toe).
 */
export function wrappedYear(now = new Date()): number {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()
}

/** Wrapped-seizoen: december en januari — dan staat de kaart op het startscherm. */
export function isWrappedSeason(now = new Date()): boolean {
  return now.getMonth() === 11 || now.getMonth() === 0
}

export function timeOfDayOf(hour: number): TimeOfDay {
  if (hour >= 5 && hour < 12) return 'ochtend'
  if (hour >= 12 && hour < 17) return 'middag'
  if (hour >= 17 && hour < 21) return 'avond'
  return 'nacht'
}

const THINGS: { kg: number; emoji: string; one: string; many: string }[] = [
  { kg: 150, emoji: '🛵', one: 'scooter', many: 'scooters' },
  { kg: 1_400, emoji: '🚗', one: 'auto', many: 'auto\'s' },
  { kg: 6_000, emoji: '🐘', one: 'olifant', many: 'olifanten' },
  { kg: 12_000, emoji: '🚌', one: 'bus', many: 'bussen' },
  { kg: 150_000, emoji: '🐋', one: 'blauwe vinvis', many: 'blauwe vinvissen' },
  { kg: 7_300_000, emoji: '🗼', one: 'Eiffeltoren', many: 'Eiffeltorens' },
]

/** Tonnage vertaald naar iets tastbaars: het grootste ding dat er minstens 1,5 keer in past. */
export function compareVolume(kg: number): Comparison | null {
  if (!(kg > 0)) return null
  let pick = THINGS[0]
  for (const t of THINGS) if (kg / t.kg >= 1.5) pick = t
  const raw = kg / pick.kg
  const count = raw < 10 ? Math.round(raw * 10) / 10 : Math.round(raw)
  return { emoji: pick.emoji, count, label: count === 1 ? pick.one : pick.many }
}

export function pickPersona(s: Omit<WrappedStats, 'persona' | 'comparison'>, shares: { night: number; morning: number; weekend: number; topExercise: number }): Persona {
  const perSession = s.days > 0 ? s.volume / s.days : 0
  if (s.days < 8) return { id: 'starter', title: 'De Starter', text: 'Elk monster begint ergens. Dit jaar heb je de basis gelegd, volgend jaar ga je los.' }
  if (s.weekStreak >= 20) return { id: 'machine', title: 'De Machine', text: `${s.weekStreak} weken op rij. Weer of geen weer, jij stond er.` }
  if (s.prs >= 15) return { id: 'prjager', title: 'De PR-jager', text: `${s.prs} records gesneuveld. Het rek is er bij jou nog lang niet uit.` }
  if (perSession >= 8_000) return { id: 'volume', title: 'Het Volumebeest', text: 'Sessies van gemiddeld meer dan 8 ton. De stang is bang voor je.' }
  if (shares.night >= 0.5) return { id: 'nacht', title: 'Het Nachtbeest', text: 'Als de rest op de bank ligt, sta jij onder de stang.' }
  if (shares.morning >= 0.5) return { id: 'ochtend', title: 'De Vroege Vogel', text: 'De dag is pas begonnen en jij hebt al getraind.' }
  if (shares.weekend >= 0.5) return { id: 'weekend', title: 'De Weekendkrijger', text: 'Doordeweeks overleven, in het weekend knallen.' }
  if (shares.topExercise >= 0.25 && s.topExercise) return { id: 'specialist', title: 'De Specialist', text: `${s.topExercise.naam} is jouw ding. Eén oefening, volle focus.` }
  if (s.weekStreak >= 8) return { id: 'machine', title: 'De Machine', text: `${s.weekStreak} weken op rij. Consistentie is jouw superkracht.` }
  if (s.exercises >= 20) return { id: 'allround', title: 'De Allrounder', text: `${s.exercises} verschillende oefeningen. Niets is jou te gek.` }
  return { id: 'grinder', title: 'De Doorzetter', text: 'Geen poespas, gewoon komen en werken. Zo word je sterk.' }
}

function weeksElapsedIn(year: number, now: Date): number {
  const start = new Date(year, 0, 1)
  const end = now.getFullYear() > year ? new Date(year, 11, 31) : now
  if (end < start) return 0
  return Math.max(1, Math.ceil(((end.getTime() - start.getTime()) / 86400000 + 1) / 7))
}

export function computeWrapped(
  year: number,
  logs: WrappedLog[],
  sessions: WrappedSession[] = [],
  cardio: WrappedCardio[] = [],
  now = new Date(),
): WrappedStats {
  const from = `${year}-01-01`, to = `${year}-12-31`
  const inYear = (d: string) => d >= from && d <= to

  const days = new Set<string>()
  const months = new Array(12).fill(0) as number[]
  const weekdayCount = new Array(7).fill(0) as number[]
  const todCount: Record<TimeOfDay, number> = { ochtend: 0, middag: 0, avond: 0, nacht: 0 }
  const exSets = new Map<string, { naam: string; sets: number; days: Set<string> }>()
  const baseline = new Map<string, number>()      // max vóór dit jaar
  const runMax = new Map<string, number>()        // lopende max (hele geschiedenis)
  const yearStart = new Map<string, number>()     // zwaarste set op de eerste dag in dit jaar
  const yearStartDay = new Map<string, string>()
  const yearMax = new Map<string, { naam: string; w: number }>()

  let volume = 0, sets = 0, reps = 0, prs = 0
  let heaviest: WrappedStats['heaviest'] = null
  const loggedDayHours = new Map<string, number>()

  for (const log of logs) {
    const key = nameKey(log.oefening_naam)
    const all = Array.isArray(log.sets_data) ? log.sets_data : []
    // alleen echte werksets: geen warm-up, niet mislukt, en met reps
    const counted = all.filter(s => !isWarmupSet(s) && !isFailed(s) && toNumber(s.reps) > 0)
    const top = counted.reduce((m, s) => Math.max(m, toNumber(s.gewicht)), 0)

    if (!inYear(log.datum)) {
      if (log.datum < from && top > 0) {
        baseline.set(key, Math.max(baseline.get(key) ?? 0, top))
        runMax.set(key, Math.max(runMax.get(key) ?? 0, top))
      }
      continue
    }

    if (counted.length === 0) continue

    days.add(log.datum)
    if (log.created_at && !loggedDayHours.has(log.datum)) {
      const h = new Date(log.created_at).getHours()
      if (Number.isFinite(h)) loggedDayHours.set(log.datum, h)
    }

    const ex = exSets.get(key) ?? { naam: log.oefening_naam.trim(), sets: 0, days: new Set<string>() }
    ex.naam = log.oefening_naam.trim() // laatste schrijfwijze wint
    ex.sets += counted.length
    ex.days.add(log.datum)
    exSets.set(key, ex)

    for (const s of counted) {
      const w = toNumber(s.gewicht), r = toNumber(s.reps)
      volume += w * r
      reps += r
      sets++
      if (w > 0 && (!heaviest || w > heaviest.weight || (w === heaviest.weight && r > heaviest.reps))) {
        heaviest = { naam: log.oefening_naam.trim(), weight: w, reps: r, datum: log.datum }
      }
    }

    if (top > 0) {
      const prev = runMax.get(key) ?? 0
      if (prev > 0 && top > prev) prs++
      if (top > prev) runMax.set(key, top)
      if (!yearStartDay.has(key)) { yearStartDay.set(key, log.datum); yearStart.set(key, top) }
      else if (yearStartDay.get(key) === log.datum) yearStart.set(key, Math.max(yearStart.get(key) ?? 0, top))
      const ym = yearMax.get(key)
      if (!ym || top > ym.w) yearMax.set(key, { naam: log.oefening_naam.trim(), w: top })
    }
  }

  // maanden, weekdagen, weken
  const weekSet = new Set<number>()
  let weekendDays = 0
  for (const d of days) {
    const date = parse(d)
    months[date.getMonth()]++
    const dow = (date.getDay() + 6) % 7
    weekdayCount[dow]++
    if (dow >= 5) weekendDays++
    weekSet.add(weekIndex(d))
  }
  for (const h of loggedDayHours.values()) todCount[timeOfDayOf(h)]++

  const weeks = [...weekSet].sort((a, b) => a - b)
  let weekStreak = 0, run = 0
  for (let i = 0; i < weeks.length; i++) {
    run = i > 0 && weeks[i] === weeks[i - 1] + 1 ? run + 1 : 1
    weekStreak = Math.max(weekStreak, run)
  }

  let topExercise: WrappedStats['topExercise'] = null
  for (const ex of exSets.values()) {
    if (ex.sets > 0 && (!topExercise || ex.sets > topExercise.sets)) topExercise = { naam: ex.naam, sets: ex.sets, days: ex.days.size }
  }

  let bestProgress: WrappedStats['bestProgress'] = null
  for (const [key, ym] of yearMax) {
    const start = (baseline.get(key) ?? 0) > 0 ? baseline.get(key)! : (yearStart.get(key) ?? 0)
    const jump = ym.w - start
    if (start > 0 && jump > 0 && (!bestProgress || jump > bestProgress.to - bestProgress.from)) {
      bestProgress = { naam: ym.naam, from: start, to: ym.w }
    }
  }

  const maxIdx = (arr: number[]) => {
    let best = -1
    arr.forEach((v, i) => { if (v > 0 && (best < 0 || v > arr[best])) best = i })
    return best < 0 ? null : best
  }

  const tods = Object.entries(todCount) as [TimeOfDay, number][]
  const todTotal = tods.reduce((s, [, n]) => s + n, 0)
  const timeOfDay = todTotal > 0 ? tods.reduce((a, b) => (b[1] > a[1] ? b : a))[0] : null

  const perDay = [...minutesByDay(sessions.filter(s => inYear(s.datum)), logs.filter(l => inYear(l.datum))).values()]
  const minutes = perDay.length ? perDay.reduce((s, m) => s + m, 0) : null
  const yearCardio = cardio.filter(c => inYear(c.datum))

  const sortedDays = [...days].sort()
  const base = {
    year,
    days: days.size,
    weeks: weekSet.size,
    weeksElapsed: weeksElapsedIn(year, now),
    volume: Math.round(volume),
    sets,
    reps: Math.round(reps),
    minutes,
    cardioDays: new Set(yearCardio.map(c => c.datum)).size,
    cardioMinutes: yearCardio.reduce((s, c) => s + (c.duur_min ?? 0), 0),
    cardioTop: yearCardio.some(c => c.soort) ? favoriteCardio(yearCardio)?.naam ?? null : null,
    exercises: exSets.size,
    topExercise,
    heaviest,
    prs,
    bestProgress,
    weekStreak,
    months,
    bestMonth: maxIdx(months),
    topWeekday: maxIdx(weekdayCount),
    timeOfDay,
    firstDay: sortedDays[0] ?? null,
  }
  const persona = pickPersona(base, {
    night: todTotal ? todCount.nacht / todTotal : 0,
    morning: todTotal ? todCount.ochtend / todTotal : 0,
    weekend: days.size ? weekendDays / days.size : 0,
    topExercise: sets && topExercise ? topExercise.sets / sets : 0,
  })
  return { ...base, comparison: compareVolume(volume), persona }
}

/* ── vrienden ─────────────────────────────────────────────────────────── */

export interface PeerRow { username: string; datum: string; sets_data: SetData[] | null }
export interface PeerEntry { name: string; days: number; volume: number; me: boolean }

/**
 * Ranglijst met je vrienden over het jaar, op trainingsdagen (gelijk: volume).
 * Je eigen regel komt uit je eigen stats, zodat de getallen overal kloppen.
 */
export function rankPeers(year: number, rows: PeerRow[], me: string, mine: { days: number; volume: number }): PeerEntry[] {
  const from = `${year}-01-01`, to = `${year}-12-31`
  const days = new Map<string, Set<string>>()
  const vol = new Map<string, number>()
  for (const r of rows) {
    if (r.username === me || r.datum < from || r.datum > to) continue
    const work = (Array.isArray(r.sets_data) ? r.sets_data : []).filter(s => !isWarmupSet(s) && !isFailed(s))
    const v = work.reduce((sum, s) => sum + toNumber(s.gewicht) * toNumber(s.reps), 0)
    if (!work.some(s => toNumber(s.reps) > 0)) continue
    const set = days.get(r.username) ?? new Set<string>()
    set.add(r.datum)
    days.set(r.username, set)
    vol.set(r.username, (vol.get(r.username) ?? 0) + v)
  }
  const list: PeerEntry[] = [...days.entries()].map(([name, s]) => ({ name, days: s.size, volume: Math.round(vol.get(name) ?? 0), me: false }))
  list.push({ name: me, days: mine.days, volume: mine.volume, me: true })
  return list.sort((a, b) => b.days - a.days || b.volume - a.volume)
}

/* ── openen ───────────────────────────────────────────────────────────── */

export const WRAPPED_EVENT = 'titan-open-wrapped'
export const WRAPPED_SEEN_KEY = 'titan_wrapped_seen'

/** Opent Wrapped (WrappedHost luistert). */
export function openWrapped(): void {
  window.dispatchEvent(new Event(WRAPPED_EVENT))
}
