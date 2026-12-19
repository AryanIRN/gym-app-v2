import { describe, it, expect } from 'vitest'
import {
  cardioType, parseField, draftToRow, entryToDraft, cardioDetails, cardioExtra, dayTotals,
  favoriteCardio, lastPerType, CARDIO_TYPES, fieldHint,
} from '@/lib/cardio'

const field = (soort: string, key: string) => cardioType(soort).fields.find(f => f.key === key)!

describe('cardio-soorten', () => {
  it('elke soort heeft duur als eerste veld', () => {
    for (const t of CARDIO_TYPES) expect(t.fields[0].key).toBe('duur_min')
  })
  it('onbekende of lege soort wordt loopband (oude rijen)', () => {
    expect(cardioType(null).id).toBe('loopband')
    expect(cardioType('trampoline').id).toBe('loopband')
  })
})

describe('parseField', () => {
  it('leest komma en punt', () => {
    expect(parseField('5,5', field('loopband', 'snelheid'))).toBe(5.5)
    expect(parseField(' 6.0 ', field('loopband', 'snelheid'))).toBe(6)
  })
  it('leeg = null, onzin en buiten bereik = fout', () => {
    expect(parseField('', field('loopband', 'duur_min'))).toBeNull()
    expect(parseField('abc', field('loopband', 'duur_min'))).toBe('fout')
    expect(parseField('-3', field('loopband', 'incline'))).toBe('fout')
    expect(parseField('0', field('loopband', 'duur_min'))).toBe('fout')
    expect(parseField('99', field('loopband', 'snelheid'))).toBe('fout')
    expect(parseField('20,5', field('loopband', 'duur_min'))).toBe('fout') // hele minuten
  })
})

describe('draftToRow / entryToDraft', () => {
  it('maakt velden van een andere soort leeg', () => {
    const r = draftToRow('stairmaster', { duur_min: '15', niveau: '8', snelheid: '6' })
    expect(r.row).toEqual({ soort: 'stairmaster', duur_min: 15, niveau: 8, snelheid: null, incline: null, afstand_km: null })
  })
  it('roeien: meters worden km en terug', () => {
    const r = draftToRow('roeien', { duur_min: '10', meters: '2100' })
    expect(r.row?.afstand_km).toBe(2.1)
    expect(entryToDraft({ ...r.row!, id: 1 })).toEqual({ duur_min: '10', meters: '2100' })
  })
  it('geeft foute velden terug', () => {
    expect(draftToRow('loopband', { duur_min: 'x', snelheid: '5', incline: '99' }).errors).toEqual(['duur_min', 'incline'])
  })
  it('decimalen met komma in het formulier', () => {
    expect(entryToDraft({ soort: 'loopband', duur_min: 20, snelheid: 5.5, incline: 12 })).toEqual({ duur_min: '20', snelheid: '5,5', incline: '12' })
  })
})

describe('samenvatting', () => {
  it('loopband met afstand', () => {
    expect(cardioDetails({ soort: 'loopband', duur_min: 20, snelheid: 5.5, incline: 12 })).toBe('5,5 km/u · 12% · ≈ 1,8 km')
  })
  it('roeien met tempo per 500 m', () => {
    expect(cardioExtra({ soort: 'roeien', duur_min: 10, afstand_km: 2.4 })).toBe('2:05 /500m')
    expect(cardioDetails({ soort: 'roeien', duur_min: 10, afstand_km: 2.4, niveau: 6 })).toBe('2.400 m · Weerstand 6 · 2:05 /500m')
  })
  it('stairmaster en lege sessie', () => {
    expect(cardioDetails({ soort: 'stairmaster', duur_min: 15, niveau: 8 })).toBe('Niveau 8')
    expect(cardioDetails({ soort: 'fiets' })).toBe('')
  })
  it('dagtotaal', () => {
    expect(dayTotals([])).toBe('')
    expect(dayTotals([{ soort: 'stairmaster', duur_min: 15 }])).toBe('Stairmaster · 15 min')
    expect(dayTotals([{ soort: 'stairmaster', duur_min: 15 }, { soort: 'loopband', duur_min: 20 }])).toBe('2 sessies · 35 min')
    expect(dayTotals([{ soort: 'fiets', duur_min: null }])).toBe('Fiets')
  })
})

describe('fieldHint', () => {
  it('zegt wat er mag', () => {
    expect(fieldHint(field('roeien', 'meters'))).toBe('Meter: een heel getal van 0 t/m 100.000')
    expect(fieldHint(field('loopband', 'snelheid'))).toBe('Km/u: een getal van 0 t/m 30')
  })
})

describe('favoriet en vorige keer', () => {
  it('favoriet op minuten', () => {
    expect(favoriteCardio([])).toBeNull()
    expect(favoriteCardio([{ soort: 'loopband', duur_min: 10 }, { soort: 'loopband', duur_min: 10 }, { soort: 'fiets', duur_min: 45 }])?.id).toBe('fiets')
    expect(favoriteCardio([{ soort: null }, { soort: 'roeien' }, { soort: 'loopband' }])?.id).toBe('loopband')
  })
  it('nieuwste per soort', () => {
    const last = lastPerType([{ soort: 'fiets', n: 2 }, { soort: 'loopband', n: 1 }, { soort: 'fiets', n: 0 }])
    expect(last.fiets?.n).toBe(2)
    expect(last.loopband?.n).toBe(1)
    expect(last.roeien).toBeUndefined()
  })
})
