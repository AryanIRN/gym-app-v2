import { describe, it, expect } from 'vitest'
import { musclesFor, muscleLoad, forgotten, levelFor, agoLabel, type MuscleLog } from '@/lib/muscles'

const p = (naam: string, cat?: string) => musclesFor(naam, cat).primary

describe('musclesFor', () => {
  it('herkent de klassiekers', () => {
    expect(p('Bench Press')).toEqual(['chest'])
    expect(p('Incline Dumbbell Press')).toEqual(['chest'])
    expect(p('Squat')).toEqual(['quads', 'glutes'])
    expect(p('Leg Press')).toEqual(['quads', 'glutes'])
    expect(p('Deadlift')).toEqual(['glutes', 'hamstrings', 'lowerBack'])
    expect(p('Romanian Deadlift')).toEqual(['hamstrings', 'glutes'])
    expect(p('Pull Up')).toEqual(['lats'])
    expect(p('Lat Pulldown')).toEqual(['lats'])
    expect(p('Barbell Row')).toEqual(['lats', 'traps'])
    expect(p('Overhead Press')).toEqual(['delts'])
    expect(p('Lateral Raise')).toEqual(['delts'])
    expect(p('Face Pull')).toEqual(['rearDelts'])
    expect(p('Triceps Pushdown')).toEqual(['triceps'])
    expect(p('Hammer Curl')).toEqual(['biceps', 'forearms'])
    expect(p('Calf Raise')).toEqual(['calves'])
    expect(p('Hip Thrust')).toEqual(['glutes'])
  })
  it('specifiek gaat vóór algemeen', () => {
    expect(p('Leg Curl')).toEqual(['hamstrings'])       // niet biceps
    expect(p('Leg Extension')).toEqual(['quads'])       // niet triceps
    expect(p('Back Extension')).toEqual(['lowerBack'])
    expect(p('Reverse Fly')).toEqual(['rearDelts'])     // niet borst
    expect(p('Incline Dumbbell Curl')).toEqual(['biceps'])
    expect(p('Chest Supported Row')).toEqual(['lats', 'traps'])
    expect(p('Side Plank')).toEqual(['obliques'])
    expect(p('Hanging Leg Raise')).toEqual(['abs'])
  })
  it('Nederlandse namen', () => {
    expect(p('Bankdrukken')).toEqual(['chest'])
    expect(p('Kniebuigingen')).toEqual(['quads', 'glutes'])
    expect(p('Optrekken')).toEqual(['lats'])
    expect(p('Kuitheffen')).toEqual(['calves'])
  })
  it('valt terug op categorie, en "bil" zit niet in "mobility"', () => {
    expect(p('Machine X', 'Rug')).toEqual(['lats'])
    expect(p('Mobility flow', 'Overig')).toEqual([])
    expect(p('Loopband', 'Cardio')).toEqual([])
  })
})

describe('muscleLoad', () => {
  const L = (datum: string, naam: string, n: number, extra: Partial<MuscleLog> = {}): MuscleLog => ({
    oefening_naam: naam, datum, sets_data: Array.from({ length: n }, () => ({ gewicht: 100, reps: 5 })), ...extra,
  })
  const logs: MuscleLog[] = [
    L('2026-12-09', 'Bench Press', 4),
    L('2026-12-07', 'Bench Press', 3),
    L('2026-12-05', 'Squat', 5),
    L('2026-11-20', 'Pull Up', 4),                       // buiten de week, wel "laatst getraind"
    { oefening_naam: 'Bench Press', datum: '2026-12-08', sets_data: [{ gewicht: 60, reps: 10, type: 'warmup' }, { gewicht: 100, reps: 3, status: 'failed' }] },
  ]
  const load = muscleLoad(logs, '2026-12-09')

  it('telt primair 1, secundair 0,5, zonder warm-ups en mislukte sets', () => {
    expect(load.chest.sets).toBe(7)
    expect(load.triceps.sets).toBe(3.5)
    expect(load.quads.sets).toBe(5)
    expect(load.hamstrings.sets).toBe(2.5)
    expect(load.chest.volume).toBe(7 * 500)
  })
  it('levels, herstel en laatst getraind', () => {
    expect(load.chest.level).toBe(2)
    expect(load.chest.recovering).toBe(true)
    expect(load.quads.recovering).toBe(false)
    expect(load.lats.sets).toBe(0)
    expect(load.lats.daysAgo).toBe(19)
    expect(load.calves.daysAgo).toBeNull()
  })
  it('oefeningen per spier', () => {
    expect(load.chest.exercises).toEqual([{ naam: 'Bench Press', sets: 7 }])
  })
  it('vergeten: ≥ 8 dagen niet gericht getraind en ook niet genoeg meegetraind', () => {
    // triceps en schouders (3,5 sets mee via bench) niet; hamstrings (2,5 via squat) wel
    expect(forgotten(load).map(s => s.id)).toEqual(['hamstrings', 'biceps', 'lats'])
  })
})

describe('labels', () => {
  it('levels', () => {
    expect([0, 1, 3.5, 4, 7.5, 8, 12, 30].map(levelFor)).toEqual([0, 1, 1, 2, 2, 3, 4, 4])
  })
  it('agoLabel', () => {
    expect(agoLabel(0)).toBe('vandaag')
    expect(agoLabel(1)).toBe('gisteren')
    expect(agoLabel(5)).toBe('5 dagen geleden')
    expect(agoLabel(null)).toBe('niet in 4 weken')
  })
})
