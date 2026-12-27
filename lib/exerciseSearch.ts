/** Zoeken in oefeningen: elk woord telt, in elke volgorde. Wat je vaak doet staat bovenaan. */
import { nameKey } from '@/lib/logs'

export type Usage = Map<string, number>

export function countUsage(rows: { oefening_naam: string }[]): Usage {
  const m: Usage = new Map()
  for (const r of rows) { const k = nameKey(r.oefening_naam); m.set(k, (m.get(k) ?? 0) + 1) }
  return m
}

const words = (q: string) => q.toLowerCase().split(/\s+/).filter(Boolean)
export const matchesName = (naam: string, q: string) => { const n = naam.toLowerCase(); return words(q).every(w => n.includes(w)) }

/** Gevonden oefeningen: eerst wat met je zoekterm begint, dan wat je het vaakst doet. */
export function searchExercises<T extends { naam: string }>(list: T[], q: string, usage: Usage): T[] {
  const s = q.trim().toLowerCase()
  const rank = (o: T) => usage.get(nameKey(o.naam)) ?? 0
  const starts = (o: T) => (s && o.naam.toLowerCase().startsWith(s) ? 1 : 0)
  return list
    .filter(o => matchesName(o.naam, q))
    .sort((a, b) => rank(b) - rank(a) || starts(b) - starts(a) || a.naam.localeCompare(b.naam))
}

/** Je vaste oefeningen, voor als je nog niets hebt getypt. */
export const mostUsed = <T extends { naam: string }>(list: T[], usage: Usage, n = 8): T[] =>
  searchExercises(list.filter(o => usage.has(nameKey(o.naam))), '', usage).slice(0, n)
