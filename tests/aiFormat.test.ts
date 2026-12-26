import { describe, it, expect } from 'vitest'
import { cardioLines, dayBest, mergeDay, progressLine, recordLine, setText, weightLine } from '@/lib/aiFormat'

const short = (d: string) => d.slice(5)
const e1 = (w: number, r: number) => w * (1 + r / 30)
const day = (date: string, sets: [number, number][]) => ({ date, best: dayBest(sets.map(([w, r]) => ({ w, r })), e1) })

describe('wat de coach te lezen krijgt', () => {
  it('oefeningen zonder gewicht gaan op reps', () => {
    const days = [day('2026-12-23', [[0, 10], [0, 8]]), day('2026-12-16', [[0, 12]])]
    expect(progressLine('Pull Up', days, short)).toBe('Pull Up: 12 reps zonder gewicht (12-16) → 10 reps zonder gewicht (12-23)')
    expect(recordLine('Pull Up', days, short)).toBe('Pull Up: 12 reps zonder gewicht (12-16)')
    expect(setText({ w: 0, r: 10 })).toBe('10 reps')
  })
  it('met gewicht telt het zwaarste, bij gelijk gewicht de meeste reps', () => {
    const days = [day('2026-12-01', [[100, 5], [100, 7]]), day('2026-12-08', [[100, 8], [0, 20]])]
    expect(recordLine('Bench', days, short)).toBe('Bench: 100kg×8 (12-08)')
    expect(progressLine('Bench', days, short)).toContain('e1RM ~127kg')
    expect(mergeDay(days[0].best, days[1].best)).toMatchObject({ top: 100, reps: 8, bodyReps: 20 })
  })
  it('cardio en gewicht', () => {
    expect(cardioLines([], short)).toBeNull()
    expect(cardioLines([{ datum: '2026-12-20', soort: 'loopband', duur_min: 30, snelheid: 5.5, incline: 12 }, { datum: '2026-12-22', soort: 'fiets', duur_min: 20 }], short))
      .toBe('CARDIO (laatste 4 weken): 2 sessies, 50 minuten.\n12-22: Fiets 20 min\n12-20: Loopband 30 min (5,5 km/u · 12% · ≈ 2,8 km)')
    expect(weightLine([{ datum: '2026-12-01', gewicht: 82 }], short)).toBeNull()
    expect(weightLine([{ datum: '2026-12-20', gewicht: 82.4 }, { datum: '2026-10-01', gewicht: '84' }, { datum: '2026-11-15', gewicht: 83 }], short))
      .toBe('LICHAAMSGEWICHT: 84kg (10-01) → 83kg (11-15) → 82,4kg (12-20). Verschil: -1,6kg in 80 dagen.')
  })
})
