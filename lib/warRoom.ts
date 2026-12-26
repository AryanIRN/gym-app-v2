/**
 * War Room: van fase naar stappen met echte sets, en van stappen naar logs.
 * De sets staan als getallen klaar (geen tekst waar later weer cijfers uit
 * gehaald moeten worden), dus wat je ziet is wat er wordt opgeslagen.
 */
import { cleanSets, emptyRow, isFilled, isWarm, toggleDone, type CleanSet, type EditableSet, type GhostSet } from '@/lib/setRows'
import { bestOf, mergeBest, NO_BEST, type Best } from '@/lib/records'
import type { SetData } from '@/app/types'
import type { WarRoomPhase } from '@/app/components/features/workout/RoadTo180/config'

export interface RoadStep {
  type: 'warmup' | 'main' | 'acc'
  title: string
  /** grote regel op de kaart: "145 kg × 1" of "3 sets van 8" */
  work: string
  desc: string
  objective?: string
  warning?: string
  badge?: string
  /** de sets van deze stap; leeg = alleen tekst, er valt niks te loggen */
  sets: GhostSet[]
  /** rust na een set van deze stap, in seconden */
  rest: number
}

export type Signal = 'easy' | 'solid' | 'fail' | 'failed'

/** Wat je tot nu toe deed in deze War Room-training. */
export interface RoadWork {
  /** sets per stap; ontbreekt een stap, dan staat hij nog precies zoals gepland */
  rows: Record<number, EditableSet[]>
  done: number[]
  signals: Record<number, Signal>
  prs: Record<number, boolean>
  /** al opgeslagen logs, zodat opnieuw proberen niets dubbel opslaat */
  mainId?: string | number
  accId?: string | number
}

export const NO_WORK: RoadWork = { rows: {}, done: [], signals: {}, prs: {} }

const to5 = (n: number) => Math.round(n / 5) * 5
const kg = (n: number) => String(n).replace('.', ',')
const line = (s: GhostSet) => `${kg(s.gewicht)} kg × ${s.reps}`

/** Lichte sets hebben minder rust nodig. */
export const warmupRest = (w: number) => (w <= 60 ? 60 : w <= 100 ? 120 : 180)

/** "5-8" → 5: de ondergrens is het minimum dat je hoort te halen. */
export function lowReps(text: string): number {
  const m = /\d+/.exec(text)
  return m ? parseInt(m[0], 10) : 0
}

/** "3 sets x 8 reps", "3x12", "3 sets tot falen (50kg+)" → aantallen; null = geen sets in de tekst. */
export function parseSets(text: string): { sets: number; reps: number; gewicht: number } | null {
  const t = text.toLowerCase().replace(/,/g, '.')
  const weight = /(\d+(?:\.\d+)?)\s*kg/.exec(t)
  const rest = weight ? t.replace(weight[0], ' ') : t
  const sets = /(\d+)\s*(?:sets?|series?)\b/.exec(rest) ?? /(\d+)\s*[x×]/.exec(rest)
  if (!sets) return null
  const reps = /(?:sets?|series?)?\s*(?:[x×]|van|of)\s*(\d+)/.exec(rest.slice(sets.index + sets[1].length)) ?? /(\d+)(?:\s*[-–]\s*\d+)?\s*reps?/.exec(rest)
  const n = parseInt(sets[1], 10)
  return n > 0 ? { sets: Math.min(n, 10), reps: reps ? parseInt(reps[1], 10) : 0, gewicht: weight ? parseFloat(weight[1]) : 0 } : null
}

/** Extra oefening: aantal sets en reps uit het plan, gewicht van je vorige keer. */
export function accessorySets(text: string, previous: GhostSet[] = []): GhostSet[] {
  const p = parseSets(text)
  if (!p) return []
  const before = previous.filter(s => !isWarm(s.type))
  return Array.from({ length: p.sets }, (_, i) => {
    const last = before[Math.min(i, before.length - 1)]
    return { gewicht: last?.gewicht || p.gewicht, reps: p.reps || last?.reps || 0, type: 'work' }
  })
}

