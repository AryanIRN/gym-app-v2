/**
 * TITAN STATS — canonical workout maths.
 *
 * Single source of truth for set/volume/1RM calculations. Before this file the
 * same logic was re-derived in a dozen components (each with its own warm-up
 * filter and, worse, two different 1RM formulas). Import from here instead of
 * hand-rolling — that keeps numbers consistent across the whole app.
 */
import type { SetData, LogEntry } from '@/app/types'

/** Set types that count as warm-ups and are excluded from work/volume/PR stats. */
const WARMUP_TYPES = new Set(['warmup', 'opwarmset'])

/** True when a set is a warm-up (and therefore shouldn't count toward stats). */
export function isWarmupSet(set: Pick<SetData, 'type'>): boolean {
  return WARMUP_TYPES.has(set.type ?? '')
}

/** A failed PR attempt (status 'failed') — never counts toward maxes/PRs. */
export function isFailedAttempt(set: Pick<SetData, 'status'>): boolean {
  return set.status === 'failed'
}

/** True for a successful PR-attempt set (type 'pr', not failed). */
export function isSuccessfulPr(set: Pick<SetData, 'type' | 'status'>): boolean {
  return set.type === 'pr' && set.status !== 'failed'
}

/** Coerce a SetData numeric field (string | number) to a number; 0 when blank/invalid. */
export function toNumber(value: string | number | undefined | null): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  const parsed = parseFloat(value ?? '')
  return Number.isNaN(parsed) ? 0 : parsed
}

/** Working sets only (warm-ups stripped out). */
export function workSets(sets: SetData[] = []): SetData[] {
  return sets.filter(s => !isWarmupSet(s))
}

/** Tonnage of a single set: weight × reps. */
export function setVolume(set: SetData): number {
  return toNumber(set.gewicht) * toNumber(set.reps)
}

/** Total tonnage of a log's working sets (warm-ups excluded). */
export function logVolume(log: Pick<LogEntry, 'sets_data'>): number {
  return workSets(log.sets_data ?? []).reduce((sum, s) => sum + setVolume(s), 0)
}

/** Heaviest working-set weight in a set list (warm-ups + failed attempts excluded). 0 when none. */
export function topWorkWeight(sets: SetData[] = []): number {
  return workSets(sets).reduce((max, s) => (isFailedAttempt(s) ? max : Math.max(max, toNumber(s.gewicht))), 0)
}

/**
 * Estimated one-rep max — Epley formula: weight × (1 + reps / 30).
 *
 * Canonical across the app. (Historically SetRow used Brzycki and the
 * calculator used Epley, so the same set showed two different 1RMs.) To switch
 * formula app-wide, change it here only. Returns 0 for invalid input; a single
 * rep returns the weight itself.
 */
export function estimate1RM(weight: number, reps: number): number {
  if (!(weight > 0) || !(reps > 0)) return 0
  if (reps === 1) return weight
  return weight * (1 + reps / 30)
}
