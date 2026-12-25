/**
 * Onthoudt welke tijdelijke id (van een offline toegevoegde rij) welke echte id
 * kreeg. Een scherm dat al open stond kent alleen de tijdelijke; zonder deze
 * lijst zou een wijziging daarop niets meer raken en stil verloren gaan.
 */
const KEY = 'titan_id_map'
const MAX = 300

function load(): [string, string][] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v : []
  } catch { return [] }
}

export function rememberId(temp: number, real: unknown): void {
  try { localStorage.setItem(KEY, JSON.stringify([...load(), [String(temp), String(real)]].slice(-MAX))) } catch { /* ignore */ }
}

/** Vervangt bekende tijdelijke ids in een url of JSON-tekst. */
export function resolveIds(text: string): string {
  if (!/-\d{13,}/.test(text)) return text
  const map = new Map(load())
  return text.replace(/-\d{13,}/g, m => map.get(m) ?? m)
}
