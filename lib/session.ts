import { isFilled, isWarm, num, type CleanSet, type EditableSet } from '@/lib/setRows'
import type { Intensity } from '@/lib/intensity'
import type { NewRecord, StrongSet } from '@/lib/records'

/** Een lopende geleide sessie, zoals hij op het toestel bewaard wordt. */
export interface ExerciseWork { sets: EditableSet[]; note: string; intensity: Intensity | null }
export interface SavedExercise { id?: string | number; sig: string; sets: number; volume: number; reps: number; pr: (NewRecord & { exercise: string }) | null; strong?: StrongSet | null }
export interface SessionState {
  currentIndex: number
  /** de oefeningen van vandaag, als je iets wisselde of toevoegde; anders die van het schema */
  exercises?: TemplateExercise[]
  work: Record<number, ExerciseWork>
  saved: Record<number, SavedExercise>
  startedAt: number
  /** laatste keer dat je iets invulde of van oefening wisselde */
  lastActive: number
  minimized: boolean
}

/** Zo lang mag het stil zijn voordat de klok stopt bij je laatste handeling. */
export const IDLE_MS = 45 * 60_000

/** Einde van de training: nu, of je laatste handeling als je allang gestopt was. */
export const sessionEnd = (now: number, lastActive: number) => (now - lastActive > IDLE_MS ? lastActive : now)

/** Vingerafdruk van wat er opgeslagen zou worden; gelijk = niks nieuws te bewaren. */
export const workSig = (clean: CleanSet[], note: string) => JSON.stringify([clean, note])

export function setTotals(clean: CleanSet[]): { sets: number; volume: number; reps: number } {
  const ok = clean.filter(s => !isWarm(s.type) && s.status !== 'failed')
  return {
    sets: clean.length,
    volume: ok.reduce((v, s) => v + num(s.gewicht) * num(s.reps), 0),
    reps: ok.reduce((v, s) => v + num(s.reps), 0),
  }
}

/* ── oefening wisselen of toevoegen tijdens de sessie ─────────────────── */

/** Schuift alles wat bij een plek in de lijst hoort mee (`by` = 1 erbij, -1 eruit). */
const shift = <T>(rec: Record<number, T>, from: number, by: 1 | -1): Record<number, T> =>
  Object.fromEntries(Object.entries(rec).flatMap(([k, v]) => {
    const i = Number(k)
    if (by < 0 && i === from) return []
    return [[i >= from ? i + by : i, v]]
  }))

const has = (list: TemplateExercise[], ex: TemplateExercise) => list.findIndex(e => e.oefening_naam.toLowerCase() === ex.oefening_naam.toLowerCase())
/** Is er op deze plek al iets gelogd? */
export const isStarted = (s: SessionState, i: number) => !!s.saved[i] || !!s.work[i]?.sets.some(isFilled)

/** Oefening erbij op plek `at`; staat hij al in de lijst, dan ga je daarheen. */
export function addExercise(s: SessionState, list: TemplateExercise[], at: number, ex: TemplateExercise): SessionState {
  const there = has(list, ex)
  if (there >= 0) return { ...s, currentIndex: there }
  return {
    ...s, currentIndex: at, exercises: [...list.slice(0, at), ex, ...list.slice(at)],
    work: shift(s.work, at, 1), saved: shift(s.saved, at, 1),
  }
}

/**
 * Andere oefening in plaats van plek `i`. Heb je daar al sets gedaan, dan blijven
 * die staan en komt de nieuwe er direct achter.
 */
export function swapExercise(s: SessionState, list: TemplateExercise[], i: number, ex: TemplateExercise): SessionState {
  if (isStarted(s, i) || has(list, ex) >= 0) return addExercise(s, list, i + 1, ex)
  const { [i]: _old, ...work } = s.work
  void _old
  return { ...s, work, currentIndex: i, exercises: list.map((e, k) => (k === i ? ex : e)) }
}

/** Haalt een oefening waar je niets van deed uit deze sessie; de laatste blijft altijd staan. */
export function removeExercise(s: SessionState, list: TemplateExercise[], i: number): SessionState {
  if (list.length < 2 || isStarted(s, i)) return s
  return {
    ...s, exercises: list.filter((_, k) => k !== i), work: shift(s.work, i, -1), saved: shift(s.saved, i, -1),
    currentIndex: Math.min(i < s.currentIndex ? s.currentIndex - 1 : s.currentIndex, list.length - 2),
  }
}

export interface TemplateExercise { id?: number; oefening_naam: string; categorie?: string | null; volgorde?: number; /** "4 × 6-8", van de coach */ doel?: string | null }
export interface Template { id?: number; naam: string; template_oefeningen?: TemplateExercise[] }

/** De regel in je planning waar deze sessie bij hoort (los ingepland of wekelijks). */
export interface PlanRef { id?: number; template_id?: number; recurring: boolean }

export interface ActiveSession {
  /** verandert per sessie, zodat het scherm nooit de vorige sessie toont */
  key: string
  template: Template
  /** de dag waar deze sessie op gelogd wordt, ook als je intussen een andere dag bekijkt */
  datum: string
  plan?: PlanRef
  /** gevuld als de sessie uit de opslag van dit toestel komt */
  restored?: SessionState
}

/** Wat er op het toestel bewaard wordt. */
export type SessionDraft = Omit<ActiveSession, 'restored'> & { state: SessionState }
