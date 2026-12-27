import { describe, it, expect } from 'vitest'
import { minutesByDay, timerEnd } from '@/lib/trainingTime'
import { matchesName, mostUsed, searchExercises, countUsage } from '@/lib/exerciseSearch'
import { matchSchema, splitSchemas } from '@/lib/coachSchema'
import { monthGrid, shiftMonth } from '@/lib/calendar'
import { bestOf, mergeBest, NO_BEST, strongerSet } from '@/lib/records'

const at = (d: string, h: number, m = 0) => new Date(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`).toISOString()
const D = '2026-12-21'

describe('trainingstijd', () => {
  const logs = [{ datum: D, created_at: at(D, 18, 10) }, { datum: D, created_at: at(D, 19, 5) }]
  it('zonder timer: van eerste tot laatste set', () => expect(minutesByDay([], logs).get(D)).toBe(55))
  it('timer telt als hij langer is, een vergeten timer niet', () => {
    expect(minutesByDay([{ datum: D, duration_sec: 70 * 60 }], logs).get(D)).toBe(70)
    expect(minutesByDay([{ datum: D, duration_sec: 31452 * 60 }], logs).get(D)).toBe(55)
    expect(minutesByDay([{ datum: D, duration_sec: 31452 * 60 }], []).has(D)).toBe(false)
  })
  it('achteraf ingevuld zegt niets over de tijd', () => {
    expect(minutesByDay([], [{ datum: D, created_at: at('2026-12-23', 10) }, { datum: D, created_at: at('2026-12-23', 11) }]).size).toBe(0)
  })
  it('timer stoppen: nu, bij je laatste set, of niet te redden', () => {
    const s = Date.parse(at(D, 18)), last = Date.parse(at(D, 19))
    expect(timerEnd(s, last + 60_000, [last])).toEqual({ end: last + 60_000, forgotten: false })
    expect(timerEnd(s, last + 50 * 3600_000, [last])).toEqual({ end: last, forgotten: true })
    expect(timerEnd(s, s + 50 * 3600_000, [])).toBeNull()
    expect(timerEnd(s, s + 3600_000, [])).toEqual({ end: s + 3600_000, forgotten: false })
  })
})

describe('oefeningen zoeken', () => {
  const list = ['Bench Press (Barbell)', 'Bench Press (Dumbbell)', 'Squat', 'Cable Fly'].map(naam => ({ naam }))
  const usage = countUsage([{ oefening_naam: 'squat' }, { oefening_naam: 'Squat' }, { oefening_naam: 'Bench Press (Dumbbell)' }])
  it('losse woorden, vaak gedaan eerst', () => {
    expect(matchesName('Bench Press (Barbell)', 'bench barbell')).toBe(true)
    expect(searchExercises(list, 'press', usage).map(o => o.naam)).toEqual(['Bench Press (Dumbbell)', 'Bench Press (Barbell)'])
    expect(mostUsed(list, usage).map(o => o.naam)).toEqual(['Squat', 'Bench Press (Dumbbell)'])
  })
})

describe('schema van de coach', () => {
  const msg = 'Dit is je dag.\n\n```schema\nPush A\n- Bench Press\n- Dips\n- Bench Press\n```\nSucces!'
  it('haalt het blok uit de tekst', () => {
    const r = splitSchemas(msg)
    expect(r.schemas).toEqual([{ naam: 'Push A', items: [{ naam: 'Bench Press' }, { naam: 'Dips' }] }])
    expect(r.text).not.toContain('```')
    expect(matchSchema(r.schemas[0], [{ naam: 'bench press', categorie: 'Borst' }])).toEqual({ found: [{ naam: 'bench press', categorie: 'Borst' }], missing: ['Dips'] })
  })
  it('half binnen of geen schema', () => {
    expect(splitSchemas('Hier komt hij:\n```schema\nPush A\n- Ben')).toEqual({ text: 'Hier komt hij:', schemas: [], weeks: [] })
    expect(splitSchemas('Gewoon tekst')).toEqual({ text: 'Gewoon tekst', schemas: [], weeks: [] })
  })
})

describe('kalender', () => {
  it('begint op maandag en schuift over het jaar', () => {
    const g = monthGrid('2026-12') // 1 december 2026 is een dinsdag
    expect(g.slice(0, 2)).toEqual([null, '2026-12-01'])
    expect(g).toHaveLength(32)
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })
})

describe('sterker zonder zwaarder gewicht', () => {
  const S = (gewicht: number, reps: number) => bestOf([{ gewicht, reps }])
  it('meer reps op hetzelfde gewicht telt', () => {
    expect(strongerSet(S(100, 6), S(100, 8))).toEqual({ weight: 100, reps: 8, e1rm: 127, prev: 120 })
    expect(strongerSet(mergeBest(S(120, 1), S(100, 5)), S(110, 5))).toMatchObject({ weight: 110 })
  })
  it('niet bij een gewoon record, een eerste keer, gelijk, of heel veel reps', () => {
    expect(strongerSet(S(100, 6), S(102.5, 8))).toBeNull()
    expect(strongerSet(NO_BEST, S(100, 6))).toBeNull()
    expect(strongerSet(S(100, 6), S(100, 6))).toBeNull()
    expect(strongerSet(S(100, 6), S(60, 40))).toBeNull()
  })
})
