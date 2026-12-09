import { describe, it, expect } from 'vitest'
import { buildJourney, pickStep, nextMark, spanLabel, trend, type JourneySession } from '@/lib/journey'

const s = (date: string, peak: number, peakReps = 5): JourneySession => ({ date, peak, peakReps })

describe('pickStep / nextMark', () => {
  it('kiest een ronde stap met hooguit 4 grenzen', () => {
    expect(pickStep(60, 100)).toBe(10)   // 70, 80, 90, 100
    expect(pickStep(60, 140)).toBe(20)   // 80, 100, 120, 140
    expect(pickStep(20, 27.5)).toBe(2.5)
    expect(pickStep(100, 300)).toBe(50)
  })
  it('volgende grens ligt altijd boven het record', () => {
    expect(nextMark(100, 10)).toBe(110)
    expect(nextMark(102.5, 10)).toBe(110)
    expect(nextMark(97.5, 5)).toBe(100)
  })
})

describe('spanLabel', () => {
  it('praat als een mens', () => {
    expect(spanLabel(0)).toBe('dezelfde dag')
    expect(spanLabel(1)).toBe('1 dag')
    expect(spanLabel(10)).toBe('10 dagen')
    expect(spanLabel(21)).toBe('3 weken')
    expect(spanLabel(210)).toBe('7 maanden')
    expect(spanLabel(365)).toBe('1 jaar')
    expect(spanLabel(426)).toBe('1 jaar en 2 maanden')
    expect(spanLabel(395)).toBe('1 jaar en 1 maand')
  })
})

describe('buildJourney', () => {
  const sessions = [
    s('2026-01-05', 60, 8),
    s('2026-01-12', 62.5),
    s('2026-02-02', 72.5),   // door de 70
    s('2026-02-20', 70),     // geen record
    s('2026-03-10', 80, 3),  // door de 80 (sprong +7,5)
    s('2026-04-01', 85),     // record, geen grens
    s('2026-05-01', 0),      // genegeerd
  ]
  const j = buildJourney(sessions, '2026-05-02')!

  it('start, mijlpalen en record', () => {
    expect(j.step).toBe(10)
    expect(j.nodes.map(n => [n.kind, n.weight, n.mark ?? null])).toEqual([
      ['start', 60, null],
      ['milestone', 72.5, 70],
      ['milestone', 80, 80],
      ['record', 85, null],
    ])
    expect(j.gain).toBe(25)
    expect(j.gainPct).toBe(42)
    expect(j.days).toBe(86)
  })

  it('markeert de grootste sprong', () => {
    expect(j.biggestJump).toEqual({ date: '2026-02-02', from: 62.5, to: 72.5 })
    expect(j.nodes[1].jump).toBe(10)
  })

  it('record dat ook een grens is wordt het eindpunt', () => {
    const k = buildJourney([s('2026-01-01', 60), s('2026-02-01', 70)], '2026-02-02')!
    expect(k.nodes.map(n => n.kind)).toEqual(['start', 'record'])
    expect(k.nodes[1].mark).toBe(70)
  })

  it('te weinig data → null', () => {
    expect(buildJourney([s('2026-01-01', 60)], '2026-02-01')).toBeNull()
    expect(buildJourney([s('2026-01-01', 0), s('2026-01-02', 0)], '2026-02-01')).toBeNull()
  })

  it('geen vooruitgang: alleen de start', () => {
    const k = buildJourney([s('2026-01-01', 60), s('2026-01-08', 60)], '2026-01-09')!
    expect(k.nodes).toHaveLength(1)
    expect(k.gain).toBe(0)
  })
})

describe('voorspelling', () => {
  // +2,5 kg per week, steeds een nieuw record
  const rising = Array.from({ length: 8 }, (_, i) => {
    const d = new Date(2026, 2, 2 + i * 7)
    return s(`2026-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, 80 + i * 2.5)
  })

  it('trend in kg per dag', () => {
    const t = trend(rising, '2026-04-20')!
    expect(t.slope).toBeCloseTo(2.5 / 7, 5)
  })

  it('stijgend → datum voor de volgende grens', () => {
    const j = buildJourney(rising, '2026-04-20')!
    expect(j.record.peak).toBe(97.5)
    expect(j.prediction.kind).toBe('eta')
    if (j.prediction.kind === 'eta') {
      expect(j.prediction.target).toBe(100)
      expect(j.prediction.days).toBeGreaterThan(0)
      expect(j.prediction.days).toBeLessThan(30)
    }
  })

  it('vlak en lang geen record → plateau', () => {
    const flat = [s('2026-01-05', 100), s('2026-01-20', 100), s('2026-02-10', 97.5), s('2026-03-01', 100), s('2026-03-20', 97.5)]
    const j = buildJourney([s('2025-12-01', 90), ...flat], '2026-03-25')!
    expect(j.prediction).toEqual({ kind: 'plateau', since: '2026-01-05', days: 79 })
  })

  it('te weinig recente sessies → geen voorspelling', () => {
    const j = buildJourney([s('2025-01-01', 60), s('2025-02-01', 70)], '2026-03-25')!
    expect(j.prediction.kind).toBe('none')
  })

  it('heel langzaam → "far"', () => {
    // grote stappen (25 kg) en maar +0,5 kg per maand: de volgende grens is ver weg
    const slow = [s('2025-01-01', 50), s('2025-06-01', 150), ...[150.5, 151, 151.5, 152].map((w, i) => s(`2026-0${i + 1}-01`, w))]
    const j = buildJourney(slow, '2026-04-02')!
    expect(j.step).toBe(25)
    expect(j.prediction).toEqual({ kind: 'far', target: 175 })
  })
})
