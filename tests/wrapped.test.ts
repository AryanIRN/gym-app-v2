import { describe, it, expect } from 'vitest'
import {
  computeWrapped, compareVolume, rankPeers, wrappedYear, isWrappedSeason, timeOfDayOf, weekIndex,
  type WrappedLog,
} from '@/lib/wrapped'

const log = (datum: string, naam: string, sets: [number, number, string?][], hour = 18): WrappedLog => ({
  oefening_naam: naam,
  datum,
  created_at: `${datum}T${String(hour).padStart(2, '0')}:30:00`,
  sets_data: sets.map(([gewicht, reps, type]) => ({ gewicht, reps, type })),
})

describe('wrappedYear / seizoen', () => {
  it('januari kijkt terug op vorig jaar', () => {
    expect(wrappedYear(new Date(2027, 0, 10))).toBe(2026)
    expect(wrappedYear(new Date(2026, 11, 9))).toBe(2026)
    expect(wrappedYear(new Date(2026, 5, 1))).toBe(2026)
  })
  it('seizoen is december en januari', () => {
    expect(isWrappedSeason(new Date(2026, 11, 1))).toBe(true)
    expect(isWrappedSeason(new Date(2027, 0, 31))).toBe(true)
    expect(isWrappedSeason(new Date(2026, 1, 1))).toBe(false)
  })
})

describe('compareVolume', () => {
  it('kiest het grootste ding dat er ≥1,5× in past', () => {
    expect(compareVolume(30_000)).toEqual({ emoji: '🚌', count: 2.5, label: 'bussen' })
    expect(compareVolume(9_000)).toEqual({ emoji: '🐘', count: 1.5, label: 'olifanten' })
    expect(compareVolume(450_000)).toEqual({ emoji: '🐋', count: 3, label: 'blauwe vinvissen' })
  })
  it('rondt boven 10 af op hele getallen', () => {
    expect(compareVolume(100_000)?.count).toBe(8.3)
    expect(compareVolume(80_000)).toEqual({ emoji: '🚌', count: 6.7, label: 'bussen' })
    expect(compareVolume(1_400 * 20)).toEqual({ emoji: '🚌', count: 2.3, label: 'bussen' })
  })
  it('geen volume → null', () => {
    expect(compareVolume(0)).toBeNull()
    expect(compareVolume(NaN)).toBeNull()
  })
  it('klein volume valt terug op het kleinste ding', () => {
    expect(compareVolume(100)).toEqual({ emoji: '🛵', count: 0.7, label: 'scooters' })
  })
})

describe('timeOfDayOf', () => {
  it('verdeelt de dag', () => {
    expect(timeOfDayOf(7)).toBe('ochtend')
    expect(timeOfDayOf(13)).toBe('middag')
    expect(timeOfDayOf(19)).toBe('avond')
    expect(timeOfDayOf(22)).toBe('nacht')
    expect(timeOfDayOf(2)).toBe('nacht')
  })
})

