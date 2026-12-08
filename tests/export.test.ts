import { describe, it, expect } from 'vitest'
import { parseNote, toCsv, type ExportData } from '@/lib/export'

describe('export', () => {
  it('parseNote haalt tags eruit', () => {
    expect(parseNote('[SOLID] ging lekker')).toEqual({ text: 'ging lekker', intensity: 'solid' })
    expect(parseNote('[FAILED]  zwaar  ')).toEqual({ text: 'zwaar', intensity: 'failed' })
    expect(parseNote(null)).toEqual({ text: '', intensity: null })
  })

  const data = (notitie: string, naam = 'Bench Press'): ExportData => ({
    user: 'Aryan', period: 'all', since: null, weights: [], cardio: [], sessions: [], weeklyGoal: null,
    logs: [{ datum: '2026-12-08', oefening_naam: naam, categorie: 'Borst', notitie, sets_data: [{ gewicht: 60, reps: 8, type: 'warmup' }, { gewicht: 100, reps: 5 }] }],
  })

  it('CSV: kop, opwarmset zonder 1RM, quotes netjes', () => {
    const lines = toCsv(data('[EASY] "top", echt')).split('\n')
    expect(lines[0]).toMatch(/^datum,oefening/)
    expect(lines).toHaveLength(3)
    expect(lines[1]).toContain(',opwarm,,')
    expect(lines[2]).toContain(',117,') // 1RM van 100×5
    expect(lines[2]).toContain('"""top"", echt"')
  })

  it('CSV: geen formules uit namen of notities (spreadsheet-injectie)', () => {
    const csv = toCsv(data('=HYPERLINK("http://x")', '+cmd'))
    for (const cell of csv.split('\n')[1].split(',')) expect(cell).not.toMatch(/^"?[=+@\t\r]/)
  })
})
