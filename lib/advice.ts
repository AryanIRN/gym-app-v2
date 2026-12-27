/**
 * Wat doe je vandaag? Eén voorstel per oefening, uit je vorige keer en hoe die
 * voelde. En over langere tijd: waar sta je stil, en wat kun je daaraan doen.
 */
import type { SetData } from '@/app/types'
import type { Intensity } from '@/lib/intensity'
import type { EditableSet, GhostSet } from '@/lib/setRows'
import { isFailedAttempt, toNumber, workSets, estimate1RM } from '@/lib/stats'
import { nl } from '@/lib/format'

export interface PastSession { datum: string; sets_data: SetData[] | null; intensity: Intensity | null }

export interface Advice {
  /** gewicht van je werksets vorige keer; die rijen krijgen het voorstel */
  from: number
  weight: number
  reps: number
  title: string
  why: string
}

const DAY = 86_400_000
const days = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY)

const work = (sets: SetData[] | null) =>
  workSets(Array.isArray(sets) ? sets : []).filter(s => !isFailedAttempt(s) && toNumber(s.reps) > 0)
    .map(s => ({ w: toNumber(s.gewicht), r: toNumber(s.reps) }))

/**
 * Kleinste stap die je op deze oefening echt gebruikt (schijf, dumbbell of pin).
 * Kijkt naar je zwaarste gewicht per training: een back-off set van 5 kg minder
 * zegt niets over hoe je zwaarder wordt.
 */
export function weightStep(history: PastSession[]): number {
  const tops = history.map(h => Math.max(0, ...work(h.sets_data).map(s => s.w)))
  const seen = [...new Set(tops.filter(w => w > 0))].sort((a, b) => a - b)
  const diffs = seen.slice(1).map((w, i) => Math.round((w - seen[i]) * 100) / 100).filter(d => d >= 1)
  return diffs.length ? Math.min(5, Math.min(...diffs)) : 2.5
}

const roundTo = (w: number, step: number) => Math.round(w / step) * step
/** Vanaf dit aantal reps mag er gewicht bij: 5, 8, 12 of 15. */
const ceiling = (r: number) => (r <= 5 ? 5 : r <= 8 ? 8 : r <= 12 ? 12 : 15)

/** `history` is nieuw → oud, van vóór vandaag. */
export function adviceFor(history: PastSession[], today: string): Advice | null {
  const last = history[0]
  if (!last) return null
  const sets = work(last.sets_data)
  const W = Math.max(0, ...sets.map(s => s.w))
  const top = sets.filter(s => s.w === W)
  if (!top.length) return null
  const reps = Math.min(...top.map(s => s.r))
  const at = (weight: number, r: number, why: string): Advice => ({
    from: W, weight, reps: r, why, title: W > 0 ? `${nl(weight)} kg × ${r}` : `${r} reps`,
  })

  const gap = days(last.datum, today)
  if (W > 0 && gap > 28) {
    const light = roundTo(W * 0.9, 2.5)
    if (light > 0 && light < W) return at(light, reps, `${Math.round(gap / 7)} weken geleden. Begin iets lichter.`)
  }
  if (last.intensity === 'failed') return at(W, reps, 'Vorige keer lukte het net niet. Nog een keer.')
  if (W <= 0) return at(0, reps + 1, last.intensity === 'easy' ? 'Vorige keer ging makkelijk.' : 'Eén rep meer dan vorige keer.')

  const step = weightStep(history)
  const tooBig = step / W > 0.1 // van 10 naar 12 kg is een grote sprong: eerst meer reps
  if (last.intensity === 'easy') {
    return tooBig && reps < 15 ? at(W, reps + 2, 'Vorige keer ging makkelijk. Eerst meer reps.') : at(W + step, reps, 'Vorige keer ging makkelijk.')
  }
  if (last.intensity === 'fail') return at(W, reps + 1, 'Vorige keer tot falen. Zelfde gewicht, één rep meer.')
  if (reps < ceiling(reps) || (tooBig && reps < 15)) return at(W, reps + 1, 'Zelfde gewicht, één rep meer.')
  // klaar voor meer gewicht; bij hogere reps mag je er een paar inleveren
  const back = reps <= 5 ? 0 : reps <= 8 ? 2 : 3
  return at(W + step, reps - back, last.intensity === 'solid' ? `Vorige keer ging ${nl(W)} × ${reps} goed.` : `${nl(W)} × ${reps} heb je gehaald.`)
}

const isMain = (s: EditableSet, w: number) => !s.done && s.gewicht === '' && s.reps === '' && s.ghost?.gewicht === w && !['warmup', 'opwarmset', 'backoff', 'dropset'].includes(s.type ?? '')

/** Zet het voorstel in grijs in je werksets; wat je al invulde of afvinkte blijft staan. */
export const applyAdvice = (sets: EditableSet[], a: Advice): EditableSet[] =>
  sets.map(s => (s.ghost && !s.ghost.was && isMain(s, a.from) ? { ...s, ghost: { ...s.ghost, gewicht: a.weight, reps: a.reps, was: s.ghost } } : s))

export const undoAdvice = (sets: EditableSet[]): EditableSet[] =>
  sets.map(s => (s.ghost?.was && !s.done ? { ...s, ghost: s.ghost.was as GhostSet } : s))

export const adviceState = (sets: EditableSet[], a: Advice): 'open' | 'applied' | 'gone' =>
  sets.some(s => s.ghost?.was && !s.done) ? 'applied' : sets.some(s => !s.ghost?.was && isMain(s, a.from)) ? 'open' : 'gone'

/* ── stilstand ───────────────────────────────────────────────────────── */

export interface Plateau { naam: string; best: { w: number; r: number; date: string }; weeks: number; sessions: number; tip: string }

/** `sessions` oud → nieuw. Stilstand: 6 weken of langer geen betere set, en nu nog steeds eronder. */
export function plateauOf(naam: string, sessions: PastSession[], today: string): Plateau | null {
  const rows = sessions.flatMap(s => {
    const top = work(s.sets_data).filter(x => x.w > 0).map(x => ({ ...x, e: estimate1RM(x.w, x.r) })).sort((a, b) => b.e - a.e)[0]
    return top ? [{ ...top, date: s.datum, intensity: s.intensity }] : []
  })
  if (rows.length < 8 || days(rows[rows.length - 1].date, today) > 21) return null
  const best = rows.reduce((a, b) => (b.e > a.e ? b : a))
  const age = days(best.date, today)
  const recent = rows.slice(-4)
  const avg = recent.reduce((n, r) => n + r.e, 0) / recent.length
  const since = rows.filter(r => r.date > best.date).length
  if (age < 42 || since < 5 || avg > best.e * 0.97) return null

  const hard = recent.filter(r => r.intensity === 'fail' || r.intensity === 'failed').length
  const reps = recent.reduce((n, r) => n + r.r, 0) / recent.length
  const now = recent[recent.length - 1]
  const light = roundTo(now.w * 0.85, 2.5)
  const tip = hard >= 2 ? `Je gaat vaak tot falen. Neem een week rustig aan met ${nl(light)} kg.`
    : reps <= 6 ? `Doe een paar weken 8 tot 10 reps met ${nl(light)} kg.`
    : `Ga zwaarder: ${nl(roundTo(best.e * 0.85, 2.5))} kg voor 4 tot 6 reps.`
  return { naam, best: { w: best.w, r: best.r, date: best.date }, weeks: Math.round(age / 7), sessions: rows.length, tip }
}
