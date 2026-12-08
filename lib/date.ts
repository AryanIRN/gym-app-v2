/**
 * Returns YYYY-MM-DD for a Date in the user's local timezone.
 * Avoids the toISOString() bug where late-evening timestamps in CET roll
 * back to the previous UTC day.
 */
export function toLocalDateString(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Today's date as YYYY-MM-DD in local timezone. */
export function todayLocal(): string {
  return toLocalDateString(new Date())
}

const MONTHS_NL = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']

/**
 * Korte datum, overal hetzelfde: "4 dec" (en "4 dec '25" in een ander jaar,
 * als `withYear`). Werkt op YYYY-MM-DD en op volledige tijdstempels.
 */
export function shortDate(iso: string | null | undefined, withYear = false): string {
  if (!iso) return '—'
  const p = iso.slice(0, 10).split('-')
  if (p.length !== 3) return iso
  const base = `${parseInt(p[2], 10)} ${MONTHS_NL[parseInt(p[1], 10) - 1] ?? ''}`
  return withYear && p[0] !== String(new Date().getFullYear()) ? `${base} '${p[0].slice(2)}` : base
}
