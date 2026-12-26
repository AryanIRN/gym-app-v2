/**
 * Spierkaart: welke spieren raakt een oefening, en hoeveel heb je ze de
 * afgelopen week getraind? Oefeningen worden herkend op hun naam (NL + EN);
 * lukt dat niet, dan valt het terug op de categorie (Borst, Rug, Benen…).
 */
import type { SetData } from '@/app/types'
import { isWarmupSet, toNumber } from '@/lib/stats'

export type MuscleId =
  | 'chest' | 'delts' | 'rearDelts' | 'biceps' | 'triceps' | 'forearms'
  | 'abs' | 'obliques' | 'traps' | 'lats' | 'lowerBack'
  | 'glutes' | 'quads' | 'hamstrings' | 'calves'

export const MUSCLES: { id: MuscleId; label: string; side: 'front' | 'back' | 'both' }[] = [
  { id: 'chest', label: 'Borst', side: 'front' },
  { id: 'delts', label: 'Schouders', side: 'front' },
  { id: 'rearDelts', label: 'Achterkant schouders', side: 'back' },
  { id: 'biceps', label: 'Biceps', side: 'front' },
  { id: 'triceps', label: 'Triceps', side: 'back' },
  { id: 'forearms', label: 'Onderarmen', side: 'both' },
  { id: 'abs', label: 'Buik', side: 'front' },
  { id: 'obliques', label: 'Zijbuik', side: 'front' },
  { id: 'traps', label: 'Trapezius', side: 'back' },
  { id: 'lats', label: 'Rug (lats)', side: 'back' },
  { id: 'lowerBack', label: 'Onderrug', side: 'back' },
  { id: 'glutes', label: 'Billen', side: 'back' },
  { id: 'quads', label: 'Quadriceps', side: 'front' },
  { id: 'hamstrings', label: 'Hamstrings', side: 'back' },
  { id: 'calves', label: 'Kuiten', side: 'both' },
]
export const MUSCLE_LABEL = Object.fromEntries(MUSCLES.map(m => [m.id, m.label])) as Record<MuscleId, string>

/** De grote spiergroepen die je elke week wilt raken: die komen in "vergeten". */
export const KEY_MUSCLES: MuscleId[] = ['chest', 'lats', 'delts', 'quads', 'hamstrings', 'glutes', 'biceps', 'triceps']

export interface MuscleHit { primary: MuscleId[]; secondary: MuscleId[] }

type Rule = [RegExp, MuscleId[], MuscleId[]]

// Volgorde telt: specifiek vóór algemeen (leg curl vóór curl, reverse fly vóór fly…).
const RULES: Rule[] = [
  [/treadmill|loopband|stairmaster|trap ?machine|fiets|bike|cycling|elliptical|crosstrainer|hardlop|\brun/, [], []],
  [/back ext|hyperext|superman|rugstrek/, ['lowerBack'], ['glutes', 'hamstrings']],
  [/hip thrust|glute|bridge|\bbil|abduct/, ['glutes'], ['hamstrings']],
  [/romanian|\brdl\b|stiff|good ?morning/, ['hamstrings', 'glutes'], ['lowerBack']],
  [/deadlift|trap ?bar|rack pull/, ['glutes', 'hamstrings', 'lowerBack'], ['traps', 'lats', 'forearms', 'quads']],
  [/leg ?curl|hamstring|nordic/, ['hamstrings'], []],
  [/leg ?ext|been ?strek/, ['quads'], []],
  [/clean|snatch|jerk|thruster/, ['quads', 'glutes', 'delts'], ['traps', 'hamstrings']],
  [/calf|kuit/, ['calves'], []],
  [/squat|kniebuig|leg ?press|beenpers|lunge|split|step.?up|hack|goblet|pistol|uitval/, ['quads', 'glutes'], ['hamstrings']],
  [/pull.?up|chin.?up|optrek|lat.?pull|pull.?down|pullover|cable pull/, ['lats'], ['biceps', 'rearDelts']],
  [/face.?pull|rear delt|reverse (fly|pec)|achterkant schouder/, ['rearDelts'], ['traps']],
  [/upright/, ['delts', 'traps'], []],
  [/row|roei|t-?bar|pendlay/, ['lats', 'traps'], ['biceps', 'rearDelts']],
  [/shrug/, ['traps'], ['forearms']],
  [/lateral|side raise|zijwaarts|upright/, ['delts'], ['traps']],
  [/front raise/, ['delts'], []],
  [/tricep|push.?down|skull|french|kickback|close.?grip|extension/, ['triceps'], []],
  [/overhead|\bohp\b|military|shoulder|schouder|arnold|push press|landmine/, ['delts'], ['triceps', 'traps']],
  [/leg raise|knee raise|toes to bar|hanging/, ['abs'], ['obliques']],
  [/oblique|russian twist|woodchop|side plank|pallof|zijbuik/, ['obliques'], ['abs']],
  [/crunch|sit.?up|plank|\babs?\b|buik|rollout|hollow|v.?up|dead ?bug/, ['abs'], ['obliques']],
  [/forearm|fore arm|voorarm|onderarm|wrist|farmer/, ['forearms'], ['traps']],
  [/hammer/, ['biceps', 'forearms'], []],
  [/curl|bicep/, ['biceps'], ['forearms']],
  [/fly|flye|pec ?deck|crossover|cable cross|vlinder/, ['chest'], ['delts']],
  [/\bdips?\b/, ['chest', 'triceps'], ['delts']],
  [/bench|bankdruk|chest|borst|push.?up|opdruk|incline|decline|floor press|press/, ['chest'], ['triceps', 'delts']],
]

