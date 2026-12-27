/** Vragen die nu zinvol zijn, uit wat je net deed en wat er op de planning staat. */
import { hurts, PAIN } from '@/lib/coach/context'
import { splitNote } from '@/lib/intensity'

export interface Suggestion { text: string; icon: 'dumbbell' | 'heart' | 'chart' | 'trendUp' | 'layers' }
export interface RecentLog { oefening_naam: string; datum: string; notitie: string | null }

const PARTS = ['pols', 'elleboog', 'knie', 'duim', 'enkel', 'onderrug', 'nek', 'lies']

/** `recent` = de laatste twee weken, `plan` = naam van de training van vandaag. */
export function suggestionsFor(recent: RecentLog[], today: string, plan: string | null): Suggestion[] {
  const out: Suggestion[] = []
  if (recent.some(l => l.datum === today)) out.push({ text: 'Hoe ging mijn training van vandaag?', icon: 'dumbbell' })
  else if (plan) out.push({ text: `Welke gewichten pak ik vandaag bij ${plan}?`, icon: 'dumbbell' })
  else out.push({ text: 'Wat kan ik vandaag het beste trainen?', icon: 'dumbbell' })

  const sore = [...recent].sort((a, b) => b.datum.localeCompare(a.datum)).find(hurts)
  if (sore) {
    const note = splitNote(sore.notitie).note.toLowerCase()
    const part = PARTS.find(p => note.includes(p))
    if (part && PAIN.test(note)) out.push({ text: `Hoe train ik om mijn ${part} heen?`, icon: 'heart' })
  }
  if (recent.length) out.push({ text: 'Waar sta ik stil en wat doe ik eraan?', icon: 'trendUp' }, { text: 'Analyseer mijn week', icon: 'chart' })
  if (out.length < 4) out.push({ text: 'Maak een schema voor me', icon: 'layers' })
  return out.slice(0, 4)
}
