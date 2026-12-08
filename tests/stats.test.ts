import { describe, it, expect } from 'vitest'
import { estimate1RM, isWarmupSet, logVolume, setVolume, toNumber, topWorkWeight, workSets, isSuccessfulPr, isFailedAttempt } from '@/lib/stats'
import type { SetData } from '@/app/types'

const S = (gewicht: number | string, reps: number | string, extra: Partial<SetData> = {}): SetData => ({ gewicht, reps, ...extra })

describe('stats', () => {
  it('toNumber: getallen, tekst en rommel', () => {
    expect(toNumber(5)).toBe(5)
    expect(toNumber('82.5')).toBe(82.5)
    expect(toNumber('')).toBe(0)
    expect(toNumber(undefined)).toBe(0)
    expect(toNumber(null)).toBe(0)
    expect(toNumber('abc')).toBe(0)
    expect(toNumber(NaN)).toBe(0)
    expect(toNumber(Infinity)).toBe(0)
  })

  it('opwarmsets tellen nergens mee', () => {
    const sets = [S(60, 8, { type: 'warmup' }), S(40, 10, { type: 'opwarmset' }), S(100, 5), S(100, 5)]
    expect(isWarmupSet(sets[0])).toBe(true)
    expect(isWarmupSet(sets[2])).toBe(false)
    expect(workSets(sets)).toHaveLength(2)
    expect(logVolume({ sets_data: sets })).toBe(1000)
    expect(topWorkWeight(sets)).toBe(100)
  })

  it('volume en lege logs', () => {
    expect(setVolume(S('100', '5'))).toBe(500)
    expect(logVolume({ sets_data: [] })).toBe(0)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect(logVolume({ sets_data: null as any })).toBe(0)
  })

  it('mislukte PR-poging telt niet als zwaarste set', () => {
    const sets = [S(100, 5), S(120, 1, { type: 'pr', status: 'failed' })]
    expect(topWorkWeight(sets)).toBe(100)
    expect(isFailedAttempt(sets[1])).toBe(true)
    expect(isSuccessfulPr(sets[1])).toBe(false)
    expect(isSuccessfulPr(S(120, 1, { type: 'pr' }))).toBe(true)
  })

  it('1RM volgens Epley', () => {
    expect(estimate1RM(100, 1)).toBe(100)
    expect(estimate1RM(100, 5)).toBeCloseTo(116.67, 2)
    expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 2)
    expect(estimate1RM(0, 5)).toBe(0)
    expect(estimate1RM(100, 0)).toBe(0)
    expect(estimate1RM(-5, 5)).toBe(0)
    expect(estimate1RM(NaN, 5)).toBe(0)
  })
})
