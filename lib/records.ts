/**
 * Wat is een record? Met gewicht telt het zwaarste gewicht. Doe je een oefening
 * zonder gewicht (pull-ups, dips, push-ups), dan telt je hoogste aantal reps.
 * Een eerste keer is een startpunt, geen record.
 */
import type { SetData } from '@/app/types'
import { estimate1RM, isFailedAttempt, toNumber, workSets } from '@/lib/stats'

export interface Best {
  /** zwaarste geslaagde werkset (0 = nog nooit met gewicht) */
  weight: number
  /** reps bij dat gewicht */
  reps: number
  /** meeste reps in één set zonder gewicht */
  bodyReps: number
  /** sterkste set: hoogste geschatte 1RM, met het gewicht en de reps erbij */
  e1rm: number
  eWeight: number
  eReps: number
}

export const NO_BEST: Best = { weight: 0, reps: 0, bodyReps: 0, e1rm: 0, eWeight: 0, eReps: 0 }

/** Boven dit aantal reps zegt een geschatte 1RM te weinig. */
const MAX_E1RM_REPS = 12

export function bestOf(sets: SetData[] | null | undefined): Best {
  const b = { ...NO_BEST }
  for (const s of workSets(Array.isArray(sets) ? sets : [])) {
    if (isFailedAttempt(s)) continue
    const w = toNumber(s.gewicht), r = toNumber(s.reps)
    if (w > b.weight || (w === b.weight && w > 0 && r > b.reps)) { b.weight = w; b.reps = r }
    if (w <= 0 && r > b.bodyReps) b.bodyReps = r
    const e = r <= MAX_E1RM_REPS ? estimate1RM(w, r) : 0
    if (e > b.e1rm) { b.e1rm = e; b.eWeight = w; b.eReps = r }
  }
  return b
}

export function mergeBest(a: Best, b: Best): Best {
  const heavy = b.weight > a.weight || (b.weight === a.weight && b.reps > a.reps) ? b : a
  const strong = b.e1rm > a.e1rm ? b : a
  return {
    weight: heavy.weight, reps: heavy.reps, bodyReps: Math.max(a.bodyReps, b.bodyReps),
    e1rm: strong.e1rm, eWeight: strong.eWeight, eReps: strong.eReps,
  }
}

export interface NewRecord { unit: 'kg' | 'reps'; value: number; prev: number; reps: number }

/** Verbetert `now` het record `prev`? Zo ja: wat, en ten opzichte van wat. */
export function newRecord(prev: Best, now: Best): NewRecord | null {
  if (prev.weight > 0) {
    return now.weight > prev.weight ? { unit: 'kg', value: now.weight, prev: prev.weight, reps: now.reps } : null
  }
  if (now.weight === 0 && prev.bodyReps > 0 && now.bodyReps > prev.bodyReps) {
    return { unit: 'reps', value: now.bodyReps, prev: prev.bodyReps, reps: now.bodyReps }
  }
  return null
}

export interface StrongSet { weight: number; reps: number; e1rm: number; prev: number }

/**
 * Sterker dan ooit zonder zwaarder gewicht: 100 × 8 terwijl 100 × 6 je beste was.
 * Geen record in je lijst (die telt gewicht), wel het vieren waard.
 */
export function strongerSet(prev: Best, now: Best): StrongSet | null {
  if (newRecord(prev, now) || prev.e1rm <= 0 || Math.round(now.e1rm * 10) <= Math.round(prev.e1rm * 10)) return null
  return { weight: now.eWeight, reps: now.eReps, e1rm: Math.round(now.e1rm), prev: Math.round(prev.e1rm) }
}
