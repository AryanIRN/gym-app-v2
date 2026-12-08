import { describe, it, expect } from 'vitest'
import { nl, volume, compact } from '@/lib/format'
import { toLocalDateString, shortDate } from '@/lib/date'
import { nameKey, nameMatch } from '@/lib/logs'
import { isBarbellExercise } from '@/lib/exercises'
import { workSetNumber } from '@/app/components/features/workout/SetRow'

describe('getallen in NL-notatie', () => {
  it('komma, punt en afronding', () => {
    expect(nl(82.4)).toBe('82,4')
    expect(nl(102.5)).toBe('102,5')
    expect(nl(1250)).toBe('1.250')
    expect(nl(82.80000000000001)).toBe('82,8')
    expect(nl('82,5')).toBe('82,5')
    expect(nl(1.255, 1)).toBe('1,3')
  })
  it('ongeldig wordt een streepje', () => {
    expect(nl(null)).toBe('—')
    expect(nl(undefined)).toBe('—')
    expect(nl('abc')).toBe('—')
  })
  it('volume: kg onder 1000, daarboven ton', () => {
    expect(volume(950)).toEqual({ value: '950', unit: 'kg' })
    expect(volume(1250)).toEqual({ value: '1,3', unit: 't' })
    expect(volume(3540)).toEqual({ value: '3,5', unit: 't' })
  })
})

describe('compact', () => {
  it('kort grote getallen af', () => {
    expect(compact(950)).toBe('950')
    expect(compact(4220)).toBe('4.220')
    expect(compact(17056)).toBe('17,1k')
    expect(compact(500000)).toBe('500k')
    expect(compact(1000000)).toBe('1M')
    expect(compact(2500000)).toBe('2,5M')
  })
})

describe('datum', () => {
  it('lokale datum, ook laat op de avond (geen UTC-terugval)', () => {
    expect(toLocalDateString(new Date(2026, 11, 8, 23, 59))).toBe('2026-12-08')
    expect(toLocalDateString(new Date(2026, 0, 1, 0, 1))).toBe('2026-01-01')
  })
  it('korte datum overal hetzelfde', () => {
    expect(shortDate('2026-12-04')).toBe('4 dec')
    expect(shortDate('2026-03-15T21:30:00Z')).toBe('15 mrt')
    expect(shortDate('2020-05-01', true)).toBe("1 mei '20")
    expect(shortDate(null)).toBe('—')
  })
})

describe('oefeningnamen', () => {
  it('nameKey negeert hoofdletters en spaties', () => {
    expect(nameKey('  Bench Press ')).toBe(nameKey('bench press'))
  })
  it('nameMatch ontsnapt ilike-jokers', () => {
    expect(nameMatch('100%_curl')).toBe('100\\%\\_curl')
    expect(nameMatch('a\\b')).toBe('a\\\\b')
  })
  it('halteroefeningen herkennen', () => {
    expect(isBarbellExercise('Bench Press')).toBe(true)
    expect(isBarbellExercise('Dumbbell Bench Press')).toBe(false)
    expect(isBarbellExercise('Back Squat')).toBe(true)
    expect(isBarbellExercise('Bicep Curl')).toBe(false)
    expect(isBarbellExercise('')).toBe(false)
  })
})

describe('set-nummering', () => {
  it('W, 1, 2, 3 — letters tellen niet mee', () => {
    const sets = [{ type: 'warmup' }, { type: 'work' }, {}, { type: 'dropset' }, { type: 'work' }]
    expect(sets.map((_, i) => workSetNumber(sets, i))).toEqual([1, 1, 2, 2, 3])
  })
})
