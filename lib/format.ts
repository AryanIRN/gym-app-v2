/**
 * Getallen overal op dezelfde Nederlandse manier: 82,4 · 102,5 · 1.250
 * Rondt af (geen 82.80000000000001) en laat overbodige nullen weg.
 */
const cache = new Map<number, Intl.NumberFormat>()
const fmt = (digits: number) => {
  let f = cache.get(digits)
  if (!f) { f = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: digits }); cache.set(digits, f) }
  return f
}

/** Getal in NL-notatie; standaard max. 2 decimalen (1,25 kg-schijven). */
export function nl(value: number | string | null | undefined, digits = 2): string {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? '').replace(',', '.'))
  if (!Number.isFinite(n)) return '—'
  return fmt(digits).format(n)
}

/** Volume: onder 1000 in kg (1.250 kg wordt 1,3 t). */
export function volume(kg: number): { value: string; unit: 'kg' | 't' } {
  return kg >= 1000 ? { value: nl(kg / 1000, 1), unit: 't' } : { value: nl(Math.round(kg), 0), unit: 'kg' }
}
