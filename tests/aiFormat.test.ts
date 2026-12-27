import { describe, it, expect } from 'vitest'
import { cardioLines, weightLine } from '@/lib/aiFormat'

const short = (d: string) => d.slice(5)

describe('wat de coach te lezen krijgt', () => {
  it('cardio en gewicht', () => {
    expect(cardioLines([], short)).toBeNull()
    expect(cardioLines([{ datum: '2026-12-20', soort: 'loopband', duur_min: 30, snelheid: 5.5, incline: 12 }, { datum: '2026-12-22', soort: 'fiets', duur_min: 20 }], short))
      .toBe('CARDIO (laatste 4 weken): 2 sessies, 50 minuten.\n12-22: Fiets 20 min\n12-20: Loopband 30 min (5,5 km/u · 12% · ≈ 2,8 km)')
    expect(weightLine([{ datum: '2026-12-01', gewicht: 82 }], short)).toBeNull()
    expect(weightLine([{ datum: '2026-12-20', gewicht: 82.4 }, { datum: '2026-10-01', gewicht: '84' }, { datum: '2026-11-15', gewicht: 83 }], short))
      .toBe('LICHAAMSGEWICHT: 84kg (10-01) → 83kg (11-15) → 82,4kg (12-20). Verschil: -1,6kg in 80 dagen.')
  })
})
