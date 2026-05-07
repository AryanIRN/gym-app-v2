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
