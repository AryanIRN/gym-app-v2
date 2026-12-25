/** Hoe zwaar het voelde staat als [TAG] vooraan in de notitie. */
export type Intensity = 'easy' | 'solid' | 'fail' | 'failed'

export function splitNote(raw: string | null | undefined): { intensity: Intensity | null; note: string } {
  const note = raw || ''
  const m = /\[(EASY|SOLID|FAILED|FAIL)\]/.exec(note)
  return { intensity: m ? (m[1].toLowerCase() as Intensity) : null, note: note.replace(/\[(EASY|SOLID|FAILED|FAIL)\]/g, '').trim() }
}

export const joinNote = (intensity: Intensity | null, note: string) => (intensity ? `[${intensity.toUpperCase()}] ${note}` : note).trim()