const BY_CATEGORY: Record<string, MuscleHit> = {
  borst: { primary: ['chest'], secondary: ['triceps', 'delts'] },
  rug: { primary: ['lats'], secondary: ['traps', 'biceps'] },
  benen: { primary: ['quads', 'glutes'], secondary: ['hamstrings'] },
  schouders: { primary: ['delts'], secondary: ['traps'] },
  armen: { primary: ['biceps', 'triceps'], secondary: ['forearms'] },
  buik: { primary: ['abs'], secondary: ['obliques'] },
  core: { primary: ['abs'], secondary: ['obliques'] },
}

/** Welke spieren een oefening raakt. Leeg als hij niet te herkennen is (bv. cardio). */
export function musclesFor(naam: string, categorie?: string | null): MuscleHit {
  const n = ` ${naam.toLowerCase().trim()} `
  if ((categorie ?? '').toLowerCase().trim() === 'cardio') return { primary: [], secondary: [] }
  for (const [re, primary, secondary] of RULES) {
    if (re.test(n)) return { primary, secondary }
  }
  return BY_CATEGORY[(categorie ?? '').toLowerCase().trim()] ?? { primary: [], secondary: [] }
}

/** "Chest Press (Machine)" → "chest press": dezelfde beweging, ander apparaat. */
const movement = (naam: string) => naam.toLowerCase().replace(/\(.*?\)/g, '').trim()

/** Oefeningen voor dezelfde spieren, beste vervanger eerst (dezelfde beweging op iets anders wint). */
export function alternatives<T extends { naam: string; categorie?: string | null }>(naam: string, categorie: string | null | undefined, list: T[], max = 6): T[] {
  const mine = musclesFor(naam, categorie)
  if (!mine.primary.length) return []
  const own = naam.toLowerCase()
  return list
    .filter(o => o.naam.toLowerCase() !== own)
    .map(o => {
      const m = musclesFor(o.naam, o.categorie)
      const shared = m.primary.filter(x => mine.primary.includes(x)).length
      if (!shared) return { o, score: 0 }
      const all = new Set([...m.primary, ...mine.primary]).size
      const helpers = m.secondary.filter(x => mine.secondary.includes(x)).length
      return { o, score: (shared / all) * 3 + helpers * 0.2 + (movement(o.naam) === movement(naam) ? 4 : 0) }
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score || a.o.naam.localeCompare(b.o.naam))
    .slice(0, max)
    .map(x => x.o)
}

/* ── belasting per spier ──────────────────────────────────────────────── */

export interface MuscleLog { oefening_naam: string; categorie?: string | null; datum: string; sets_data: SetData[] | null }

export interface MuscleStat {
  id: MuscleId
  /** gewogen sets in het venster: primair 1, secundair 0,5 */
  sets: number
  /** tonnage van de sets waarin deze spier primair werkte */
  volume: number
  last: string | null
  daysAgo: number | null
  level: 0 | 1 | 2 | 3 | 4
  recovering: boolean
  exercises: { naam: string; sets: number }[]
}

function diffDays(a: string, b: string): number {
  const p = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime() }
  return Math.round((p(b) - p(a)) / 86_400_000)
}

