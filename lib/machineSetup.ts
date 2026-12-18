/**
 * Afstelling per machine: hoe jij een apparaat instelt (stoel 4, pad 6…).
 * Elke machine heeft zijn eigen aantal plekken, dus het is een lijstje
 * label → waarde. Opgeslagen per gebruiker per oefening in machine_settings.
 */

export interface MachineSetting { label: string; value: string }

export const MAX_SETTINGS = 8
export const MAX_LABEL = 18
export const MAX_VALUE = 6

/** Oefeningen waar je iets aan een apparaat instelt: machines, kabels, smith, rek. */
export function hasMachineSetup(naam: string): boolean {
  const n = naam.toLowerCase()
  if (/\((machine|smith|cable)\b|pec deck|\bmachine\b/.test(n)) return true
  return /leg (extension|curl|press)|hack squat|pendulum|lat pulldown|seated row|t-bar|chest supported|diverging|multi flight|abduction|adduction|calf raise \((seated|leg press)\)|back extension|hyperext|assisted|glute press|squat \(barbell\)|bench press \(barbell|incline bench press \(barbell/.test(n)
}

const GENERIC = ['Stoel', 'Rugleuning', 'Pad', 'Hendel', 'Hoogte', 'Voetplaat']

/** De plekken die bij dit soort machine horen (leeg als we het niet weten). */
export function specificLabels(naam: string): string[] {
  const n = naam.toLowerCase()
  if (/leg extension/.test(n)) return ['Rugleuning', 'Pad', 'Bereik']
  if (/leg curl \(seated\)|seated leg curl/.test(n)) return ['Rugleuning', 'Dijpad', 'Enkelpad']
  if (/leg curl/.test(n)) return ['Enkelpad', 'Bereik']
  if (/leg press|hack squat|pendulum/.test(n)) return ['Rugleuning', 'Veiligheid', 'Voetplaat']
  if (/calf/.test(n)) return ['Pad', 'Stoel']
  if (/hip thrust|glute/.test(n)) return ['Pad', 'Stoel']
  if (/abduction|adduction/.test(n)) return ['Stoel', 'Breedte']
  if (/lat pulldown|assisted/.test(n)) return ['Kniepad', 'Stoel']
  if (/back extension|hyperext/.test(n)) return ['Pad']
  if (/\(smith|squat \(barbell\)|bench press \(barbell|incline bench press \(barbell/.test(n)) return ['Rek', 'Bank', 'Veiligheid']
  if (/\(cable|cable\b/.test(n)) return ['Hoogte', 'Handvat']
  if (/pec deck|fly \(|rear delt|multi flight/.test(n)) return ['Stoel', 'Hendel']
  if (/row|diverging|chest supported/.test(n)) return ['Stoel', 'Borstpad', 'Hendel']
  if (/press|preacher|dip|crunch/.test(n)) return ['Stoel', 'Hendel', 'Rugleuning']
  return []
}

/** Logische plekken om in te stellen, de meest waarschijnlijke eerst. */
export function suggestLabels(naam: string): string[] {
  return [...new Set([...specificLabels(naam), ...GENERIC])]
}

/** Lege regels weg, alles ingekort, maximaal 8 plekken, geen dubbele labels. */
export function cleanSettings(list: MachineSetting[]): MachineSetting[] {
  const seen = new Set<string>()
  const out: MachineSetting[] = []
  for (const s of list) {
    const label = (s.label ?? '').trim().slice(0, MAX_LABEL)
    const value = String(s.value ?? '').trim().slice(0, MAX_VALUE)
    if (!label || !value) continue
    const key = label.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ label, value })
    if (out.length >= MAX_SETTINGS) break
  }
  return out
}

/** Lees wat er uit de database komt; alles wat geen geldig lijstje is wordt leeg. */
export function parseSettings(raw: unknown): MachineSetting[] {
  if (!Array.isArray(raw)) return []
  return cleanSettings(raw.filter((x): x is MachineSetting => !!x && typeof x === 'object')
    .map(x => ({ label: String(x.label ?? ''), value: String(x.value ?? '') })))
}

/**
 * +1 / −1 op een waarde: getallen tellen (ook 2,5-stappen niet: machines
 * hebben gaatjes), één letter loopt door het alfabet (A → B). Anders null.
 */
export function stepValue(value: string, dir: 1 | -1): string | null {
  const v = value.trim()
  if (v === '') return dir === 1 ? '1' : null
  if (/^-?\d+$/.test(v)) {
    const n = parseInt(v, 10) + dir
    return n < 0 ? null : String(n)
  }
  if (/^[a-z]$/i.test(v)) {
    const c = v.charCodeAt(0) + dir
    const ch = String.fromCharCode(c)
    return /^[a-z]$/i.test(ch) ? ch : null
  }
  return null
}

/** "Stoel 4 · Pad 6" — voor schermlezers en korte samenvattingen. */
export function settingsSummary(list: MachineSetting[]): string {
  return list.map(s => `${s.label} ${s.value}`).join(' · ')
}

export type RowIssue = 'naam' | 'dubbel' | null

/**
 * Wat er mis is per regel in de sheet, zodat niks stil verdwijnt:
 * een stand zonder naam, of een naam die al eerder in de lijst staat.
 * Een naam zonder stand is prima (voorgestelde plek die je niet gebruikt).
 */
export function rowIssues(rows: MachineSetting[]): RowIssue[] {
  const seen = new Set<string>()
  return rows.map(r => {
    const label = r.label.trim().toLowerCase()
    const value = r.value.trim()
    if (!label) return value ? 'naam' : null
    if (seen.has(label)) return value ? 'dubbel' : null
    if (value) seen.add(label)
    return null
  })
}
