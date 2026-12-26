import { describe, it, expect } from 'vitest'
import { addExercise, isStarted, removeExercise, swapExercise, type SessionState, type TemplateExercise } from '@/lib/session'
import { emptyRow } from '@/lib/setRows'
import { alternatives } from '@/lib/muscles'

const ex = (n: string): TemplateExercise => ({ oefening_naam: n })
const list = ['A', 'B', 'C'].map(ex)
const did = (w: number) => ({ sets: [{ ...emptyRow(), gewicht: w, reps: 5, done: true }], note: '', intensity: null })
const base = (p: Partial<SessionState> = {}): SessionState => ({ currentIndex: 1, work: {}, saved: {}, startedAt: 0, lastActive: 0, minimized: false, ...p })
const names = (s: SessionState) => (s.exercises ?? list).map(e => e.oefening_naam).join('')
const weights = (s: SessionState) => Object.fromEntries(Object.entries(s.work).map(([i, w]) => [(s.exercises ?? list)[+i].oefening_naam, w.sets[0].gewicht]))

describe('oefening wisselen tijdens een sessie', () => {
  it('nog niks gedaan: de nieuwe komt ervoor in de plaats', () => {
    const s = swapExercise(base({ work: { 0: did(10), 1: { sets: [emptyRow()], note: '', intensity: null }, 2: did(30) } }), list, 1, ex('X'))
    expect(names(s)).toBe('AXC')
    expect(s.currentIndex).toBe(1)
    expect(weights(s)).toEqual({ A: 10, C: 30 })
  })
  it('al sets gedaan: die blijven staan, de nieuwe komt erachter', () => {
    const saved = { sig: '', sets: 1, volume: 0, reps: 0, pr: null }
    const s = swapExercise(base({ work: { 0: did(10), 1: did(20), 2: did(30) }, saved: { 2: { ...saved, id: 7 } } }), list, 1, ex('X'))
    expect(names(s)).toBe('ABXC')
    expect(s.currentIndex).toBe(2)
    expect(weights(s)).toEqual({ A: 10, B: 20, C: 30 })
    expect(s.saved[3].id).toBe(7)
  })
  it('staat hij er al in, dan ga je daarheen', () => {
    const s = swapExercise(base(), list, 1, ex('c'))
    expect(names(s)).toBe('ABC')
    expect(s.currentIndex).toBe(2)
  })
  it('toevoegen komt achteraan', () => {
    const s = addExercise(base({ work: { 2: did(30) } }), list, 3, ex('X'))
    expect(names(s)).toBe('ABCX')
    expect(s.currentIndex).toBe(3)
    expect(weights(s)).toEqual({ C: 30 })
  })
  it('overslaan: alleen zonder sets, en nooit de laatste', () => {
    const s = removeExercise(base({ work: { 0: did(10), 2: did(30) } }), list, 1)
    expect(names(s)).toBe('AC')
    expect(weights(s)).toEqual({ A: 10, C: 30 })
    expect(removeExercise(base({ currentIndex: 2 }), list, 2).currentIndex).toBe(1)
    const done = base({ work: { 1: did(20) } })
    expect(isStarted(done, 1)).toBe(true)
    expect(removeExercise(done, list, 1)).toBe(done)
    expect(names(removeExercise(base({ currentIndex: 0, exercises: [ex('A')] }), [ex('A')], 0))).toBe('A')
  })
})

describe('vervangers', () => {
  const all = ['Chest Press (Machine):Borst', 'Chest Press (Dumbbell):Borst', 'Bench Press (Barbell):Borst', 'Leg Press (Machine):Benen', 'Leg Curl (Machine):Benen', 'Fly (Cable):Borst', 'Rare Apparaat:Overig']
    .map(s => ({ naam: s.split(':')[0], categorie: s.split(':')[1] }))
  it('dezelfde beweging op iets anders staat bovenaan, andere spieren niet', () => {
    const r = alternatives('Chest Press (Machine)', 'Borst', all).map(o => o.naam)
    expect(r[0]).toBe('Chest Press (Dumbbell)')
    expect(r).toContain('Bench Press (Barbell)')
    expect(r).not.toContain('Leg Press (Machine)')
    expect(r).not.toContain('Chest Press (Machine)')
  })
  it('onbekende oefening geeft geen voorstellen', () => expect(alternatives('Rare Apparaat', 'Overig', all)).toEqual([]))
})
