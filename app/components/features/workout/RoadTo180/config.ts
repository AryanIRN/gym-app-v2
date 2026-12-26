// War Room configuratie: alles wat vroeger hardcoded in constants.ts stond
// (doel, datum, oefening, fases) is nu per gebruiker instelbaar en wordt in
// Supabase bewaard (tabel war_room_config, één JSONB-rij per gebruiker).
import { supabase } from '@/lib/supabase'

export type PhaseKind = 'normal' | 'deload' | 'boss'

export interface WarRoomPhase {
  name: string
  kind: PhaseKind
  startDate: string   // YYYY-MM-DD, inclusief
  endDate: string     // YYYY-MM-DD, inclusief
  topSingle: number
  workWeight: number
  workSets: number
  workReps: string
  focus: string
  accessory: string
  accSets: string
  accDesc: string
}

export interface WarRoomConfig {
  exercise: string    // hoofdlift, bv. "Bench Press"
  category: string    // log-categorie, bv. "Borst"
  goal: number        // doelgewicht in kg
  baseWeight: number  // startpunt van de progressiebalk
  targetDate: string  // YYYY-MM-DD van de recordpoging
  phases: WarRoomPhase[]
}

export const DEFAULT_WAR_ROOM_CONFIG: WarRoomConfig = {
  exercise: 'Bench Press (Barbell)',
  category: 'Borst',
  goal: 180,
  baseWeight: 100,
  targetDate: '2026-06-08',
  phases: [
    {
      name: 'Fase 1: De Comeback (Massa)',
      kind: 'normal',
      startDate: '2026-03-15',
      endDate: '2026-04-12',
      topSingle: 145,
      workWeight: 130,
      workSets: 3,
      workReps: '5-8',
      focus: 'Pols testen. Volume draaien op 130kg. Easy? Volgende week +2.5kg.',
      accessory: 'Incline Chest Press (Dumbbell)',
      accSets: '3 sets tot falen (50kg+)',
      accDesc: 'Bouw die dikke shelf. Push tot falen.',
    },
    {
      name: 'Fase 2: Kracht-Transitie',
      kind: 'normal',
      startDate: '2026-04-13',
      endDate: '2026-05-10',
      topSingle: 155,
      workWeight: 140,
      workSets: 3,
      workReps: '3-5',
      focus: 'Kwaliteit en stabiliteit. Kleinere sprongen bovenin.',
      accessory: 'Bench Press (Barbell, Close Grip)',
      accSets: '3 sets x 6 reps',
      accDesc: 'Triceps lockout voor de laatste 10cm.',
    },
    {
      name: 'Fase 3: De Peak',
      kind: 'normal',
      startDate: '2026-05-11',
      endDate: '2026-05-31',
      topSingle: 165,
      workWeight: 150,
      workSets: 2,
      workReps: '2',
      focus: 'Zenuwstelsel laten wennen aan zware load. Geen falen hier.',
      accessory: 'Tricep Pushdown (Rope)',
      accSets: '3 sets x 12 reps',
      accDesc: 'Alleen pomp en bloedtoevoer, geen zware gewrichten-belasting.',
    },
    {
      name: 'Fase 4: De Deload',
      kind: 'deload',
      startDate: '2026-06-01',
      endDate: '2026-06-07',
      topSingle: 100,
      workWeight: 80,
      workSets: 2,
      workReps: '5',
      focus: 'Actief herstel. Pezen in je pols laten genezen. Word hongerig.',
      accessory: 'Hip Adduction (Machine)',
      accSets: '3 sets x 15 reps',
      accDesc: 'Leg drive basis versterken zonder de rug te belasten.',
    },
    {
      name: 'FINAL BOSS: 180 KG',
      kind: 'boss',
      startDate: '2026-06-08',
      endDate: '2026-06-08',
      topSingle: 180,
      workWeight: 0,
      workSets: 0,
      workReps: '0',
      focus: 'Hielen in de grond. Ademhaling vast. DRIVE!',
      accessory: 'Overwinning',
      accSets: 'Legende',
      accDesc: 'Alleen de recordpoging telt vandaag.',
    },
  ],
}

