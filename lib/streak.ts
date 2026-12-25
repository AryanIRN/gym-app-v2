import { toLocalDateString } from '@/lib/date'

/** Maandag van de week waarin `d` valt. */
export function mondayOf(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
}

/**
 * Weken op rij waarin je minstens `min` dagen trainde, terugtellend vanaf nu.
 * De lopende week telt mee zodra hij gehaald is, maar breekt de reeks nooit:
 * op maandagochtend ben je je streak dus niet kwijt.
 */
export function weekStreak(dates: Iterable<string>, min = 1, today: Date = new Date()): number {
  const all = new Set(dates)
  const monday = mondayOf(today)
  const met = (weeksAgo: number) => {
    let n = 0
    for (let i = 0; i < 7; i++) {
      if (all.has(toLocalDateString(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - weeksAgo * 7 + i)))) n++
    }
    return n >= Math.max(1, min)
  }
  let streak = met(0) ? 1 : 0
  for (let w = 1; met(w); w++) streak++
  return streak
}
