/**
 * Schema's en weken uit de chat bewaren. De coach zet onder zijn antwoord een blok:
 *
 *   ```schema                      ```week
 *   Push A                         Maandag: Push
 *   - Bench Press | 4x6-8          - Bench Press | 4x6-8
 *   ```                            Donderdag: Pull
 *                                  - Pull Up | 3x8-10
 *                                  ```
 *
 * Zo'n blok tonen we niet als tekst maar als kaart met een opslaan-knop.
 */
import { nameKey } from '@/lib/logs'
import { KEY_MUSCLES, MUSCLE_LABEL, musclesFor } from '@/lib/muscles'

export interface CoachItem { naam: string; doel?: string }
export interface CoachSchema { naam: string; items: CoachItem[] }
/** day: 1 = maandag … 7 = zondag */
export interface CoachDay extends CoachSchema { day: number }

export const DAYS = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag']

const BLOCK = /```(schema|week)[^\S\n]*\n([\s\S]*?)```/gi
const DAY = /^(ma|di|wo|do|vr|za|zo)(?:andag|nsdag|ensdag|nderdag|ijdag|terdag|ndag)?\s*[:–-]\s*(.+)$/i
const SHORT = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']
const MAX_ITEMS = 14

/** "4x6-8", "3 sets van 10" → "4 × 6-8". Onleesbaar = geen doel. */
export function cleanTarget(raw: string | undefined): string | undefined {
  const m = /(\d{1,2})\s*(?:x|×|sets?(?:\s+van)?)\s*(\d{1,3}(?:\s*(?:-|–|tot)\s*\d{1,3})?)/i.exec(raw ?? '')
  return m ? `${Number(m[1])} × ${m[2].replace(/\s*(?:–|tot|-)\s*/i, '-')}` : undefined
}
/** Aantal sets uit een doel. */
export const targetSets = (doel: string | null | undefined) => Number(/^(\d{1,2}) ×/.exec(doel ?? '')?.[1] ?? 0)

function parseItem(line: string): CoachItem | null {
  const text = line.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '').trim()
  const [left, ...right] = text.split('|')
  // zonder streepje: "Bench Press: 4x8"
  const tail = right.length ? null : /^(.*?)[\s:–-]+(\d{1,2}\s*[x×]\s*\d.*)$/.exec(text)
  const naam = (tail ? tail[1] : left).trim()
  const doel = cleanTarget(tail ? tail[2] : right.join(' '))
  return naam ? { naam, ...(doel ? { doel } : {}) } : null
}

const isItem = (l: string) => /^[-*•]\s/.test(l)
const add = (items: CoachItem[], line: string) => {
  const it = parseItem(line)
  if (it && items.length < MAX_ITEMS && !items.some(x => nameKey(x.naam) === nameKey(it.naam))) items.push(it)
}
const title = (s: string) => s.replace(/\*\*|^#+\s*/g, '').trim().slice(0, 60)

function parseWeek(lines: string[]): CoachDay[] {
  const days: CoachDay[] = []
  let cur: CoachDay | null = null
  for (const l of lines) {
    const d = isItem(l) ? null : DAY.exec(l.replace(/\*\*|^#+\s*/g, ''))
    if (d) {
      const day = SHORT.indexOf(d[1].toLowerCase()) + 1
      cur = { day, naam: title(d[2]), items: [] }
      if (!days.some(x => x.day === day)) days.push(cur)
    } else if (cur && isItem(l)) add(cur.items, l)
  }
  return days.filter(d => d.items.length).sort((a, b) => a.day - b.day)
}

export function splitSchemas(text: string): { text: string; schemas: CoachSchema[]; weeks: CoachDay[][] } {
  const schemas: CoachSchema[] = [], weeks: CoachDay[][] = []
  for (const [, kind, body] of text.matchAll(BLOCK)) {
    const lines = body.split('\n').map(l => l.trim()).filter(Boolean)
    if (kind.toLowerCase() === 'week') {
      const w = parseWeek(lines)
      if (w.length) weeks.push(w)
      continue
    }
    const naam = title((lines.find(l => !isItem(l)) ?? 'Schema van de coach').replace(/^(naam|schema)\s*:\s*/i, ''))
    const items: CoachItem[] = []
    lines.filter(isItem).forEach(l => add(items, l))
    if (items.length) schemas.push({ naam, items })
  }
  // tijdens het binnenkomen is het blok nog niet af: verberg het begin alvast
  return { text: text.replace(BLOCK, '').replace(/```(?:s|w|$)[\s\S]*$/i, '').trim(), schemas, weeks }
}

export interface ListedExercise { naam: string; categorie: string | null }

const words = (s: string) => nameKey(s).split(/[^a-z0-9]+/).filter(Boolean).sort().join(' ')

/** Oefening uit de app bij een naam van de coach: precies, of dezelfde woorden in een andere volgorde. */
export function findExercise(naam: string, list: ListedExercise[]): ListedExercise | undefined {
  const exact = list.find(o => nameKey(o.naam) === nameKey(naam))
  if (exact) return exact
  const same = list.filter(o => words(o.naam) === words(naam))
  return same.length === 1 ? same[0] : undefined
}

/** Koppelt de namen aan oefeningen uit de app; onbekende namen apart. */
export function matchSchema(s: CoachSchema, list: ListedExercise[]) {
  const found: (ListedExercise & { doel?: string })[] = [], missing: string[] = []
  for (const it of s.items) {
    const o = findExercise(it.naam, list)
    if (!o) missing.push(it.naam)
    else if (!found.some(f => f.naam === o.naam)) found.push({ ...o, ...(it.doel ? { doel: it.doel } : {}) })
  }
  return { found, missing }
}

/** Sets per grote spiergroep in deze week, meetrainen telt half. Null als er geen aantallen bij staan. */
export function weekSets(days: { items: CoachItem[] }[]): { label: string; sets: number }[] | null {
  const n = new Map(KEY_MUSCLES.map(m => [m, 0]))
  let any = false
  for (const it of days.flatMap(d => d.items)) {
    const sets = targetSets(it.doel)
    if (!sets) continue
    any = true
    const hit = musclesFor(it.naam)
    hit.primary.forEach(m => n.has(m) && n.set(m, n.get(m)! + sets))
    hit.secondary.forEach(m => n.has(m) && n.set(m, n.get(m)! + sets / 2))
  }
  return any ? KEY_MUSCLES.map(m => ({ label: MUSCLE_LABEL[m], sets: Math.round(n.get(m)!) })) : null
}
