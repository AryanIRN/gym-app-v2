/**
 * Badge-engine: alle prestaties worden afgeleid uit bestaande data (logs,
 * workout_sessions, cardio_logs) — geen aparte tabel nodig, en badges
 * gelden dus met terugwerkende kracht voor de hele trainingsgeschiedenis.
 */
import { saneSeconds } from '@/lib/trainingTime'
import { nameKey } from '@/lib/logs'

export interface BadgeLog {
  oefening_naam: string
  categorie: string | null
  datum: string
  created_at?: string | null
  sets_data: { gewicht?: number | string; reps?: number | string; type?: string; status?: string }[] | null
}

export interface BadgeStats {
  sessionDays: number
  maxWeekStreak: number
  prCount: number
  maxWeight: number
  maxBench: number        // zwaarste geslaagde bench press-set
  maxSessionVolume: number
  totalVolume: number
  maxReps: number
  dropsets: number
  prAttempts: number
  distinctExercises: number
  earlyBird: number       // 0/1: log vóór 08:00
  nightOwl: number        // 0/1: log ná 22:00
  weekendDays: number
  marathon: number        // 0/1: sessie ≥ 2 uur
  speedrun: number        // 0/1: sessie ≤ 30 min
  weekGoalWeeks: number
  cardioDays: number
  hasWarRoom: number      // 0/1
}

const isWarm = (t?: string) => t === 'warmup' || t === 'opwarmset'
const isFailed = (s?: string) => s === 'failed' || s === 'fail'

/** Maandag-gebaseerde weekindex, zodat opeenvolgende weken telbaar zijn. */
function weekIndex(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  const monday = new Date(y, m - 1, d - ((date.getDay() + 6) % 7))
  return Math.round(monday.getTime() / (7 * 86400000))
}

export function computeBadgeStats(
  logs: BadgeLog[],
  sessions: { duration_sec: number | null }[],
  cardioDayCount: number,
  weeklyGoal: number,
  hasWarRoom: boolean,
): BadgeStats {
  const days = new Set<string>()
  const exercises = new Set<string>()
  const volumeByDay = new Map<string, number>()
  const runMax = new Map<string, number>()

  let prCount = 0, maxWeight = 0, maxBench = 0, totalVolume = 0, maxReps = 0
  let dropsets = 0, prAttempts = 0, earlyBird = 0, nightOwl = 0

  // fetchAllLogs levert chronologisch — nodig voor de lopende PR-telling
  for (const log of logs) {
    days.add(log.datum)
    exercises.add(nameKey(log.oefening_naam))

    if (log.created_at) {
      const h = new Date(log.created_at).getHours()
      if (h < 8) earlyBird = 1
      if (h >= 22) nightOwl = 1
    }

    const key = nameKey(log.oefening_naam)
    for (const s of log.sets_data || []) {
      const w = Number(s.gewicht) || 0
      const r = Number(s.reps) || 0
      if (s.type === 'dropset') dropsets++
      if (s.type === 'pr') prAttempts++
      if (isWarm(s.type) || isFailed(s.status)) continue
      if (w > 0 && r > 0) {
        const vol = w * r
        totalVolume += vol
        volumeByDay.set(log.datum, (volumeByDay.get(log.datum) || 0) + vol)
      }
      if (r > maxReps) maxReps = r
      if (w > maxWeight) maxWeight = w
      if (key.includes('bench press') && w > maxBench) maxBench = w
      const prev = runMax.get(key) || 0
      if (w > prev) {
        if (prev > 0) prCount++
        runMax.set(key, w)
      }
    }
  }

  // streak: langste reeks opeenvolgende trainingsweken
  const weeks = [...new Set([...days].map(weekIndex))].sort((a, b) => a - b)
  let maxWeekStreak = 0, run = 0
  for (let i = 0; i < weeks.length; i++) {
    run = i > 0 && weeks[i] === weeks[i - 1] + 1 ? run + 1 : 1
    if (run > maxWeekStreak) maxWeekStreak = run
  }

  // weekdoel: weken waarin het aantal trainingsdagen ≥ het ingestelde doel was
  const daysPerWeek = new Map<number, number>()
  days.forEach(d => {
    const w = weekIndex(d)
    daysPerWeek.set(w, (daysPerWeek.get(w) || 0) + 1)
  })
  let weekGoalWeeks = 0
  daysPerWeek.forEach(count => { if (count >= Math.max(1, weeklyGoal)) weekGoalWeeks++ })

  // weekenddagen (za/zo) waarop getraind is
  let weekendDays = 0
  days.forEach(d => {
    const [y, m, dd] = d.split('-').map(Number)
    const dow = new Date(y, m - 1, dd).getDay()
    if (dow === 0 || dow === 6) weekendDays++
  })

  let marathon = 0, speedrun = 0
  for (const s of sessions) {
    const sec = saneSeconds(s.duration_sec) // vergeten timers tellen niet
    if (sec >= 7200) marathon = 1
    if (sec > 0 && sec <= 1800) speedrun = 1
  }

  let maxSessionVolume = 0
  volumeByDay.forEach(v => { if (v > maxSessionVolume) maxSessionVolume = v })

  return {
    sessionDays: days.size,
    maxWeekStreak,
    prCount,
    maxWeight,
    maxBench,
    maxSessionVolume: Math.round(maxSessionVolume),
    totalVolume: Math.round(totalVolume),
    maxReps,
    dropsets,
    prAttempts,
    distinctExercises: exercises.size,
    earlyBird,
    nightOwl,
    weekendDays,
    marathon,
    speedrun,
    weekGoalWeeks,
    cardioDays: cardioDayCount,
    hasWarRoom: hasWarRoom ? 1 : 0,
  }
}

