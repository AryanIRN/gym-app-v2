import { describe, it, expect } from 'vitest'
import { acceptPlan, addRow, cleanSets, emptyRow, ghostFor, ghostRows, isPristine, plateTarget, sanitizeDecimal, showDecimal, typeReps } from '@/lib/setRows'

const last = ghostRows([{ gewicht: 60, reps: 10, type: 'warmup' }, { gewicht: 100, reps: 5 }, { gewicht: 120, reps: 1, type: 'pr' }, { gewicht: '', reps: '' }])

describe('sets invullen', () => {
  const row = (type: string, gewicht = '', reps = '') => ({ ...emptyRow(type), gewicht, reps })
  it('alleen wat je typt wordt opgeslagen', () => {
    const rows = [row('work', '80', '8'), emptyRow(), row('work', '', '12')]
    expect(cleanSets(rows)).toEqual([{ gewicht: 80, reps: 8, type: 'work' }, { gewicht: 0, reps: 12, type: 'work' }])
    expect(isPristine([emptyRow()])).toBe(true)
    expect(isPristine(rows)).toBe(false)
  })
  it('grijs: elke soort naast dezelfde soort van vorige keer', () => {
    expect(last.map(g => g.type)).toEqual(['warmup', 'work', 'work'])
    const rows = [row('work'), row('warmup'), row('pr'), row('dropset')]
    expect(rows.map((_, i) => ghostFor(rows, last, i)?.gewicht)).toEqual([100, 60, 120, undefined])
    expect(ghostFor([row('work')], [], 0)).toBeUndefined()
  })
  it('een set meer dan vorige keer: grijs wordt je eigen vorige set', () => {
    const rows = [row('work', '100', '5'), row('work', '122,5', '2'), emptyRow()]
    expect(ghostFor(rows, last, 2)).toMatchObject({ gewicht: 122.5, reps: 2 })
    expect(ghostFor([row('work', '40', '12'), emptyRow()], [], 1)).toMatchObject({ gewicht: 40 })
    expect(ghostFor([row('work'), row('work'), emptyRow()], last, 2)?.gewicht).toBe(120)
  })
  it('alleen reps typen neemt het grijze gewicht mee, wissen haalt het weer weg', () => {
    const g = { gewicht: 100, reps: 5 }
    const typed = typeReps(emptyRow(), '8', g)
    expect(typed).toMatchObject({ gewicht: 100, reps: '8' })
    expect(typeReps(typed, '', g)).toMatchObject({ gewicht: '', reps: '' })
    expect(typeReps(row('work', '100', '8'), '', g).gewicht).toBe('100') // zelf getypt blijft
    expect(typeReps(row('work', '90'), '8', g).gewicht).toBe('90')
    expect(typeReps(emptyRow(), '8', { gewicht: 0, reps: 10 }).gewicht).toBe('')
  })
  it('set erbij is leeg; na een dropset nog een dropset', () => {
    expect(addRow([row('warmup', '40', '10')])[1]).toMatchObject({ gewicht: '', reps: '', type: 'work' })
    expect(addRow([row('dropset')])[1].type).toBe('dropset')
    expect(addRow([row('pr')])[1].type).toBe('work')
  })
  it('schijvenhulp: je laatste gewicht, anders dat van vorige keer', () => {
    expect(plateTarget([row('work', '80', '8'), emptyRow()], last)).toBe(80)
    expect(plateTarget([emptyRow()], last)).toBe(120)
    expect(plateTarget([emptyRow()])).toBe(0)
  })
  it('War Room: stap voltooid neemt het plan over, behalve wat je zelf typte', () => {
    const plan = emptyRow('work', { gewicht: 100, reps: 5 })
    expect(cleanSets([acceptPlan(plan)])).toEqual([{ gewicht: 100, reps: 5, type: 'work' }])
    expect(cleanSets([acceptPlan({ ...plan, reps: '8' })])[0]).toMatchObject({ gewicht: 100, reps: 8 })
    expect(cleanSets([plan])).toEqual([])
  })
  it('komma en punt mogen allebei', () => {
    expect(sanitizeDecimal('102,5')).toBe('102.5')
    expect(sanitizeDecimal('102,')).toBe('102.')
    expect(sanitizeDecimal('1.2.3kg')).toBe('1.23')
    expect(showDecimal(sanitizeDecimal('102,'))).toBe('102,')
  })
})
