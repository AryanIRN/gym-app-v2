/** Van het vragenlijstje naar een gewone vraag in de chat. */
import { DAYS } from '@/lib/coachSchema'

export type Goal = 'sterker' | 'spieren' | 'allebei' | 'fitter'
export const GOALS: { id: Goal; label: string; text: string }[] = [
  { id: 'sterker', label: 'Sterker worden', text: 'sterker worden' },
  { id: 'spieren', label: 'Meer spier', text: 'meer spiermassa' },
  { id: 'allebei', label: 'Allebei', text: 'sterker worden en meer spiermassa' },
  { id: 'fitter', label: 'Fit blijven', text: 'fit blijven' },
]
export const MINUTES = [30, 45, 60, 75, 90]

export function weekQuestion(q: { days: number[]; goal: Goal; minutes: number; extra: string }): string {
  const d = [...q.days].sort((a, b) => a - b).map(x => DAYS[x - 1])
  const list = d.length > 1 ? `${d.slice(0, -1).join(', ')} en ${d.at(-1)}` : d[0]
  const extra = q.extra.replace(/\s+/g, ' ').trim()
  return `Maak een weekschema voor me op ${list}. Doel: ${GOALS.find(g => g.id === q.goal)!.text}. Hooguit ${q.minutes} minuten per training.${extra ? ` Let op: ${extra}` : ''}`
}

/** Dagen die al aan staan in het lijstje: je week, anders de dagen waarop je laatst trainde. */
export function usualDays(week: number[], dates: string[]): number[] {
  if (week.length) return [...new Set(week)].sort()
  return [...new Set(dates.map(d => new Date(d + 'T12:00:00Z').getUTCDay() || 7))].sort()
}