export interface BadgeDef {
  id: string
  naam: string
  desc: string
  icon: string
  color: string
  group: string
  metric: keyof BadgeStats
  target: number
  /** Voortgang als kg/groot getal tonen i.p.v. simpele teller. */
  big?: boolean
}

const A = 'var(--accent)', G = 'var(--gold)', R = 'var(--red)', GR = 'var(--green)'

export const BADGES: BadgeDef[] = [
  // ── Sessies ──
  { id: 'sess-1',   naam: 'De eerste stap',  desc: 'Log je allereerste workout.',            icon: 'dumbbell', color: A, group: 'Sessies', metric: 'sessionDays', target: 1 },
  { id: 'sess-10',  naam: 'Vaste klant',     desc: 'Train op 10 verschillende dagen.',       icon: 'dumbbell', color: A, group: 'Sessies', metric: 'sessionDays', target: 10 },
  { id: 'sess-25',  naam: 'Toegewijd',       desc: 'Train op 25 verschillende dagen.',       icon: 'dumbbell', color: A, group: 'Sessies', metric: 'sessionDays', target: 25 },
  { id: 'sess-50',  naam: 'Machine',         desc: 'Train op 50 verschillende dagen.',       icon: 'dumbbell', color: A, group: 'Sessies', metric: 'sessionDays', target: 50 },
  { id: 'sess-100', naam: 'Centurion',       desc: 'Train op 100 verschillende dagen.',      icon: 'award',    color: G, group: 'Sessies', metric: 'sessionDays', target: 100 },
  { id: 'sess-250', naam: 'Veteraan',        desc: 'Train op 250 verschillende dagen.',      icon: 'award',    color: G, group: 'Sessies', metric: 'sessionDays', target: 250 },
  { id: 'sess-500', naam: 'Levenswerk',      desc: 'Train op 500 verschillende dagen.',      icon: 'trophy',   color: G, group: 'Sessies', metric: 'sessionDays', target: 500 },

  // ── Streaks ──
  { id: 'streak-2',  naam: 'Warmgedraaid',   desc: '2 weken op rij getraind.',  icon: 'flame', color: R, group: 'Streaks', metric: 'maxWeekStreak', target: 2 },
  { id: 'streak-4',  naam: 'Maand op rij',   desc: '4 weken op rij getraind.',  icon: 'flame', color: R, group: 'Streaks', metric: 'maxWeekStreak', target: 4 },
  { id: 'streak-8',  naam: 'Onstuitbaar',    desc: '8 weken op rij getraind.',  icon: 'flame', color: R, group: 'Streaks', metric: 'maxWeekStreak', target: 8 },
  { id: 'streak-26', naam: 'Half jaar ijzer', desc: '26 weken op rij getraind.', icon: 'flame', color: G, group: 'Streaks', metric: 'maxWeekStreak', target: 26 },
  { id: 'streak-52', naam: 'Jaarbeest',      desc: '52 weken op rij getraind.', icon: 'trophy', color: G, group: 'Streaks', metric: 'maxWeekStreak', target: 52 },

  // ── Kracht ──
  { id: 'pr-1',    naam: 'Eerste PR',    desc: 'Verbeter voor het eerst je eigen record.', icon: 'trendUp', color: G, group: 'Kracht', metric: 'prCount', target: 1 },
  { id: 'pr-10',   naam: 'PR-jager',     desc: 'Zet 10 nieuwe persoonlijke records.',      icon: 'trendUp', color: G, group: 'Kracht', metric: 'prCount', target: 10 },
  { id: 'pr-25',   naam: 'Recordbreker', desc: 'Zet 25 nieuwe persoonlijke records.',      icon: 'trophy',  color: G, group: 'Kracht', metric: 'prCount', target: 25 },
  { id: 'pr-50',   naam: 'Hall of Famer', desc: 'Zet 50 nieuwe persoonlijke records.',     icon: 'trophy',  color: G, group: 'Kracht', metric: 'prCount', target: 50 },
  { id: 'club-100', naam: '100kg-club',  desc: 'Bench press 100 kg of meer in één set.',   icon: 'weight',  color: A, group: 'Kracht', metric: 'maxBench', target: 100, big: true },
  { id: 'club-140', naam: '140kg-club',  desc: 'Bench press 140 kg of meer in één set.',   icon: 'weight',  color: A, group: 'Kracht', metric: 'maxBench', target: 140, big: true },
  { id: 'club-180', naam: '180kg-club',  desc: 'Bench press 180 kg of meer in één set.',   icon: 'swords',  color: G, group: 'Kracht', metric: 'maxBench', target: 180, big: true },

  // ── Volume ──
  { id: 'vol-day-5t',  naam: 'Zware dag',  desc: 'Verplaats 5.000 kg in één sessie.',     icon: 'chart', color: A, group: 'Volume', metric: 'maxSessionVolume', target: 5000, big: true },
  { id: 'vol-day-10t', naam: 'Bulldozer',  desc: 'Verplaats 10.000 kg in één sessie.',    icon: 'chart', color: A, group: 'Volume', metric: 'maxSessionVolume', target: 10000, big: true },
  { id: 'vol-100t',    naam: '100 ton',    desc: 'Verplaats in totaal 100.000 kg.',       icon: 'layers', color: A, group: 'Volume', metric: 'totalVolume', target: 100000, big: true },
  { id: 'vol-500t',    naam: '500 ton',    desc: 'Verplaats in totaal 500.000 kg.',       icon: 'layers', color: A, group: 'Volume', metric: 'totalVolume', target: 500000, big: true },
  { id: 'vol-1000t',   naam: 'Kilo-miljonair', desc: 'Verplaats in totaal 1.000.000 kg.', icon: 'trophy', color: G, group: 'Volume', metric: 'totalVolume', target: 1000000, big: true },

  // ── Stijl ──
  { id: 'reps-20',   naam: 'Marathonset',  desc: 'Doe 20+ reps in één set.',                icon: 'zap',      color: A, group: 'Stijl', metric: 'maxReps', target: 20 },
  { id: 'dropset-1', naam: 'Tot het gaatje', desc: 'Log je eerste dropset.',                icon: 'bolt',     color: A, group: 'Stijl', metric: 'dropsets', target: 1 },
  { id: 'attempt-1', naam: 'All-in',       desc: 'Waag je eerste officiële PR-poging.',     icon: 'target',   color: G, group: 'Stijl', metric: 'prAttempts', target: 1 },
  { id: 'var-15',    naam: 'Allrounder',   desc: 'Doe 15 verschillende oefeningen.',        icon: 'book',     color: A, group: 'Stijl', metric: 'distinctExercises', target: 15 },
  { id: 'var-30',    naam: 'Encyclopedie', desc: 'Doe 30 verschillende oefeningen.',        icon: 'book',     color: A, group: 'Stijl', metric: 'distinctExercises', target: 30 },
  { id: 'warroom',   naam: 'Eindbaas gekozen', desc: 'Stel je eigen War Room-protocol in.', icon: 'swords',   color: G, group: 'Stijl', metric: 'hasWarRoom', target: 1 },

  // ── Tijd & ritme ──
  { id: 'early',      naam: 'Vroege vogel',    desc: 'Log een workout vóór 08:00.',          icon: 'clock',    color: GR, group: 'Tijd & ritme', metric: 'earlyBird', target: 1 },
  { id: 'night',      naam: 'Nachtbraker',     desc: 'Log een workout na 22:00.',            icon: 'clock',    color: A, group: 'Tijd & ritme', metric: 'nightOwl', target: 1 },
  { id: 'weekend-10', naam: 'Weekend warrior', desc: 'Train op 10 weekenddagen.',            icon: 'calendar', color: A, group: 'Tijd & ritme', metric: 'weekendDays', target: 10 },
  { id: 'marathon',   naam: 'Marathon',        desc: 'Eén sessie van 2 uur of langer (timer).', icon: 'timer', color: R, group: 'Tijd & ritme', metric: 'marathon', target: 1 },
  { id: 'speedrun',   naam: 'Speedrun',        desc: 'Eén sessie binnen 30 minuten (timer).',  icon: 'timer', color: GR, group: 'Tijd & ritme', metric: 'speedrun', target: 1 },
  { id: 'goal-1',     naam: 'Doelweek',        desc: 'Haal 1 week je wekelijkse doel.',      icon: 'target',   color: GR, group: 'Tijd & ritme', metric: 'weekGoalWeeks', target: 1 },
  { id: 'goal-10',    naam: 'Discipline',      desc: 'Haal 10 weken je wekelijkse doel.',    icon: 'target',   color: GR, group: 'Tijd & ritme', metric: 'weekGoalWeeks', target: 10 },

  // ── Cardio ──
  { id: 'cardio-1',  naam: 'Cardio? Cardio.', desc: 'Log je eerste cardio-dag.',  icon: 'heart', color: R, group: 'Cardio', metric: 'cardioDays', target: 1 },
  { id: 'cardio-10', naam: 'Loopband-local',  desc: 'Log 10 cardio-dagen.',       icon: 'heart', color: R, group: 'Cardio', metric: 'cardioDays', target: 10 },
  { id: 'cardio-25', naam: 'Longen van staal', desc: 'Log 25 cardio-dagen.',      icon: 'heart', color: R, group: 'Cardio', metric: 'cardioDays', target: 25 },
]

export interface BadgeStatus extends BadgeDef {
  value: number
  unlocked: boolean
}

export function computeBadges(stats: BadgeStats): BadgeStatus[] {
  return BADGES.map(def => {
    const value = stats[def.metric]
    return { ...def, value, unlocked: value >= def.target }
  })
}