export function buildSteps(ph: WarRoomPhase, goal: number, previousAcc: GhostSet[] = []): RoadStep[] {
  const steps: RoadStep[] = []
  const boss = ph.kind === 'boss'
  const warm = (title: string, gewicht: number, reps: number, x: Partial<RoadStep> & { desc: string }) => {
    const set = { gewicht, reps, type: 'warmup' }
    steps.push({ type: 'warmup', title, work: line(set), sets: [set], rest: warmupRest(gewicht), ...x })
  }
  const single = (title: string, gewicht: number, x: Partial<RoadStep> & { desc: string }) => {
    const set = { gewicht, reps: 1, type: 'work' }
    steps.push({ type: 'main', title, work: line(set), sets: [set], rest: boss ? 300 : 180, ...x })
  }

  if (ph.kind === 'deload') {
    warm('Activatie', 20, 20, { desc: 'Bloedtoevoer naar de polsen.', objective: 'Mobiliteit' })
    warm('Lichte pomp', Math.max(20, to5(ph.workWeight * 0.75)), 10, { desc: 'Focus op techniek.', objective: 'Techniek' })
    single('Deload-single', ph.topSingle, { desc: 'Snelheid boven gewicht.', objective: 'Snelheid' })
  } else {
    const top = boss ? goal : ph.topSingle
    warm('Activatie', 20, 20, { desc: 'Polsen losmaken, schouderbladen vastzetten.', objective: 'Klaarzetten' })
    // bij een licht doel vallen de tussenstappen onder de lege stang (20 kg): dan zijn ze zinloos
    const ladder: [string, number, number, Partial<RoadStep> & { desc: string }][] = [
      ['Scherp zetten', to5(top * 0.45), 8, { desc: 'Focus op explosiviteit.', objective: 'Explosief' }],
      ['Opbouwen', to5(top * 0.7), 3, { desc: 'Zet je schrap. Leg drive activeren.', objective: 'Drive' }],
      ['Voelset', to5(top * 0.88), 1, { desc: 'Eén perfecte rep. Voel het gewicht.', objective: 'Voelen', warning: 'Polsbanden strak' }],
    ]
    for (const [title, w, reps, x] of ladder) if (w > 20 && w < top) warm(title, w, reps, x)
    if (boss) {
      const gate = to5(goal - 20)
      if (gate > 20) warm('Laatste check', gate, 1, { desc: 'Laatste techniekcheck.', objective: 'Bijna', warning: '5 min rust', rest: 300 })
      single(`De ${kg(goal)} kg-poging`, goal, { desc: 'Nu of nooit.', objective: 'Eindbaas', badge: 'D-day' })
    } else {
      single('Topsingle', ph.topSingle, { desc: '100% focus. Geen twijfel.', objective: 'Uitvoeren' })
      const reps = lowReps(ph.workReps)
      if (ph.workWeight > 0 && ph.workSets > 0 && reps > 0) {
        steps.push({
          type: 'main', title: 'Volume', work: `${kg(ph.workWeight)} kg × ${ph.workReps}`,
          desc: ph.workReps.trim() === String(reps) ? 'Consistentie wint.' : `Haal minstens ${reps} per set. Meer gedaan? Pas je reps aan.`,
          objective: 'Volume', badge: `${ph.workSets} ${ph.workSets === 1 ? 'set' : 'sets'}`, rest: 180,
          sets: Array.from({ length: Math.min(ph.workSets, 10) }, () => ({ gewicht: ph.workWeight, reps, type: 'work' })),
        })
      }
    }
  }

  if (ph.accessory.trim()) {
    steps.push({
      type: 'acc', title: ph.accessory.trim(), badge: 'Extra', work: ph.accSets.trim() || 'Naar eigen gevoel', desc: ph.accDesc, objective: 'Spiergroei',
      rest: 90, sets: accessorySets(ph.accSets, previousAcc),
    })
  }
  return steps
}

/** De rijen op de kaart: wat je al invulde, anders het plan in grijs. */
export const planRows = (step: RoadStep): EditableSet[] => step.sets.map(s => emptyRow(s.type, s))

/** "Stap voltooid": alles wat nog openstaat telt zoals gepland. */
export const tickAll = (rows: EditableSet[]): EditableSet[] => rows.map(r => (r.done || isFilled(r) ? { ...r, done: true } : toggleDone(r)))

/** Sets van één stap zoals ze opgeslagen worden, met "hoe ging het" en PR-poging erin. */
function stepSets(step: RoadStep, rows: EditableSet[], signal: Signal | undefined, pr: boolean): CleanSet[] {
  const clean = cleanSets(rows)
  return clean.map((s, i) => ({
    gewicht: s.gewicht, reps: s.reps,
    type: step.type === 'warmup' ? 'warmup' : pr && i === 0 ? 'pr' : 'work',
    // bij meer sets mislukte de laatste; de sets ervoor heb je gewoon gedaan
    status: signal === 'failed' && i < clean.length - 1 ? 'solid' : signal ?? 'solid',
  }))
}

export interface RoadLogs { main: CleanSet[]; acc: CleanSet[]; note: string; accNote: string }

/** Alles wat je deed: hoofdlift en extra oefening apart. */
export function buildLogs(steps: RoadStep[], work: RoadWork, phaseName: string): RoadLogs {
  const main: CleanSet[] = [], acc: CleanSet[] = []
  let pr: Signal | null = null
  let accSignal: Signal | undefined
  steps.forEach((step, i) => {
    const sets = work.rows[i] ? stepSets(step, work.rows[i], work.signals[i], !!work.prs[i]) : []
    if (!sets.length) return
    if (step.type === 'acc') { acc.push(...sets); accSignal = work.signals[i] } else main.push(...sets)
    if (work.prs[i] && !pr) pr = work.signals[i] ?? 'solid'
  })
  const tag = pr === 'failed' ? '[FAILED]' : pr ? '[SUCCESS]' : '[WORK]'
  return {
    main, acc,
    note: `${tag} ${phaseName}`,
    accNote: `${accSignal ? `[${accSignal.toUpperCase()}] ` : ''}War Room: ${phaseName}`,
  }
}

/** Je record op de hoofdlift. Oude mislukte logs zonder status per set tellen niet mee. */
export function roadRecord(logs: { sets_data: SetData[] | null; notitie?: string | null }[]): Best {
  return logs.reduce((best, l) => {
    const sets = Array.isArray(l.sets_data) ? l.sets_data : []
    const note = (l.notitie ?? '').toLowerCase()
    const failed = (note.includes('[failed]') || note.includes('mislukt')) && !sets.some(s => s.status)
    return failed ? best : mergeBest(best, bestOf(sets))
  }, NO_BEST)
}
