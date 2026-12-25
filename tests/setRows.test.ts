import { describe, it, expect } from 'vitest'
import { addRow, canTick, cleanSets, currentRow, emptyRow, ghostRows, isPristine, plateTarget, rowsFromGhost, sanitizeDecimal, showDecimal, toggleDone } from '@/lib/setRows'

const last = ghostRows([{ gewicht: 60, reps: 10, type: 'warmup' }, { gewicht: 100, reps: 5 }, { gewicht: 120, reps: 1, type: 'pr' }, { gewicht: '', reps: '' }])

describe('sets klaarzetten en afvinken', () => {
  it('zet de sets van vorige keer klaar; een PR-poging wordt een gewone set', () => {
    const rows = rowsFromGhost(last)
    expect(rows.map(r => r.type)).toEqual(['warmup', 'work', 'work'])
    expect(isPristine(rows)).toBe(true)
    expect(cleanSets(rows)).toEqual([]) // grijs = nog niet gedaan
  })
  it('afvinken neemt grijs over, nog een keer draait het terug', () => {
    const done = toggleDone(rowsFromGhost(last)[1])
    expect(cleanSets([done])).toEqual([{ gewicht: 100, reps: 5, type: 'work' }])
    const back = toggleDone(done)
    expect([back.gewicht, back.reps, back.done]).toEqual(['', '', false])
  })
  it('zelf ingevuld gaat voor grijs, half ingevuld wordt aangevuld', () => {
    const row = rowsFromGhost(last)[1]
    expect(cleanSets([toggleDone({ ...row, gewicht: '102.5' })])[0]).toMatchObject({ gewicht: 102.5, reps: 5 })
    expect(cleanSets([{ ...row, reps: '8' }])[0]).toMatchObject({ gewicht: 100, reps: 8 })
    expect(cleanSets([{ ...row, gewicht: '0', reps: '8' }])[0]).toMatchObject({ gewicht: 0, reps: 8 })
  })
  it('een lege rij zonder voorstel kun je niet afvinken', () => {
    const r = emptyRow()
    expect(canTick(r)).toBe(false)
    expect(toggleDone(r)).toBe(r)
  })
  it('set toevoegen stelt je vorige set voor', () => {
    const rows = addRow([toggleDone({ ...emptyRow(), gewicht: '80', reps: '8' })])
    expect(rows[1].ghost).toEqual({ gewicht: 80, reps: 8 })
    expect(currentRow(rows)).toBe(1)
    expect(plateTarget(rows)).toBe(80)
  })
  it('komma en punt mogen allebei', () => {
    expect(sanitizeDecimal('102,5')).toBe('102.5')
    expect(sanitizeDecimal('102,')).toBe('102.')
    expect(sanitizeDecimal('1.2.3kg')).toBe('1.23')
    expect(showDecimal(sanitizeDecimal('102,'))).toBe('102,')
  })
})
