import { describe, it, expect } from 'vitest'
import { bestOf, mergeBest, newRecord, NO_BEST } from '@/lib/records'
import { weekStreak } from '@/lib/streak'
import { joinNote, splitNote } from '@/lib/intensity'
import { IDLE_MS, sessionEnd, setTotals } from '@/lib/session'
import { buildJourney } from '@/lib/journey'

const S = (gewicht: number, reps: number, x = {}) => ({ gewicht, reps, ...x })

describe('records', () => {
  it('met gewicht telt het gewicht, zonder gewicht de reps', () => {
    expect(newRecord(bestOf([S(100, 5)]), bestOf([S(102.5, 3)]))).toEqual({ unit: 'kg', value: 102.5, prev: 100, reps: 3 })
    expect(newRecord(bestOf([S(0, 8)]), bestOf([S(0, 10), S(0, 7)]))).toEqual({ unit: 'reps', value: 10, prev: 8, reps: 10 })
  })
  it('eerste keer, opwarmen en mislukt zijn geen record', () => {
    expect(newRecord(NO_BEST, bestOf([S(100, 5)]))).toBeNull()
    expect(newRecord(bestOf([S(100, 5)]), bestOf([S(140, 1, { status: 'failed' }), S(110, 5, { type: 'warmup' })]))).toBeNull()
  })
  it('verzwaard gedaan: daarna tellen losse reps niet meer als record', () => {
    const prev = mergeBest(bestOf([S(0, 8)]), bestOf([S(10, 5)]))
    expect(newRecord(prev, bestOf([S(0, 12)]))).toBeNull()
  })
  it('reis in reps', () => {
    const j = buildJourney([{ date: '2026-01-05', peak: 5, peakReps: 5 }, { date: '2026-03-05', peak: 8, peakReps: 8 }], '2026-03-06', 'reps')!
    expect(j.gain).toBe(3)
    expect(j.step).toBe(1)
  })
})

describe('weken op rij', () => {
  const thu = new Date(2026, 11, 24)
  it('telt terug vanaf deze week', () => {
    expect(weekStreak(['2026-12-22', '2026-12-15', '2026-12-10', '2026-11-20'], 1, thu)).toBe(3)
  })
  it('een nieuwe week zonder training breekt de reeks niet', () => {
    expect(weekStreak(['2026-12-15', '2026-12-10'], 1, new Date(2026, 11, 21))).toBe(2)
  })
  it('met weekdoel, en over de jaarwisseling en zomertijd heen', () => {
    expect(weekStreak(['2026-12-22', '2026-12-15', '2026-12-16'], 2, thu)).toBe(1)
    expect(weekStreak(['2027-01-01', '2026-12-27'], 1, new Date(2027, 0, 2))).toBe(2)
    expect(weekStreak(['2026-04-01', '2026-03-29', '2026-03-22'], 1, new Date(2026, 3, 1))).toBe(3)
  })
  it('niks gelogd', () => expect(weekStreak([], 1, thu)).toBe(0))
})

describe('sessie', () => {
  it('[FAILED] blijft [FAILED]', () => {
    expect(splitNote('[FAILED] net niet')).toEqual({ intensity: 'failed', note: 'net niet' })
    expect(joinNote('failed', 'net niet')).toBe('[FAILED] net niet')
    expect(joinNote(null, '')).toBe('')
  })
  it('uren stil: de klok stopt bij je laatste handeling', () => {
    expect(sessionEnd(1000 + IDLE_MS + 1, 1000)).toBe(1000)
    expect(sessionEnd(1000 + 60_000, 1000)).toBe(61_000)
  })
  it('totalen zonder opwarmen', () => {
    expect(setTotals([{ gewicht: 60, reps: 10, type: 'warmup' }, { gewicht: 100, reps: 5, type: 'work' }])).toEqual({ sets: 2, volume: 500, reps: 5 })
  })
})
