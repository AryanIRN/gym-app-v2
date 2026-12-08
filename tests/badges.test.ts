import { describe, it, expect } from 'vitest'
import { computeBadgeStats, computeBadges, BADGES, type BadgeLog } from '@/lib/badges'

const log = (datum: string, naam: string, sets: BadgeLog['sets_data'], created_at?: string): BadgeLog =>
  ({ datum, oefening_naam: naam, categorie: null, sets_data: sets, created_at })

describe('badges', () => {
  const logs: BadgeLog[] = [
    log('2026-11-23', 'Bench Press', [{ gewicht: 60, reps: 10, type: 'warmup' }, { gewicht: 90, reps: 5 }], '2026-11-23T07:30:00'),
    log('2026-11-30', 'Bench Press', [{ gewicht: 95, reps: 5 }, { gewicht: 120, reps: 1, type: 'pr', status: 'failed' }]),
    log('2026-12-05', 'bench press', [{ gewicht: 100, reps: 3 }, { gewicht: 60, reps: 12, type: 'dropset' }], '2026-12-05T22:15:00'), // zaterdag
    log('2026-12-06', 'Squat', [{ gewicht: 140, reps: 5 }]), // zondag
  ]
  const s = computeBadgeStats(logs, [{ duration_sec: 7300 }, { duration_sec: 1500 }], 2, 2, true)

  it('telt dagen, oefeningen (hoofdletterongevoelig) en weken', () => {
    expect(s.sessionDays).toBe(4)
    expect(s.distinctExercises).toBe(2)
    expect(s.maxWeekStreak).toBe(2) // week van 23 nov + week van 30 nov (t/m zo 6 dec)
    expect(s.weekendDays).toBe(2)
    expect(s.weekGoalWeeks).toBe(1) // alleen de week van 30 nov heeft ≥ 2 trainingsdagen
  })

  it('PR\'s: alleen verbeteringen, opwarm- en mislukte sets tellen niet', () => {
    expect(s.prCount).toBe(2) // 90 → 95 → 100
    expect(s.maxBench).toBe(100)
    expect(s.maxWeight).toBe(140)
    expect(s.prAttempts).toBe(1)
    expect(s.dropsets).toBe(1)
  })

  it('volume zonder opwarmsets', () => {
    expect(s.totalVolume).toBe(450 + 475 + 300 + 720 + 700)
    expect(s.maxSessionVolume).toBe(1020)
  })

  it('vroege vogel, nachtuil, marathon en speedrun', () => {
    expect(s.earlyBird).toBe(1)
    expect(s.nightOwl).toBe(1)
    expect(s.marathon).toBe(1)
    expect(s.speedrun).toBe(1)
    expect(s.cardioDays).toBe(2)
    expect(s.hasWarRoom).toBe(1)
  })

  it('computeBadges geeft elke badge precies één keer', () => {
    const out = computeBadges(s)
    expect(out).toHaveLength(BADGES.length)
    for (const b of out) expect(b.unlocked).toBe(b.value >= b.target)
  })

  it('lege geschiedenis crasht niet', () => {
    const empty = computeBadgeStats([], [], 0, 3, false)
    expect(empty.sessionDays).toBe(0)
    expect(empty.maxWeekStreak).toBe(0)
    expect(computeBadges(empty).every(b => !b.unlocked || b.target <= 0)).toBe(true)
  })
})