/** Pill-label voor een fase: F1/F2/…, Deload of Boss. */
export function phaseLabel(phase: WarRoomPhase, index: number): string {
  return phase.kind === 'boss' ? 'Boss' : phase.kind === 'deload' ? 'Deload' : `F${index + 1}`
}

function isoAddDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d + days)
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${dt.getFullYear()}-${mm}-${dd}`
}

/**
 * Leeg startprotocol voor gebruikers zonder opgeslagen config: geen oefening,
 * geen doel (dwingt invullen vóór opslaan/AI), 12 weken tot D-day.
 */
export function starterWarRoomConfig(today: string): WarRoomConfig {
  const targetDate = isoAddDays(today, 84)
  const blank = {
    topSingle: 0, workWeight: 0, workSets: 3, workReps: '5',
    focus: '', accessory: '', accSets: '', accDesc: '',
  }
  return {
    exercise: '',
    category: '',
    goal: 0,
    baseWeight: 0,
    targetDate,
    phases: [
      { name: 'Fase 1', kind: 'normal', startDate: today, endDate: isoAddDays(targetDate, -1), ...blank },
      { name: 'D-Day', kind: 'boss', startDate: targetDate, endDate: targetDate, ...blank, workSets: 0, workReps: '0' },
    ],
  }
}

function dayStart(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}
function dayEnd(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d, 23, 59, 59).getTime()
}

const MONTHS_NL = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']

/** "2026-03-15" → "15 mrt" */
export function fmtShortDate(iso: string): string {
  const p = iso.split('-')
  if (p.length !== 3) return iso
  return `${parseInt(p[2], 10)} ${MONTHS_NL[parseInt(p[1], 10) - 1] ?? ''}`
}

/** Datumbereik van een fase, bv. "15 mrt – 12 apr". */
export function fmtPhaseDates(phase: WarRoomPhase): string {
  return phase.startDate === phase.endDate
    ? fmtShortDate(phase.startDate)
    : `${fmtShortDate(phase.startDate)} – ${fmtShortDate(phase.endDate)}`
}

/**
 * In welke fase (index) valt een datum? Vóór de eerste fase → 0,
 * na de laatste → laatste index.
 */
export function getPhaseIndexForDate(config: WarRoomConfig, d: Date = new Date()): number {
  if (config.phases.length === 0) return 0
  const t = d.getTime()
  for (let i = 0; i < config.phases.length; i++) {
    const p = config.phases[i]
    if (t >= dayStart(p.startDate) && t <= dayEnd(p.endDate)) return i
  }
  if (t < dayStart(config.phases[0].startDate)) return 0
  return config.phases.length - 1
}

/**
 * Opgeslagen config van de gebruiker, of null als er nog niets is — de caller
 * bepaalt wat dan te tonen (lege start voor nieuwe gebruikers; alleen de
 * eigenaar valt terug op het originele Road to 180-protocol).
 */
export async function fetchWarRoomConfig(username: string): Promise<WarRoomConfig | null> {
  const { data, error } = await supabase
    .from('war_room_config')
    .select('config')
    .eq('username', username)
    .maybeSingle()
  if (error || !data?.config) return null
  // merge over de defaults zodat oudere opgeslagen configs blijven werken
  const cfg = data.config as Partial<WarRoomConfig>
  return {
    ...DEFAULT_WAR_ROOM_CONFIG,
    ...cfg,
    phases: Array.isArray(cfg.phases) && cfg.phases.length > 0
      ? cfg.phases.map(p => ({ ...DEFAULT_WAR_ROOM_CONFIG.phases[0], ...p }))
      : DEFAULT_WAR_ROOM_CONFIG.phases,
  }
}

export async function saveWarRoomConfig(username: string, config: WarRoomConfig): Promise<boolean> {
  const { error } = await supabase
    .from('war_room_config')
    .upsert(
      { username, config, updated_at: new Date().toISOString() },
      { onConflict: 'username' }
    )
  if (error) console.error('War Room config opslaan mislukt:', error)
  return !error
}
