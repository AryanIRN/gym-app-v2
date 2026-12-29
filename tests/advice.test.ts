import { describe, it, expect } from 'vitest'
import { adviceFor, plateauOf, weightStep, type PastSession } from '@/lib/advice'
import { warmupSteps } from '@/lib/setRows'
import type { Intensity } from '@/lib/intensity'

const past = (datum: string, sets: [number, number, string?][], intensity: Intensity | null = null): PastSession =>
  ({ datum, intensity, sets_data: sets.map(([gewicht, reps, type = 'work']) => ({ gewicht, reps, type })) })
const T = '2026-12-26'
const one = (w: number, r: number, i: Intensity | null, before: PastSession[] = [past('2026-12-10', [[w - 2.5, r]])]) => adviceFor([past('2026-12-19', [[60, 10, 'warmup'], [w, r], [w, r]], i), ...before], T)!

describe('advies', () => {
  it('makkelijk: gewicht erbij', () => expect(one(100, 5, 'easy')).toMatchObject({ weight: 102.5, reps: 5 }))
  it('goed en vol: gewicht erbij, bij hogere reps iets inleveren', () => {
    expect(one(100, 5, 'solid')).toMatchObject({ weight: 102.5, reps: 5 })
    expect(one(100, 8, 'solid')).toMatchObject({ weight: 102.5, reps: 6 })
  })
  it('nog ruimte in de reps: één rep meer', () => expect(one(100, 6, 'solid')).toMatchObject({ weight: 100, reps: 7 }))
  it('tot falen blijft op hetzelfde gewicht, mislukt doe je over', () => {
    expect(one(100, 5, 'fail')).toMatchObject({ weight: 100, reps: 6 })
    expect(one(100, 5, 'failed')).toMatchObject({ weight: 100, reps: 5 })
  })
  it('de zwakste set telt', () => expect(adviceFor([past('2026-12-19', [[100, 6], [100, 4]], 'solid')], T)).toMatchObject({ weight: 100, reps: 5 }))
  it('kleine dumbbells: eerst meer reps', () => expect(one(10, 12, 'easy')).toMatchObject({ weight: 10, reps: 14 }))
  it('lang niet gedaan: lichter beginnen', () => expect(adviceFor([past('2026-10-01', [[100, 5]], 'easy')], T)).toMatchObject({ weight: 90, reps: 5 }))
  it('zonder gewicht en zonder verleden', () => {
    expect(adviceFor([past('2026-12-19', [[0, 10]])], T)).toMatchObject({ weight: 0, reps: 11, title: '11 reps' })
    expect(adviceFor([], T)).toBeNull()
    expect(adviceFor([past('2026-12-19', [[60, 10, 'warmup']])], T)).toBeNull()
  })
  it('de stap komt uit je eigen gewichten', () => {
    expect(weightStep([past('a', [[20, 8]]), past('b', [[22, 8]]), past('c', [[26, 8]])])).toBe(2)
    expect(weightStep([past('a', [[50, 8]]), past('b', [[70, 8]])])).toBe(5)
    expect(weightStep([past('a', [[50, 8]])])).toBe(2.5)
    expect(weightStep([past('a', [[107.5, 5], [102.5, 8, 'backoff']])])).toBe(2.5)
  })
})

describe('opwarmen', () => {
  it('met en zonder stang', () => {
    expect(warmupSteps(100, true).map(s => s.weight)).toEqual([20, 40, 60, 80, 90])
    expect(warmupSteps(50, false).map(s => s.weight)).toEqual([20, 30, 40, 45])
    expect(warmupSteps(20, true)).toEqual([])
  })
})

describe('stilstand', () => {
  const day = (i: number) => new Date(Date.UTC(2026, 7, 1 + i * 7)).toISOString().slice(0, 10)
  const run = (w: number[], i: Intensity | null = 'solid') => w.map((g, k) => past(day(k), [[g, 5]], i))
  const today = day(12)
  it('beste set lang geleden en nu eronder', () => {
    const p = plateauOf('Row', run([90, 95, 100, 95, 92.5, 92.5, 90, 92.5, 90, 92.5, 90, 90]), today)!
    expect(p.best.w).toBe(100)
    expect(p.weeks).toBe(10)
    expect(p.tip).toContain('8 tot 10 reps')
  })
  it('vaak tot falen: rustige week', () => expect(plateauOf('Row', run([100, 95, 95, 95, 90, 90, 90, 90, 90, 90, 90, 90], 'fail'), today)!.tip).toContain('rustig'))
  it('nog vooruit, te weinig keer of gestopt: niets melden', () => {
    expect(plateauOf('Row', run([80, 82.5, 85, 87.5, 90, 92.5, 95, 97.5, 100, 100, 100, 100]), today)).toBeNull()
    expect(plateauOf('Row', run([100, 90, 90, 90]), today)).toBeNull()
    expect(plateauOf('Row', run([100, 95, 95, 95, 90, 90, 90, 90, 90, 90, 90, 90]), '2027-03-01')).toBeNull()
  })
})
