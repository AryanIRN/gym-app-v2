/**
 * Licht/donker. 'auto' volgt de instelling van je telefoon en schakelt live mee
 * (bv. 's avonds automatisch naar donker).
 */
export type ModePref = 'dark' | 'light' | 'auto'

const query = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null)
let listener: ((e: MediaQueryListEvent) => void) | null = null

const set = (m: 'dark' | 'light') => document.documentElement.setAttribute('data-mode', m)

export function readModePref(): ModePref {
  try {
    const v = localStorage.getItem('titan_mode')
    return v === 'light' || v === 'auto' ? v : 'dark'
  } catch { return 'dark' }
}

/** Zet data-mode op <html>; bij 'auto' blijft hij de telefoon volgen. */
export function applyModePref(pref: ModePref) {
  const mq = query()
  if (listener && mq) { mq.removeEventListener('change', listener); listener = null }
  if (pref !== 'auto') { set(pref); return }
  set(mq?.matches ? 'light' : 'dark')
  if (mq) {
    listener = e => set(e.matches ? 'light' : 'dark')
    mq.addEventListener('change', listener)
  }
}
