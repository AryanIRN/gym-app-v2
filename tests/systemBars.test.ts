import { describe, it, expect } from 'vitest'
import { isLightColor } from '@/lib/systemBars'

describe('isLightColor', () => {
  it('herkent de achtergronden van de thema’s', () => {
    expect(isLightColor('#0B0B0D')).toBe(false)  // Titan donker
    expect(isLightColor('#F3F2EE')).toBe(true)   // Titan licht
    expect(isLightColor('#E7E2F3')).toBe(true)   // Clay
    expect(isLightColor('#14090C')).toBe(false)  // Crimson
    expect(isLightColor('#070B14')).toBe(false)  // Nachtsessie
  })
  it('kan ook korte hex en rgb()', () => {
    expect(isLightColor('#fff')).toBe(true)
    expect(isLightColor('rgb(10, 10, 10)')).toBe(false)
  })
  it('geeft null bij iets onbekends', () => {
    expect(isLightColor('var(--x)')).toBeNull()
    expect(isLightColor('')).toBeNull()
  })
})
