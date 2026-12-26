/** Kleine stukken tekst voor de coach, los van de database zodat ze te testen zijn. */
import { cardioDetails, cardioType, nlNum, type CardioEntry } from '@/lib/cardio'

export interface DayBest { top: number; reps: number; e1rm: number; bodyReps: number }
interface Day { date: string; best: DayBest }

export function dayBest(sets: { w: number; r: number }[], e1rm: (w: number, r: number) => number): DayBest {
  const b: DayBest = { top: 0, reps: 0, e1rm: 0, bodyReps: 0 }
  for (const { w, r } of sets) {
    if (w > b.top || (w === b.top && w > 0 && r > b.reps)) { b.top = w; b.reps = r }
    if (w > 0 && r > 0) b.e1rm = Math.max(b.e1rm, Math.round(e1rm(w, r)))
    if (w <= 0) b.bodyReps = Math.max(b.bodyReps, r)
  }
  return b
}

export function mergeDay(a: DayBest | undefined, b: DayBest): DayBest {
  if (!a) return b
  const heavy = b.top > a.top || (b.top === a.top && b.reps > a.reps) ? b : a
  return { top: heavy.top, reps: heavy.reps, e1rm: Math.max(a.e1rm, b.e1rm), bodyReps: Math.max(a.bodyReps, b.bodyReps) }
}

/** "80×5", of zonder gewicht "10 reps". */
export const setText = (s: { w: number; r: number }) => (s.w > 0 ? `${s.w}×${s.r}` : `${s.r} reps`)
const bestText = (b: DayBest) => (b.top > 0 ? `${b.top}kg×${b.reps}` : `${b.bodyReps} reps zonder gewicht`)

/** De laatste zes sessies van één oefening. */
export function progressLine(naam: string, days: Day[], short: (iso: string) => string): string {
  const recent = [...days].sort((a, b) => a.date.localeCompare(b.date)).slice(-6)
  const e1 = recent[recent.length - 1]?.best.e1rm
  return `${naam}: ${recent.map(d => `${bestText(d.best)} (${short(d.date)})`).join(' → ')}${e1 ? ` | e1RM ~${e1}kg` : ''}`
}

/** Record: zwaarste gewicht, of het meeste aantal reps als je het altijd zonder gewicht doet. */
export function recordLine(naam: string, days: Day[], short: (iso: string) => string): string | null {
  let best: Day | null = null
  for (const d of days) {
    const b = best?.best
    if (!b || d.best.top > b.top || (d.best.top === b.top && (b.top > 0 ? d.best.reps > b.reps : d.best.bodyReps > b.bodyReps))) best = d
  }
  if (!best || (best.best.top <= 0 && best.best.bodyReps <= 0)) return null
  return `${naam}: ${bestText(best.best)} (${short(best.date)})`
}

/** Cardio van de afgelopen weken: totaal en de laatste sessies. */
export function cardioLines(list: (Partial<CardioEntry> & { datum: string })[], short: (iso: string) => string): string | null {
  if (!list.length) return null
  const min = list.reduce((n, e) => n + (e.duur_min ?? 0), 0)
  const last = [...list].sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 8).map(e => {
    const extra = cardioDetails(e)
    return `${short(e.datum)}: ${cardioType(e.soort).naam}${e.duur_min ? ` ${e.duur_min} min` : ''}${extra ? ` (${extra})` : ''}`
  })
  return `CARDIO (laatste 4 weken): ${list.length} ${list.length === 1 ? 'sessie' : 'sessies'}${min ? `, ${min} minuten` : ''}.\n${last.join('\n')}`
}

/** Verloop van je lichaamsgewicht: begin, ongeveer een maand terug, en nu. */
export function weightLine(rows: { datum: string; gewicht: number | string }[], short: (iso: string) => string): string | null {
  const r = rows.map(x => ({ datum: x.datum, kg: Number(x.gewicht) })).filter(x => x.kg > 0).sort((a, b) => a.datum.localeCompare(b.datum))
  if (r.length < 2) return null
  const first = r[0], last = r[r.length - 1]
  const t = (iso: string) => Date.parse(iso) / 86_400_000
  const month = r.filter(x => x !== first && x !== last && t(last.datum) - t(x.datum) >= 25).pop()
  const diff = Math.round((last.kg - first.kg) * 10) / 10
  const pts = [first, ...(month ? [month] : []), last].map(x => `${nlNum(x.kg)}kg (${short(x.datum)})`).join(' → ')
  return `LICHAAMSGEWICHT: ${pts}. Verschil: ${diff > 0 ? '+' : ''}${nlNum(diff)}kg in ${Math.round(t(last.datum) - t(first.datum))} dagen.`
}
