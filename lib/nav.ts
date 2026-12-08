/**
 * Navigatieboom van de app. De views zijn geen routes maar één state-waarde;
 * hier staat welk scherm "boven" welk ander scherm ligt, zodat de terugknop van
 * Android/de browser één niveau omhoog gaat en schermovergangen de juiste kant
 * op schuiven.
 */

/** Tabs in de onderbalk, van links naar rechts. */
const TABS = ['chat', 'workout', 'profile'] as const

const PARENT: Record<string, string> = {
  chat: 'workout',
  profile: 'workout',
  'friend-profile': 'profile-friends',
}

/** Het scherm waar "terug" naartoe gaat, of null op het beginscherm. */
export function parentOf(view: string): string | null {
  if (view === 'workout' || view === 'dashboard') return null
  if (PARENT[view]) return PARENT[view]
  // alle andere schermen (profile-*, settings, road-to-180, oude aliassen) hangen onder Profiel
  return 'profile'
}

function ancestors(view: string): string[] {
  const out: string[] = []
  for (let p = parentOf(view); p; p = parentOf(p)) out.push(p)
  return out
}

/** De tab waar een scherm onder valt. */
export function tabOf(view: string): string {
  if ((TABS as readonly string[]).includes(view)) return view
  const a = ancestors(view)
  return a.find(v => v !== 'workout' && (TABS as readonly string[]).includes(v)) ?? 'workout'
}

export type NavDirection = 'forward' | 'back' | 'none'

/**
 * Welke kant de overgang op gaat: dieper = vooruit (van rechts), omhoog =
 * terug (van links). Tussen tabs volgt het de volgorde in de onderbalk.
 */
export function navDirection(from: string, to: string): NavDirection {
  if (from === to) return 'none'
  const a = TABS.indexOf(tabOf(from) as typeof TABS[number])
  const b = TABS.indexOf(tabOf(to) as typeof TABS[number])
  if (a !== b) return b > a ? 'forward' : 'back'
  if (ancestors(from).includes(to)) return 'back'
  if (ancestors(to).includes(from)) return 'forward'
  return ancestors(to).length >= ancestors(from).length ? 'forward' : 'back'
}
