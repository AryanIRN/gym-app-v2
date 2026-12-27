/**
 * Setrijen klaarzetten en afvinken. De rijen van vorige keer staan klaar met de
 * oude waarden in grijs (`ghost`); afvinken neemt ze over. Alleen ingevulde
 * rijen worden opgeslagen, dus een rij die je overslaat telt niet mee.
 */
export interface GhostSet {
  gewicht: number
  reps: number
  type?: string
  /** wat er stond voordat je het advies overnam */
  was?: GhostSet
}

export interface EditableSet {
  id: string
  gewicht: number | string
  reps: number | string
  type?: string
  status?: string
  /** afgevinkt */
  done?: boolean
  /** voorstel in grijs: vorige keer, of je vorige set */
  ghost?: GhostSet
  /** wat er stond vóór het afvinken, om het terug te kunnen draaien */
  before?: { gewicht: number | string; reps: number | string }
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

/** Is er nog niets ingevuld of afgevinkt? Dan mogen de rijen vervangen worden. */
export const isPristine = (sets: EditableSet[]) => sets.every(s => s.gewicht === '' && s.reps === '' && !s.done)

/** Net zoveel rijen als vorige keer, met dezelfde soorten (opwarmen, drop…). */
export const rowsFromGhost = (ghost: GhostSet[]): EditableSet[] =>
  ghost.length ? ghost.map(g => emptyRow(g.type, g)) : [emptyRow()]

/** Eén set erbij, met je laatste set als voorstel in grijs. */
export function addRow(sets: EditableSet[]): EditableSet[] {
  const last = sets[sets.length - 1]
  if (!last) return [emptyRow()]
  const g = { gewicht: last.gewicht === '' ? last.ghost?.gewicht ?? 0 : num(last.gewicht), reps: last.reps === '' ? last.ghost?.reps ?? 0 : num(last.reps) }
  return [...sets, emptyRow(last.type === 'pr' ? 'work' : last.type, g.reps > 0 ? g : undefined)]
}

/** Minstens zoveel werksets als het doel van het schema; meer of andere rijen blijven staan. */
export function padRows(sets: EditableSet[], goal: number): EditableSet[] {
  let out = sets
  for (let n = sets.filter(s => !isWarm(s.type)).length; n < Math.min(goal, 10); n++) {
    const last = out[out.length - 1]
    out = last?.ghost ? [...out, emptyRow('work', { gewicht: last.ghost.gewicht, reps: last.ghost.reps })] : [...out, emptyRow()]
  }
  return out
}

/** Opwarmsets vooraan klaarzetten; opwarmsets die je nog niet deed worden vervangen. */
export function withWarmup(sets: EditableSet[], steps: { weight: number; reps: number }[]): EditableSet[] {
  const isOpenWarm = (s: EditableSet) => isWarm(s.type) && !s.done && s.gewicht === '' && s.reps === ''
  const done = sets.filter(s => isWarm(s.type) && !isOpenWarm(s))
  const rest = sets.filter(s => !isWarm(s.type))
  return [...done, ...steps.map(s => emptyRow('warmup', { gewicht: s.weight, reps: s.reps, type: 'warmup' })), ...(rest.length ? rest : [emptyRow()])]
}

/** Opwarmschema: van licht naar zwaar. `on` = standaard aangevinkt; een lege stang alleen als er een stang is. */
export function warmupSteps(target: number, barbell: boolean): { weight: number; reps: number; pct: number; on: boolean }[] {
  const at = (pct: number) => Math.round((target * pct) / 2.5) * 2.5
  const all = [
    ...(barbell ? [{ weight: 20, reps: 15, pct: 0, on: true }] : []),
    { weight: at(0.4), reps: 10, pct: 40, on: !barbell },
    { weight: at(0.6), reps: 5, pct: 60, on: true },
    { weight: at(0.8), reps: 3, pct: 80, on: true },
    { weight: at(0.9), reps: 1, pct: 90, on: false },
  ].filter(s => s.weight > 0 && s.weight < target && (!barbell || s.weight >= 20))
  return all.filter((s, i) => i === all.findIndex(t => t.weight === s.weight))
}

/** Heeft deze rij genoeg om af te vinken (zelf ingevuld of van vorige keer)? */
export function canTick(set: EditableSet): boolean {
  if (set.done) return true
  if (set.type === 'pr') return num(set.gewicht) > 0
  return num(set.reps) > 0 || (set.reps === '' && (set.ghost?.reps ?? 0) > 0)
}

/** Afvinken: lege velden krijgen de waarde van het voorstel. Nog een keer = terug. */
export function toggleDone(set: EditableSet): EditableSet {
  if (set.done) {
    const { before, ...rest } = set
    return { ...rest, ...(before ?? {}), done: false }
  }
  if (!canTick(set)) return set
  return {
    ...set,
    before: { gewicht: set.gewicht, reps: set.reps },
    gewicht: set.gewicht === '' && set.ghost ? set.ghost.gewicht : set.gewicht,
    reps: set.reps === '' && set.ghost ? set.ghost.reps : set.reps,
    done: true,
  }
}

/** Ingevuld of afgevinkt, dus deze rij wordt opgeslagen. */
export const isFilled = (s: EditableSet) => num(s.gewicht) > 0 || num(s.reps) > 0

/**
 * Wat er naar de database gaat: alleen rijen die je invulde of afvinkte, alleen
 * nette velden. Vulde je maar één van de twee in, dan telt voor het andere wat er
 * in grijs stond: wie bij een grijze 100 alleen "8" typt, bedoelt 100 × 8.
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

/** De rij waar je nu mee bezig bent: de eerste die nog niet klaar is (-1 = alles klaar). */
export const currentRow = (sets: EditableSet[]) => sets.findIndex(s => !s.done)

/** Gewicht voor de schijvenhulp: van de set die nu aan de beurt is, anders de zwaarste. */
export function plateTarget(sets: EditableSet[]): number {
  const w = (s: EditableSet) => (s.gewicht === '' ? s.ghost?.gewicht ?? 0 : num(s.gewicht))
  const cur = sets[currentRow(sets)]
  return (cur && w(cur)) || Math.max(0, ...sets.map(w))
}

/** Zwaarste werkset van vorige keer, als doel voor het opwarmschema. */
export const topGhost = (ghost: GhostSet[]) => Math.max(0, ...ghost.filter(g => !isWarm(g.type)).map(g => g.gewicht))
