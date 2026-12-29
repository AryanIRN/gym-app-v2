/**
 * Setrijen: je typt wat je deed, en alleen dat wordt opgeslagen. Wat je vorige
 * keer deed staat in grijs in de velden. Alleen War Room heeft vaste rijen: daar
 * is grijs (`ghost`) het plan, en telt dat zodra je de stap voltooit.
 */
export interface GhostSet {
  gewicht: number
  reps: number
  type?: string
}

export interface EditableSet {
  id: string
  gewicht: number | string
  reps: number | string
  type?: string
  status?: string
  /** War Room: stap voltooid */
  done?: boolean
  /** War Room: het plan voor deze set */
  ghost?: GhostSet
}

export interface CleanSet { gewicht: number; reps: number; type: string; status?: string }

let seq = 0
export const newSetId = () => `s${Date.now().toString(36)}-${++seq}`

export const emptyRow = (type = 'work', ghost?: GhostSet): EditableSet => ({ id: newSetId(), gewicht: '', reps: '', type, ...(ghost ? { ghost } : {}) })

/** Getal uit een invoerveld; komma en punt mogen allebei. */
export const num = (v: unknown) => parseFloat(String(v ?? '').replace(',', '.')) || 0

/** Alleen cijfers en één decimaalteken laten staan; intern altijd een punt. */
export function sanitizeDecimal(raw: string): string {
  const s = raw.replace(/,/g, '.').replace(/[^\d.]/g, '')
  const i = s.indexOf('.')
  return (i < 0 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '').slice(0, 2)).slice(0, 7)
}
export const showDecimal = (v: number | string) => String(v).replace('.', ',')

export const isWarm = (t?: string) => t === 'warmup' || t === 'opwarmset'

/** Vorige sessie zonder lege rijen; een PR-poging wordt nu een gewone werkset. */
export function ghostRows(raw: { gewicht?: number | string; reps?: number | string; type?: string }[] | null | undefined): GhostSet[] {
  return (Array.isArray(raw) ? raw : [])
    .map(s => ({ gewicht: num(s.gewicht), reps: num(s.reps), type: s.type === 'pr' || !s.type ? 'work' : s.type }))
    .filter(s => s.gewicht > 0 || s.reps > 0)
}

/** Is er nog niets ingevuld? */
export const isPristine = (sets: EditableSet[]) => sets.every(s => s.gewicht === '' && s.reps === '')

/** Eén lege set erbij. Na een drop- of back-offset dezelfde soort, anders een werkset. */
export const addRow = (sets: EditableSet[]): EditableSet[] => {
  const t = sets[sets.length - 1]?.type
  return [...sets, emptyRow(t === 'dropset' || t === 'backoff' ? t : 'work')]
}

const kind = (t?: string) => (isWarm(t) ? 'warmup' : !t || t === 'pr' ? 'work' : t)

/**
 * Grijs in rij i: dezelfde set van vorige keer (elke soort apart geteld). Doe je
 * er meer dan toen, dan je eigen vorige set van vandaag.
 */
export function ghostFor(sets: EditableSet[], previous: GhostSet[], i: number): GhostSet | undefined {
  const k = kind(sets[i]?.type)
  const mine = sets.slice(0, i).filter(s => kind(s.type) === k)
  const then = previous.filter(g => kind(g.type) === k)
  const last = mine.findLast(s => num(s.reps) > 0)
  return then[mine.length] ?? (last ? { gewicht: num(last.gewicht), reps: num(last.reps), type: k } : then[then.length - 1])
}

/**
 * Alleen reps getypt? Dan komt het gewicht uit het grijs erbij, zichtbaar in het
 * veld. Wis je je reps weer, dan gaat dat gewicht ook weg.
 */
export function typeReps(set: EditableSet, raw: string, ghost?: GhostSet): EditableSet {
  const reps = sanitizeDecimal(raw).slice(0, 5)
  const w = ghost?.gewicht ?? 0
  if (w > 0 && set.gewicht === '' && set.reps === '' && num(reps) > 0) return { ...set, reps, gewicht: w }
  // een getal = zelf ingevuld door de app; wat je typt is tekst
  if (w > 0 && set.gewicht === w && reps === '') return { ...set, reps, gewicht: '' }
  return { ...set, reps }
}

/** Opwarmschema: van licht naar zwaar. Een lege stang alleen als er een stang is. */
export function warmupSteps(target: number, barbell: boolean): { weight: number; reps: number; pct: number }[] {
  const at = (pct: number) => Math.round((target * pct) / 2.5) * 2.5
  const all = [
    ...(barbell ? [{ weight: 20, reps: 15, pct: 0 }] : []),
    { weight: at(0.4), reps: 10, pct: 40 },
    { weight: at(0.6), reps: 5, pct: 60 },
    { weight: at(0.8), reps: 3, pct: 80 },
    { weight: at(0.9), reps: 1, pct: 90 },
  ].filter(s => s.weight > 0 && s.weight < target && (!barbell || s.weight >= 20))
  return all.filter((s, i) => i === all.findIndex(t => t.weight === s.weight))
}

/** War Room, stap voltooid: wat je niet zelf invulde telt zoals gepland. */
export const acceptPlan = (s: EditableSet): EditableSet => ({
  ...s, done: true,
  gewicht: s.gewicht === '' && s.ghost ? s.ghost.gewicht : s.gewicht,
  reps: s.reps === '' && s.ghost ? s.ghost.reps : s.reps,
})

/** Ingevuld, dus deze rij wordt opgeslagen. */
export const isFilled = (s: EditableSet) => num(s.gewicht) > 0 || num(s.reps) > 0

/**
 * Wat er naar de database gaat: alleen rijen die je invulde, alleen
 * nette velden. In War Room vult het plan aan wat je leeg liet.
 */
export function cleanSets(sets: EditableSet[]): CleanSet[] {
  return sets
    .filter(isFilled)
    .map(s => ({
      gewicht: s.gewicht === '' ? s.ghost?.gewicht ?? 0 : num(s.gewicht),
      reps: s.reps === '' ? s.ghost?.reps ?? 0 : num(s.reps),
      type: s.type || 'work',
      ...(s.status ? { status: s.status } : {}),
    }))
}

/** Gewicht voor de schijvenhulp: wat je het laatst intypte, anders je zwaarste van vorige keer. */
export const plateTarget = (sets: EditableSet[], previous: GhostSet[] = []): number =>
  num(sets.findLast(s => num(s.gewicht) > 0)?.gewicht) || topGhost(previous)

/** Zwaarste werkset van vorige keer. */
export const topGhost = (ghost: GhostSet[]) => Math.max(0, ...ghost.filter(g => !isWarm(g.type)).map(g => g.gewicht))
