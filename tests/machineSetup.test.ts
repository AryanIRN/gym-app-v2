import { describe, it, expect } from 'vitest'
import { hasMachineSetup, suggestLabels, cleanSettings, parseSettings, stepValue, settingsSummary, rowIssues } from '@/lib/machineSetup'

describe('hasMachineSetup', () => {
  it('machines, kabels, smith en rek-lifts wel', () => {
    for (const n of ['Leg Extension (Machine)', 'Leg Curl (Seated)', 'Hip Thrust (Machine)', 'Fly (Pec Deck)',
      'Lat Pulldown (Wide Grip)', 'Seated Row (Cable, V-Bar)', 'Squat (Smith)', 'Lateral Raise (Cable)',
      'Squat (Barbell)', 'Bench Press (Barbell, Paused)', 'Machine Row (Horizontal Grip)', 'Calf Raise (Seated)']) {
      expect(hasMachineSetup(n), n).toBe(true)
    }
  })
  it('vrije gewichten en lichaamsgewicht niet', () => {
    for (const n of ['Bicep Curl (Dumbbell)', 'Lateral Raise (Dumbbell)', 'Pull-up', 'Plank', 'Deadlift (Conventional)', 'Shoulder Press (Dumbbell)']) {
      expect(hasMachineSetup(n), n).toBe(false)
    }
  })
})

describe('suggestLabels', () => {
  it('begint met de plekken die bij de machine horen', () => {
    expect(suggestLabels('Leg Extension (Machine)').slice(0, 3)).toEqual(['Rugleuning', 'Pad', 'Bereik'])
    expect(suggestLabels('Hip Thrust (Machine)')[0]).toBe('Pad')
    expect(suggestLabels('Lat Pulldown (Neutral Grip)')[0]).toBe('Kniepad')
    expect(suggestLabels('Fly (Cable, Low to High)')[0]).toBe('Hoogte')
    expect(suggestLabels('Squat (Barbell)')[0]).toBe('Rek')
  })
  it('geen dubbele suggesties', () => {
    const s = suggestLabels('Chest Press (Machine)')
    expect(new Set(s).size).toBe(s.length)
  })
})

describe('cleanSettings', () => {
  it('haalt lege, dubbele en te lange regels weg', () => {
    expect(cleanSettings([
      { label: ' Stoel ', value: ' 4 ' },
      { label: 'stoel', value: '5' },
      { label: 'Pad', value: '' },
      { label: '', value: '3' },
      { label: 'Een heel erg lang label hier', value: '1234567890' },
    ])).toEqual([
      { label: 'Stoel', value: '4' },
      { label: 'Een heel erg lang ', value: '123456' },
    ])
  })
  it('maximaal 8 plekken', () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ label: `P${i}`, value: String(i) }))
    expect(cleanSettings(many)).toHaveLength(8)
  })
})

describe('parseSettings', () => {
  it('accepteert alleen een lijstje', () => {
    expect(parseSettings(null)).toEqual([])
    expect(parseSettings({ label: 'x' })).toEqual([])
    expect(parseSettings([{ label: 'Stoel', value: 4 }, 'troep', null])).toEqual([{ label: 'Stoel', value: '4' }])
  })
})

describe('stepValue', () => {
  it('telt getallen en letters', () => {
    expect(stepValue('4', 1)).toBe('5')
    expect(stepValue('4', -1)).toBe('3')
    expect(stepValue('0', -1)).toBeNull()
    expect(stepValue('', 1)).toBe('1')
    expect(stepValue('B', 1)).toBe('C')
    expect(stepValue('a', -1)).toBeNull()
    expect(stepValue('3/4', 1)).toBeNull()
  })
})

it('settingsSummary', () => {
  expect(settingsSummary([{ label: 'Stoel', value: '4' }, { label: 'Pad', value: '6' }])).toBe('Stoel 4 · Pad 6')
})

describe('rowIssues', () => {
  it('meldt een stand zonder naam en een dubbele naam', () => {
    expect(rowIssues([
      { label: 'Stoel', value: '4' },
      { label: '', value: '3' },
      { label: 'stoel ', value: '5' },
      { label: 'Pad', value: '' },
      { label: '', value: '' },
    ])).toEqual([null, 'naam', 'dubbel', null, null])
  })
  it('een lege voorgestelde plek telt niet als dubbel', () => {
    expect(rowIssues([{ label: 'Pad', value: '' }, { label: 'Pad', value: '6' }])).toEqual([null, null])
  })
})