describe('computeWrapped', () => {
  const now = new Date(2026, 11, 9)
  const logs: WrappedLog[] = [
    // vorig jaar: baseline bench 80
    log('2025-11-03', 'Bench Press', [[80, 5]]),
    // dit jaar
    log('2026-01-05', 'Bench Press', [[20, 10, 'warmup'], [85, 5], [85, 5]]),  // PR 80→85
    log('2026-01-05', 'Squat', [[100, 5]]),                                      // nieuw: geen PR
    log('2026-01-12', 'bench press', [[90, 3]]),                                // PR 85→90
    log('2026-01-12', 'Squat', [[120, 3], [140, 1, undefined]]),                // PR 100→140
    log('2026-01-19', 'Bench Press', [[95, 1]], 7),                             // PR 90→95, za/zo nee
    log('2026-03-07', 'Deadlift', [[150, 0]]),                                  // 0 reps: telt nergens mee
    log('2026-03-08', 'Squat', [[60, 10]]),
    // buiten het jaar: telt niet
    log('2027-01-02', 'Squat', [[200, 1]]),
  ]
  const s = computeWrapped(2026, logs, [
    { datum: '2026-01-05', duration_sec: 3600 },
    { datum: '2026-01-12', duration_sec: 1800 },
    { datum: '2025-12-30', duration_sec: 9999 },
  ], [{ datum: '2026-02-01', duur_min: 20 }, { datum: '2026-02-02', duur_min: null }], now)

  it('cardio zonder soort (oude rijen): geen favoriet', () => {
    expect(s.cardioTop).toBeNull()
    const c = computeWrapped(2026, logs, [], [
      { datum: '2026-02-01', duur_min: 15, soort: 'stairmaster' }, { datum: '2026-02-03', duur_min: 15, soort: 'stairmaster' },
      { datum: '2026-02-02', duur_min: 20, soort: 'loopband' },
    ], now)
    expect(c.cardioTop).toBe('Stairmaster')
    expect(c.cardioDays).toBe(3)
  })

  it('telt dagen, weken en maanden in het jaar', () => {
    expect(s.days).toBe(4)
    expect(s.months[0]).toBe(3)
    expect(s.months[2]).toBe(1)
    expect(s.bestMonth).toBe(0)
    expect(s.firstDay).toBe('2026-01-05')
  })

  it('volume zonder opwarmsets en zonder 0-rep sets', () => {
    expect(s.volume).toBe(85 * 5 * 2 + 100 * 5 + 90 * 3 + 120 * 3 + 140 + 95 + 600)
    expect(s.sets).toBe(8)
  })

  it('PR\'s tellen tegen de hele geschiedenis, eerste keer telt niet', () => {
    expect(s.prs).toBe(4) // bench 85, 90, 95 + squat 140
  })

  it('beste progressie: squat van 100 naar 140', () => {
    expect(s.bestProgress).toEqual({ naam: 'Squat', from: 100, to: 140 })
  })

  it('zwaarste lift; een set met 0 reps telt niet', () => {
    expect(s.heaviest).toEqual({ naam: 'Squat', weight: 140, reps: 1, datum: '2026-01-12' })
  })

  it('favoriete oefening groepeert schrijfwijzen', () => {
    expect(s.topExercise).toEqual({ naam: 'Bench Press', sets: 4, days: 3 })
  })

  it('reeks opeenvolgende weken', () => {
    expect(s.weekStreak).toBe(3)
    expect(s.weeks).toBe(4)
  })

  it('sessieminuten en cardio alleen uit dit jaar', () => {
    expect(s.minutes).toBe(90)
    expect(s.cardioDays).toBe(2)
    expect(s.cardioMinutes).toBe(20)
  })

  it('verstreken weken tot vandaag', () => {
    expect(s.weeksElapsed).toBe(49)
    expect(computeWrapped(2025, logs, [], [], now).weeksElapsed).toBe(53)
  })

  it('weinig dagen → De Starter', () => {
    expect(s.persona.id).toBe('starter')
  })

  it('leeg jaar geeft nullen en geen crash', () => {
    const e = computeWrapped(2024, logs, [], [], now)
    expect(e.days).toBe(0)
    expect(e.topExercise).toBeNull()
    expect(e.heaviest).toBeNull()
    expect(e.bestMonth).toBeNull()
    expect(e.comparison).toBeNull()
    expect(e.minutes).toBeNull()
  })
})

describe('persona', () => {
  const weekly = (n: number, hour: number, naam = 'Squat'): WrappedLog[] =>
    Array.from({ length: n }, (_, i) => {
      const d = new Date(2026, 0, 5 + i * 7)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      return log(iso, naam, [[50, 5]], hour)
    })

  it('20+ weken op rij → De Machine', () => {
    expect(computeWrapped(2026, weekly(22, 18)).persona.id).toBe('machine')
  })
  it('meestal na 21:00 → Het Nachtbeest', () => {
    expect(computeWrapped(2026, weekly(10, 22)).persona.id).toBe('nacht')
  })
  it('meestal \'s ochtends → De Vroege Vogel', () => {
    expect(computeWrapped(2026, weekly(10, 7)).persona.id).toBe('ochtend')
  })
})

describe('weekIndex', () => {
  it('maandag t/m zondag zitten in dezelfde week', () => {
    expect(weekIndex('2026-12-07')).toBe(weekIndex('2026-12-13'))
    expect(weekIndex('2026-12-14')).toBe(weekIndex('2026-12-07') + 1)
  })
})

describe('rankPeers', () => {
  it('sorteert op dagen, dan volume, met jezelf erin', () => {
    const rows = [
      { username: 'bob', datum: '2026-02-01', sets_data: [{ gewicht: 100, reps: 5 }] },
      { username: 'bob', datum: '2026-02-02', sets_data: [{ gewicht: 100, reps: 5 }] },
      { username: 'bob', datum: '2026-02-02', sets_data: [{ gewicht: 100, reps: 5 }] },
      { username: 'ann', datum: '2026-02-01', sets_data: [{ gewicht: 20, reps: 5, type: 'warmup' }] }, // alleen warm-up
      { username: 'cas', datum: '2025-12-31', sets_data: [{ gewicht: 100, reps: 5 }] },                 // vorig jaar
      { username: 'me', datum: '2026-02-01', sets_data: [{ gewicht: 999, reps: 9 }] },                  // eigen rij genegeerd
    ]
    const r = rankPeers(2026, rows, 'me', { days: 2, volume: 2000 })
    expect(r).toEqual([
      { name: 'me', days: 2, volume: 2000, me: true },
      { name: 'bob', days: 2, volume: 1500, me: false },
    ])
  })
})
