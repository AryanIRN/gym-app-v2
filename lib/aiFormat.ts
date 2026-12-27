/** Kleine stukken tekst voor de coach, los van de database zodat ze te testen zijn. */
import { cardioDetails, cardioType, nlNum, type CardioEntry } from '@/lib/cardio'

/** Cardio van de afgelopen weken: totaal en de laatste sessies. */
export function cardioLines(list: (Partial<CardioEntry> & { datum: string })[], short: (iso: string) => string): string | null {
  if (!list.length) return null
  const min = list.reduce((n, e) => n + (e.duur_min ?? 0), 0)
  const last = [...list].sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 8).map(e => {
    const extra = cardioDetails(e)
    return `${short(e.datum)}: ${cardioType(e.soort).naam}${e.duur_min ? ` ${e.duur_min} min` : ''}${extra ? ` (${extra})` : ''}`
  })
  return `CARDIO (laatste 4 weken): ${list.length} ${list.length === 1 ? 'sessie' : 'sessies'}${min ? `, ${min} minuten` : ''}.\n${last.join('\n')}`
}

/** Verloop van je lichaamsgewicht: begin, ongeveer een maand terug, en nu. */
export function weightLine(rows: { datum: string; gewicht: number | string }[], short: (iso: string) => string): string | null {
  const r = rows.map(x => ({ datum: x.datum, kg: Number(x.gewicht) })).filter(x => x.kg > 0).sort((a, b) => a.datum.localeCompare(b.datum))
  if (r.length < 2) return null
  const first = r[0], last = r[r.length - 1]
  const t = (iso: string) => Date.parse(iso) / 86_400_000
  const month = r.filter(x => x !== first && x !== last && t(last.datum) - t(x.datum) >= 25).pop()
  const diff = Math.round((last.kg - first.kg) * 10) / 10
  const pts = [first, ...(month ? [month] : []), last].map(x => `${nlNum(x.kg)}kg (${short(x.datum)})`).join(' → ')
  return `LICHAAMSGEWICHT: ${pts}. Verschil: ${diff > 0 ? '+' : ''}${nlNum(diff)}kg in ${Math.round(t(last.datum) - t(first.datum))} dagen.`
}
