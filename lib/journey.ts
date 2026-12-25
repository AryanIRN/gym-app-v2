/**
 * "De reis" van één oefening: van je eerste set via ronde mijlpalen
 * (door de 80, 90, 100 kg…) naar je huidige record, plus een voorspelling
 * wanneer je de volgende mijlpaal haalt als je in hetzelfde tempo doorgaat.
 * Puur rekenwerk; de Codex levert de sessies (één per dag, chronologisch).
 */

export interface JourneySession {
  date: string      // yyyy-mm-dd
  peak: number      // zwaarste geslaagde werkset (of meeste reps, zonder gewicht)
  peakReps: number
}

export interface Milestone {
  kind: 'start' | 'milestone' | 'record'
  date: string
  weight: number    // het echte gewicht van die dag
  reps: number
  mark?: number     // de ronde grens die je passeerde (alleen bij 'milestone')
  days: number      // dagen sinds de start
  jump?: number     // sprong t.o.v. het vorige record, als dit de grootste was
}

export type Prediction =
  | { kind: 'eta'; target: number; date: string; days: number }
  | { kind: 'far'; target: number }
  | { kind: 'plateau'; since: string; days: number }
  | { kind: 'none' }

export interface Journey {
  start: JourneySession
  record: JourneySession
  gain: number
  gainPct: number
  days: number
  step: number
  nodes: Milestone[]
  biggestJump: { date: string; from: number; to: number } | null
  prediction: Prediction
}

const DAY = 86_400_000

function parse(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}
const diffDays = (a: string, b: string) => Math.round((parse(b) - parse(a)) / DAY)
function iso(t: number): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const STEPS = { kg: [2.5, 5, 10, 20, 25, 50, 100], reps: [1, 2, 5, 10, 20, 25, 50, 100] }

/** Kleinste ronde stap waarbij er hooguit `max` grenzen tussen start en record liggen. */
export function pickStep(from: number, to: number, max = 4, unit: 'kg' | 'reps' = 'kg'): number {
  for (const s of STEPS[unit]) {
    const n = Math.floor(to / s) - Math.floor(from / s)
    if (n <= max) return s
  }
  return 100
}

/** De eerstvolgende ronde grens boven het record (minstens één stap verder). */
export function nextMark(record: number, step: number): number {
  return (Math.floor(record / step) + 1) * step
}

/** "3 weken", "7 maanden", "1 jaar en 2 maanden". */
export function spanLabel(days: number): string {
  if (days < 1) return 'dezelfde dag'
  if (days < 14) return `${days} ${days === 1 ? 'dag' : 'dagen'}`
  if (days < 61) { const w = Math.round(days / 7); return `${w} weken` }
  const months = Math.round(days / 30.44)
  if (months < 12) return `${months} maanden`
  const y = Math.floor(months / 12), m = months % 12
  const ys = `${y} jaar`
  return m ? `${ys} en ${m} ${m === 1 ? 'maand' : 'maanden'}` : ys
}

/**
 * Lineaire trend van je topgewicht over de laatste 120 dagen (minstens
 * 4 sessies over 3 weken). Geeft kg per dag en de trendwaarde vandaag.
 */
export function trend(sessions: JourneySession[], today: string): { slope: number; now: number } | null {
  const recent = sessions.filter(s => s.peak > 0 && diffDays(s.date, today) <= 120)
  if (recent.length < 4 || diffDays(recent[0].date, recent[recent.length - 1].date) < 21) return null
  const xs = recent.map(s => diffDays(today, s.date)) // ≤ 0
  const ys = recent.map(s => s.peak)
  const n = xs.length
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let num = 0, den = 0
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2 }
  if (den === 0) return null
  const slope = num / den
  return { slope, now: my - slope * mx }
}

export function buildJourney(sessions: JourneySession[], today: string, unit: 'kg' | 'reps' = 'kg'): Journey | null {
  const valid = sessions.filter(s => s.peak > 0)
  if (valid.length < 2) return null

  const start = valid[0]
  let record = start
  let runMax = start.peak
  let biggestJump: Journey['biggestJump'] = null
  const step0 = Math.max(...valid.map(s => s.peak))
  const step = pickStep(start.peak, step0, 4, unit)

  const nodes: Milestone[] = [{ kind: 'start', date: start.date, weight: start.peak, reps: start.peakReps, days: 0 }]

  for (const s of valid.slice(1)) {
    if (s.peak <= runMax) continue
    const jump = s.peak - runMax
    if (!biggestJump || jump > biggestJump.to - biggestJump.from) biggestJump = { date: s.date, from: runMax, to: s.peak }
    // passeerde deze sessie een (of meer) ronde grenzen? toon de hoogste
    const crossed = Math.floor(s.peak / step) * step
    if (crossed > runMax) {
      nodes.push({ kind: 'milestone', date: s.date, weight: s.peak, reps: s.peakReps, mark: crossed, days: diffDays(start.date, s.date) })
    }
    runMax = s.peak
    record = s
  }

  const lastNode = nodes[nodes.length - 1]
  if (record !== start && lastNode.date !== record.date) {
    nodes.push({ kind: 'record', date: record.date, weight: record.peak, reps: record.peakReps, days: diffDays(start.date, record.date) })
  } else if (lastNode.kind === 'milestone') {
    lastNode.kind = 'record'
  }
  if (biggestJump) {
    const n = nodes.find(x => x.date === biggestJump!.date)
    if (n && biggestJump.to - biggestJump.from > 0) n.jump = biggestJump.to - biggestJump.from
  }

  // voorspelling
  const target = nextMark(record.peak, step)
  let prediction: Prediction = { kind: 'none' }
  const t = trend(valid, today)
  const sinceRecord = diffDays(record.date, today)
  if (t && sinceRecord >= 42) {
    // zes weken geen nieuw record terwijl je wel traint: dat is een plateau
    prediction = { kind: 'plateau', since: record.date, days: sinceRecord }
  } else if (t && t.slope > 0.005) {
    const days = Math.max(1, Math.ceil((target - t.now) / t.slope))
    prediction = days > 365 ? { kind: 'far', target } : { kind: 'eta', target, days, date: iso(parse(today) + days * DAY) }
  }

  const gain = Math.round((record.peak - start.peak) * 100) / 100
  return {
    start,
    record,
    gain,
    gainPct: start.peak > 0 ? Math.round((gain / start.peak) * 100) : 0,
    days: diffDays(start.date, record.date),
    step,
    nodes,
    biggestJump,
    prediction,
  }
}