/** 0 = niets, 1 = <4, 2 = 4–7, 3 = 8–11, 4 = 12+ sets (≈ een stevige trainingsweek). */
export function levelFor(sets: number): MuscleStat['level'] {
  if (sets <= 0) return 0
  if (sets < 4) return 1
  if (sets < 8) return 2
  if (sets < 12) return 3
  return 4
}

/**
 * Sets per spier over de laatste `windowDays` dagen (t/m vandaag), plus wanneer
 * je elke spier voor het laatst primair trainde (uit alle meegegeven logs).
 */
export function muscleLoad(logs: MuscleLog[], today: string, windowDays = 7): Record<MuscleId, MuscleStat> {
  const out = {} as Record<MuscleId, MuscleStat>
  const ex = {} as Record<MuscleId, Map<string, { naam: string; sets: number }>>
  for (const m of MUSCLES) {
    out[m.id] = { id: m.id, sets: 0, volume: 0, last: null, daysAgo: null, level: 0, recovering: false, exercises: [] }
    ex[m.id] = new Map()
  }

  for (const log of logs) {
    const ago = diffDays(log.datum, today)
    if (ago < 0) continue
    const work = (Array.isArray(log.sets_data) ? log.sets_data : [])
      .filter(s => !isWarmupSet(s) && s.status !== 'failed' && s.status !== 'fail' && toNumber(s.reps) > 0)
    if (!work.length) continue
    const hit = musclesFor(log.oefening_naam, log.categorie)
    const vol = work.reduce((sum, s) => sum + toNumber(s.gewicht) * toNumber(s.reps), 0)

    for (const id of hit.primary) {
      const st = out[id]
      if (!st.last || log.datum > st.last) st.last = log.datum
    }
    if (ago >= windowDays) continue

    const add = (id: MuscleId, w: number) => {
      out[id].sets += work.length * w
      const key = log.oefening_naam.trim().toLowerCase()
      const e = ex[id].get(key) ?? { naam: log.oefening_naam.trim(), sets: 0 }
      e.sets += work.length
      ex[id].set(key, e)
    }
    hit.primary.forEach(id => { add(id, 1); out[id].volume += vol })
    hit.secondary.forEach(id => add(id, 0.5))
  }

  for (const m of MUSCLES) {
    const st = out[m.id]
    st.sets = Math.round(st.sets * 2) / 2
    st.volume = Math.round(st.volume)
    st.daysAgo = st.last ? diffDays(st.last, today) : null
    st.level = levelFor(st.sets)
    st.recovering = st.daysAgo !== null && st.daysAgo <= 1 && st.sets >= 3
    st.exercises = [...ex[m.id].values()].sort((a, b) => b.sets - a.sets)
  }
  return out
}

/**
 * Grote spiergroepen die je minstens `days` dagen niet gericht trainde (of
 * nooit), en die deze week ook niet genoeg meetrainden via andere oefeningen.
 */
export function forgotten(load: Record<MuscleId, MuscleStat>, days = 8): MuscleStat[] {
  return KEY_MUSCLES
    .map(id => load[id])
    .filter(s => (s.daysAgo === null || s.daysAgo >= days) && s.sets < 3)
    .sort((a, b) => (b.daysAgo ?? 999) - (a.daysAgo ?? 999))
}

/** "vandaag", "gisteren", "3 dagen geleden", "niet in 4 weken". */
export function agoLabel(daysAgo: number | null, horizon = 28): string {
  if (daysAgo === null) return `niet in ${Math.round(horizon / 7)} weken`
  if (daysAgo === 0) return 'vandaag'
  if (daysAgo === 1) return 'gisteren'
  return `${daysAgo} dagen geleden`
}
