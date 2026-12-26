/**
 * Bouwt de rijke context die TITAN AI meekrijgt. Leest de volledige
 * trainingsgeschiedenis (voorbij de 1000-rij cap) plus bio, weekschema en
 * War Room-doel, en destilleert daar bruikbare coaching-signalen uit:
 * status van deze week, streak, spiergroep-balans, gedetailleerde recente
 * sessies, progressietrends per hoofdlift en all-time PR's.
 */
import { supabase } from '@/lib/supabase'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { estimate1RM } from '@/lib/stats'
import { toLocalDateString } from '@/lib/date'
import { cardioLines, dayBest, mergeDay, progressLine, recordLine, setText, weightLine, type DayBest } from '@/lib/aiFormat'
import type { CardioEntry } from '@/lib/cardio'

interface CtxLog {
  oefening_naam: string
  categorie: string | null
  datum: string
  notitie: string | null
  sets_data: { gewicht?: number | string; reps?: number | string; type?: string; status?: string }[] | null
}

const DAYS_NL = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
const MONTHS_NL = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']

const isWarm = (t?: string) => t === 'warmup' || t === 'opwarmset'
// 'fail' = tot falen gegaan: dat is een gelukte set
const isFailed = (s?: string) => s === 'failed'

function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}
function fmtShort(iso: string): string {
  const p = iso.split('-')
  if (p.length !== 3) return iso
  return `${parseInt(p[2], 10)} ${MONTHS_NL[parseInt(p[1], 10) - 1] ?? ''}`
}
function daysAgo(iso: string): number {
  const ms = new Date().setHours(0, 0, 0, 0) - parseDate(iso).setHours(0, 0, 0, 0)
  return Math.round(ms / 86400000)
}
function weekIndex(iso: string): number {
  const d = parseDate(iso)
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7))
  return Math.round(monday.getTime() / (7 * 86400000))
}
function parseIntensity(note: string | null): string | null {
  if (!note) return null
  if (note.includes('[FAILED]')) return 'mislukt'
  if (note.includes('[EASY]')) return 'makkelijk'
  if (note.includes('[SOLID]') || note.includes('[SUCCESS]')) return 'goed'
  if (note.includes('[FAIL]')) return 'tot falen'
  return null
}

const listDays = (days: Map<string, DayBest>) => [...days].map(([date, best]) => ({ date, best }))

