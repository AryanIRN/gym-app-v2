/**
 * Onafgemaakt werk op dit toestel bewaren: de lopende geleide sessie en wat je
 * bij "Zelf loggen" aan het invullen bent. Android mag de app op elk moment
 * sluiten; zonder dit ben je dan je ingevulde sets kwijt.
 */
const PREFIX = 'titan_draft_'

export type DraftKind = 'session' | 'form' | 'warroom'

interface Stored<T> { user: string; at: number; data: T }

export function saveDraft<T>(kind: DraftKind, user: string, data: T): void {
  try { localStorage.setItem(PREFIX + kind, JSON.stringify({ user, at: Date.now(), data } satisfies Stored<T>)) } catch { /* opslag vol of geblokkeerd */ }
}

/** Het bewaarde concept van déze gebruiker, of null. Ouder dan `maxAge` telt niet meer mee. */
export function loadDraft<T>(kind: DraftKind, user: string, maxAge: number): { at: number; data: T } | null {
  try {
    const raw = localStorage.getItem(PREFIX + kind)
    if (!raw) return null
    const v = JSON.parse(raw) as Stored<T> | null
    if (!v || v.user !== user || typeof v.at !== 'number' || !v.data) return null
    return Date.now() - v.at > maxAge ? null : { at: v.at, data: v.data }
  } catch { return null }
}

/** Staat er iets open van deze gebruiker, hoe oud ook? */
export const hasDraft = (kind: DraftKind, user: string) => loadDraft(kind, user, Infinity) !== null

export function clearDraft(kind: DraftKind): void {
  try { localStorage.removeItem(PREFIX + kind) } catch { /* ignore */ }
}

export function clearDrafts(): void { clearDraft('session'); clearDraft('form'); clearDraft('warroom') }
