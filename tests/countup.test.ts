// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import CountUp from '@/app/components/ui/CountUp'

describe('CountUp', () => {
  it('rendert server-side zonder window (start op 0, geen crash)', () => {
    expect(renderToStaticMarkup(createElement(CountUp, { value: 180 }))).toBe('0')
  })
  it('toont een streepje voor ongeldige waarden', () => {
    expect(renderToStaticMarkup(createElement(CountUp, { value: NaN }))).toBe('—')
  })
})