export async function buildAiContext(currentUser: string): Promise<string> {
  const since = (days: number) => { const d = new Date(); d.setDate(d.getDate() - days); return toLocalDateString(d) }
  const [logs, bioRes, blueprintRes, warRes, cardioRes, weightRes, exerciseRes] = await Promise.all([
    fetchAllLogs<CtxLog>(currentUser, 'oefening_naam, categorie, datum, notitie, sets_data'),
    supabase.from('user_bio').select('current_weight, weekly_goal').eq('username', currentUser).maybeSingle(),
    supabase.from('recurring_schedule').select('day_of_week, templates(naam)').eq('username', currentUser),
    supabase.from('war_room_config').select('config').eq('username', currentUser).maybeSingle(),
    supabase.from('cardio_logs').select('datum, soort, duur_min, snelheid, incline, niveau, afstand_km').eq('username', currentUser).gte('datum', since(28)).limit(200),
    supabase.from('bodyweight_logs').select('datum, gewicht').eq('username', currentUser).gte('datum', since(120)).order('datum', { ascending: true }).limit(200),
    supabase.from('oefeningen').select('naam').order('naam').limit(400),
  ])

  const bio = bioRes.data
  const today = new Date()
  const todayStr = `${DAYS_NL[today.getDay()]} ${today.getDate()} ${MONTHS_NL[today.getMonth()]} ${today.getFullYear()}`

  // ── per dag verzamelen (werksets, intensiteit) + per oefening + per spiergroep
  interface DaySet { naam: string; cat: string; sets: { w: number; r: number }[]; intensity: string | null }
  const byDate = new Map<string, DaySet[]>()
  const byExercise = new Map<string, { naam: string; days: Map<string, DayBest> }>()
  const catLast = new Map<string, string>() // categorie → meest recente datum
  const trainingDays = new Set<string>()

  for (const log of logs) {
    if (!Array.isArray(log.sets_data)) continue
    trainingDays.add(log.datum)
    const cat = log.categorie || 'Overig'
    if (!catLast.has(cat) || catLast.get(cat)! < log.datum) catLast.set(cat, log.datum)

    const work: { w: number; r: number }[] = []
    for (const s of log.sets_data) {
      if (isWarm(s.type) || isFailed(s.status)) continue
      const w = Number(s.gewicht) || 0
      const r = Number(s.reps) || 0
      if (w <= 0 && r <= 0) continue
      work.push({ w, r })
    }
    if (work.length === 0) continue

    if (!byDate.has(log.datum)) byDate.set(log.datum, [])
    byDate.get(log.datum)!.push({ naam: log.oefening_naam, cat, sets: work, intensity: parseIntensity(log.notitie) })

    const key = nameKey(log.oefening_naam)
    if (!byExercise.has(key)) byExercise.set(key, { naam: log.oefening_naam, days: new Map() })
    const exDays = byExercise.get(key)!.days
    exDays.set(log.datum, mergeDay(exDays.get(log.datum), dayBest(work, estimate1RM)))
  }

  // ── deze week
  const thisWeek = weekIndex(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`)
  let weekSessions = 0, weekVolume = 0
  byDate.forEach((entries, date) => {
    if (weekIndex(date) !== thisWeek) return
    weekSessions++
    for (const e of entries) for (const s of e.sets) weekVolume += s.w * s.r
  })

  // ── streak (weken op rij met minstens 1 sessie)
  const weeks = [...new Set([...trainingDays].map(weekIndex))].sort((a, b) => a - b)
  let streak = 0
  if (weeks.length) {
    let run = 1, best = 1
    for (let i = 1; i < weeks.length; i++) { run = weeks[i] === weeks[i - 1] + 1 ? run + 1 : 1; if (run > best) best = run }
    // alleen tellen als de reeks tot deze of vorige week loopt
    streak = (weeks[weeks.length - 1] >= thisWeek - 1) ? run : 0
  }

  // ── secties opbouwen
  const lines: string[] = []
  lines.push(`Vandaag is het ${todayStr}.`)
  lines.push(`Atleet: ${currentUser}${bio?.current_weight ? `, ${bio.current_weight}kg lichaamsgewicht` : ''}.`)

  const goalTxt = bio?.weekly_goal ? `${weekSessions}/${bio.weekly_goal} sessies` : `${weekSessions} sessies`
  lines.push(`Deze week: ${goalTxt} gedaan, ${Math.round(weekVolume).toLocaleString('nl-NL')}kg totaal volume. Streak: ${streak} ${streak === 1 ? 'week' : 'weken'} op rij.`)

  // weekschema
  const dagNamen: Record<number, string> = { 1: 'Ma', 2: 'Di', 3: 'Wo', 4: 'Do', 5: 'Vr', 6: 'Za', 7: 'Zo' }
  const blueprint = blueprintRes.data
  const blueprintStr = blueprint?.map((b: { day_of_week: number; templates: { naam: string } | { naam: string }[] | null }) => {
    const tpl = Array.isArray(b.templates) ? b.templates[0] : b.templates
    return `${dagNamen[b.day_of_week]}: ${tpl?.naam || '—'}`
  }).join(', ')
  if (blueprintStr) lines.push(`Weekschema: ${blueprintStr}.`)

  // War Room doel
  const cfg = warRes.data?.config as { exercise?: string; goal?: number; targetDate?: string } | undefined
  if (cfg?.exercise && cfg.goal) {
    lines.push(`War Room-doel: ${cfg.exercise} naar ${cfg.goal}kg${cfg.targetDate ? ` (streefdatum ${fmtShort(cfg.targetDate)})` : ''}.`)
  }

  const names = (exerciseRes.data ?? []).map(o => o.naam)
  if (names.length) lines.push(`OEFENINGEN IN DE APP: ${names.join('; ')}.`)

  // spiergroep-balans (dagen sinds laatst getraind, oplopend = recent eerst)
  if (catLast.size) {
    const balance = [...catLast.entries()]
      .map(([c, d]) => ({ c, ago: daysAgo(d) }))
      .sort((a, b) => a.ago - b.ago)
      .map(x => `${x.c}: ${x.ago}d geleden`)
      .join(', ')
    lines.push(`Spiergroep-versheid (dagen sinds laatst): ${balance}.`)
  }

  // recente sessies in detail (laatste 6 trainingsdagen)
  const recentDates = [...byDate.keys()].sort((a, b) => b.localeCompare(a)).slice(0, 6)
  if (recentDates.length) {
    const detail = recentDates.map(date => {
      const oefs = byDate.get(date)!.map(e => {
        const setsStr = e.sets.map(setText).join(', ')
        return `${e.naam} (${setsStr}${e.intensity ? `, ${e.intensity}` : ''})`
      }).join('; ')
      return `${fmtShort(date)}: ${oefs}`
    }).join('\n')
    lines.push(`\nRECENTE SESSIES (gedetailleerd):\n${detail}`)
  }

  // progressie per hoofdlift (meest frequente oefeningen, laatste ~6 sessies)
  const topLifts = [...byExercise.values()]
    .sort((a, b) => b.days.size - a.days.size)
    .slice(0, 8)
    .filter(ex => ex.days.size >= 2)
  if (topLifts.length) {
    const prog = topLifts.map(ex => progressLine(ex.naam, listDays(ex.days), fmtShort)).join('\n')
    lines.push(`\nPROGRESSIE PER HOOFDLIFT:\n${prog}`)
  }

  // all-time PR's
  const prs = [...byExercise.values()].map(ex => recordLine(ex.naam, listDays(ex.days), fmtShort)).filter(Boolean)
  if (prs.length) lines.push(`\nALL-TIME PR'S: ${prs.join(', ')}.`)

  const cardio = cardioLines((cardioRes.data ?? []) as (Partial<CardioEntry> & { datum: string })[], fmtShort)
  if (cardio) lines.push(`\n${cardio}`)
  const weight = weightLine(weightRes.data ?? [], fmtShort)
  if (weight) lines.push(`\n${weight}`)

  return lines.join('\n')
}
