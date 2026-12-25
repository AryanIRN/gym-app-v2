import { num, isWarm, type CleanSet, type EditableSet } from '@/lib/setRows'
import type { Intensity } from '@/lib/intensity'
import type { NewRecord } from '@/lib/records'

/** Een lopende geleide sessie, zoals hij op het toestel bewaard wordt. */
export interface ExerciseWork { sets: EditableSet[]; note: string; intensity: Intensity | null }
export interface SavedExercise { id?: string | number; sig: string; sets: number; volume: number; reps: number; pr: (NewRecord & { exercise: string }) | null }
export interface SessionState {
  currentIndex: number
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

export interface TemplateExercise { id?: number; oefening_naam: string; categorie?: string | null; volgorde?: number }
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
