/**
 * Alles wat de coach over je weet, als leesbare tekst. Puur rekenwerk: de
 * gegevens komen uit lib/coach/data.ts, "vandaag" komt van je telefoon (de
 * server staat in een andere tijdzone).
 */
import type { SetData } from '@/app/types'
import { adviceFor, plateauOf, type PastSession } from '@/lib/advice'
import { cardioLines, weightLine } from '@/lib/aiFormat'
import type { CardioEntry } from '@/lib/cardio'
import { nl } from '@/lib/format'
import { splitNote, type Intensity } from '@/lib/intensity'
import { nameKey } from '@/lib/logs'
import { KEY_MUSCLES, MUSCLE_LABEL, muscleLoad } from '@/lib/muscles'
import { bestOf, mergeBest, NO_BEST } from '@/lib/records'
import { estimate1RM, isFailedAttempt, isWarmupSet, toNumber } from '@/lib/stats'
import { weekStreak } from '@/lib/streak'
import { minutesByDay } from '@/lib/trainingTime'

export interface CoachLog {
  oefening_naam: string
  categorie: string | null
  datum: string
  created_at?: string | null
  notitie: string | null
  sets_data: SetData[] | null
}
export type Id = string | number
export interface CoachTemplate { id: Id; naam: string; oefeningen: string[]; /** "4 × 6-8" per oefening, op dezelfde plek */ doelen?: (string | null)[] }

export interface CoachData {
  /** oud → nieuw */
  logs: CoachLog[]
  bodyweight: number | null
  weeklyGoal: number | null
  templates: CoachTemplate[]
  /** 1 = maandag … 7 = zondag */
  week: { day: number; templateId: Id }[]
  /** losse planning en vinkjes vanaf vandaag */
  planned: { date: string; templateId: Id; done: boolean }[]
  warRoom: { exercise?: string; goal?: number; targetDate?: string; phases?: { name?: string; startDate?: string; endDate?: string; workWeight?: number; workSets?: number; workReps?: string; topSingle?: number }[] } | null
  cardio: (Partial<CardioEntry> & { datum: string })[]
  weights: { datum: string; gewicht: number | string }[]
  exercises: { naam: string; categorie: string | null }[]
}

export interface Now { date: string; time?: string }

const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
const MND = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
const FEEL: Record<Intensity, string> = { easy: 'makkelijk', solid: 'goed', fail: 'tot falen', failed: 'mislukt' }
const DAY = 86_400_000

const utc = (iso: string) => Date.parse(iso + 'T12:00:00Z')
const weekday = (iso: string) => new Date(utc(iso)).getUTCDay()
export const shiftDay = (iso: string, by: number) => new Date(utc(iso) + by * DAY).toISOString().slice(0, 10)
const ago = (iso: string, today: string) => Math.round((utc(today) - utc(iso)) / DAY)
const short = (iso: string) => `${Number(iso.slice(8))} ${MND[Number(iso.slice(5, 7)) - 1]}`
const dated = (iso: string, today: string) => (iso.slice(0, 4) === today.slice(0, 4) ? short(iso) : `${short(iso)} ${iso.slice(0, 4)}`)
const agoText = (iso: string, today: string) => {
  const n = ago(iso, today)
  return n === 0 ? 'vandaag' : n === 1 ? 'gisteren' : `${n} dagen geleden`
}

/** Woorden in een notitie die op pijn of een blessure wijzen. */
export const PAIN = /\b(pijn\w*|zeer|blessure\w*|geblesseerd|pols\w*|elleboog\w*|ellebog\w*|knie\w*|duim\w*|enkel\w*|onderrug\w*|nek|lies|kramp\w*|scheur\w*|ontsto\w*|gevoelig\w*|risky|last van)\b/i

/** Goed nieuws ("pols niet zeer meer", "geen last van mijn knie") is geen klacht. */
const FINE = /\b(geen|zonder|niet)\s+(\w+\s+)?(pijn\w*|last|zeer)\b|\bpijnvrij\b/i
export const hurts = (l: Pick<CoachLog, 'notitie'>) => { const { note } = splitNote(l.notitie); return PAIN.test(note) && !FINE.test(note) }

const setTxt = (s: SetData) => {
  const w = toNumber(s.gewicht), r = toNumber(s.reps)
  return (w > 0 ? `${nl(w)}×${r}` : `${r} reps`) + (isFailedAttempt(s) ? ' (mislukt)' : '')
}

/** "Bench Press: 140×6, 125×9 [goed], opgewarmd tot 125×1, notitie: "ging lekker"" */
export function logLine(l: CoachLog): string {
  const sets = Array.isArray(l.sets_data) ? l.sets_data : []
  const work = sets.filter(s => !isWarmupSet(s) && (toNumber(s.gewicht) > 0 || toNumber(s.reps) > 0))
  const warm = sets.filter(isWarmupSet)
  const { intensity, note } = splitNote(l.notitie)
  const last = warm[warm.length - 1]
  return `${l.oefening_naam}: ${work.length ? work.map(setTxt).join(', ') : 'geen werksets gedaan'}`
    + (intensity ? ` [${FEEL[intensity]}]` : '')
    + (last ? `, opgewarmd tot ${setTxt(last)}` : '')
    + (note ? `, notitie: "${note.slice(0, 220)}"` : '')
}

const groupDays = (logs: CoachLog[]) => {
  const m = new Map<string, CoachLog[]>()
  for (const l of logs) m.set(l.datum, [...(m.get(l.datum) ?? []), l])
  return m
}

const dayBlock = (date: string, logs: CoachLog[], today: string) =>
  `${DAGEN[weekday(date)]} ${dated(date, today)} (${agoText(date, today)}):\n${logs.map(l => `- ${logLine(l)}`).join('\n')}`

const byExercise = (logs: CoachLog[]) => {
  const m = new Map<string, { naam: string; cat: string | null; logs: CoachLog[] }>()
  for (const l of logs) {
    const e = m.get(nameKey(l.oefening_naam)) ?? { naam: l.oefening_naam, cat: l.categorie, logs: [] }
    e.logs.push(l)
    m.set(nameKey(l.oefening_naam), e)
  }
  return m
}
const past = (l: CoachLog): PastSession => ({ datum: l.datum, sets_data: l.sets_data, intensity: splitNote(l.notitie).intensity })

/** Beste set van één training, op geschatte 1RM. */
const bestSet = (l: CoachLog) => (l.sets_data ?? [])
  .filter(s => !isWarmupSet(s) && !isFailedAttempt(s) && toNumber(s.reps) > 0)
  .sort((a, b) => estimate1RM(toNumber(b.gewicht), toNumber(b.reps)) - estimate1RM(toNumber(a.gewicht), toNumber(a.reps)) || toNumber(b.reps) - toNumber(a.reps))[0]

/** Wat staat er op deze dag? Zelfde regels als de kaart op home. */
export function planFor(d: CoachData, date: string): CoachTemplate | null {
  const own = d.planned.filter(p => p.date === date)
  const open = own.find(p => !p.done)
  const id = open?.templateId ?? (own.length ? null : d.week.find(w => w.day === (weekday(date) || 7))?.templateId)
  return d.templates.find(t => t.id === id) ?? null
}

/** Hoe iemand meestal traint: op welke dagen, met hoeveel oefeningen en hoe lang. */
function habits(days: Map<string, CoachLog[]>, today: string): string {
  const recent = [...days.keys()].filter(x => { const n = ago(x, today); return n > 0 && n <= 56 })
  if (recent.length < 4) return ''
  const per = [1, 2, 3, 4, 5, 6, 0].map(w => ({ w, n: recent.filter(x => weekday(x) === w).length })).filter(x => x.n >= 2)
  const mid = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
  const minutes = [...minutesByDay([], recent.flatMap(x => days.get(x)!)).values()].filter(m => m >= 15)
  return `Laatste 8 weken: ${nl(recent.length / 8, 1)} trainingen per week, meestal op ${per.map(x => `${DAGEN[x.w]} (${x.n}×)`).join(', ') || 'wisselende dagen'}; ${mid(recent.map(x => days.get(x)!.length))} oefeningen per training${minutes.length >= 3 ? `, ongeveer ${mid(minutes)} minuten tussen de eerste en laatste oefening` : ''}.`
}

export function buildContext(d: CoachData, username: string, now: Now): string {
  const { date: today, time } = now
  const out: string[] = []
  const add = (title: string, body: string | null | undefined) => { if (body) out.push(`## ${title}\n${body}`) }
  const logs = d.logs.filter(l => Array.isArray(l.sets_data) && l.datum <= today)
  const days = groupDays(logs)
  const ex = byExercise(logs)
  const monday = shiftDay(today, -((weekday(today) + 6) % 7))
  const thisWeek = [...days.keys()].filter(x => x >= monday)

  add('NU', [
    `${DAGEN[weekday(today)]} ${short(today)} ${today.slice(0, 4)}${time ? `, ${time} uur` : ''}.`,
    `Atleet: ${username}${d.bodyweight ? `, ${nl(d.bodyweight)} kg` : ''}. Traint sinds ${logs[0] ? dated(logs[0].datum, today) : 'kort'} met deze app, ${days.size} trainingen gelogd.`,
    `Deze week ${thisWeek.length}${d.weeklyGoal ? ` van ${d.weeklyGoal}` : ''} trainingen gedaan. ${weekStreak(days.keys(), 1, new Date(utc(today)))} weken op rij getraind.`,
    habits(days, today),
  ].filter(Boolean).join('\n'))

  // ── vandaag
  const todays = days.get(today)
  const plan = planFor(d, today)
  const nextLine = () => {
    for (let i = 1; i <= 7; i++) {
      const t = planFor(d, shiftDay(today, i))
      if (t) return `Volgende training: ${t.naam} op ${DAGEN[weekday(shiftDay(today, i))]}.`
    }
    return ''
  }
  const hint = (naam: string) => {
    const h = [...(ex.get(nameKey(naam))?.logs ?? [])].filter(l => l.datum < today).reverse()
    if (!h.length) return `- ${naam}: nog nooit gelogd`
    // met pijn geen rekenvoorstel: dat kijkt alleen naar gewicht en reps
    if (hurts(h[0])) return `- ${logLine(h[0])} (${agoText(h[0].datum, today)}). LET OP: vorige keer een klacht. Geef hier vandaag een andere oefening voor die minder belast, of een veel lichter gewicht, en zeg waarom`
    const a = adviceFor(h.slice(0, 6).map(past), today)
    return `- ${logLine(h[0])} (${agoText(h[0].datum, today)})${a ? `. Rekenvoorstel van de app: ${a.title} (${a.why.replace(/\.$/, '')})` : ''}`
  }
  add('VANDAAG', [
    todays ? `Al gelogd vandaag:\n${todays.map(l => `- ${logLine(l)}`).join('\n')}` : 'Nog niets gelogd vandaag.',
    plan ? `Gepland vandaag: ${plan.naam}. Per oefening de vorige keer:\n${plan.oefeningen.map(hint).join('\n')}`
      : `Voor vandaag staat er geen training (meer) gepland. ${nextLine()}`,
  ].join('\n'))

  // ── klachten: alles uit de laatste acht weken, nieuw → oud
  const pain = logs.filter(l => ago(l.datum, today) <= 56 && PAIN.test(splitNote(l.notitie).note)).reverse().slice(0, 14)
  add('MOGELIJKE KLACHTEN UIT EIGEN NOTITIES (laatste 8 weken)', pain.map(l => `- ${short(l.datum)} (${agoText(l.datum, today)}), bij ${l.oefening_naam}: "${splitNote(l.notitie).note.slice(0, 220)}"`).join('\n'))

  // ── sets per spier: deze zeven dagen tegen het gemiddelde van de vier weken ervoor
  if (logs.length) {
    const cut = shiftDay(today, -7)
    const week = muscleLoad(logs, today, 7)
    const month = muscleLoad(logs.filter(l => l.datum <= cut), cut, 28)
    add('WERKSETS PER SPIER (laatste 7 dagen | gemiddeld per week in de 4 weken ervoor | laatst getraind)', KEY_MUSCLES.map(m =>
      `- ${MUSCLE_LABEL[m]}: ${nl(week[m].sets, 0)} | ${nl(month[m].sets / 4, 0)} | ${week[m].last ? agoText(week[m].last!, today) : 'niet bekend'}`).join('\n'))
  }

  // ── schema's
  const dayOf = (id: Id) => d.week.filter(w => w.templateId === id).map(w => DAGEN[w.day % 7]).join(' en ')
  add("SCHEMA'S VAN DE ATLEET", d.templates.map(t => `- ${t.naam}${dayOf(t.id) ? ` (vast op ${dayOf(t.id)})` : ''}: ${t.oefeningen.map((o, i) => (t.doelen?.[i] ? `${o} ${t.doelen[i]}` : o)).join(', ') || 'leeg'}`).join('\n'))

  // ── recente trainingen, volledig
  const recent = [...days.keys()].filter(x => ago(x, today) <= 28 && x !== today).sort().reverse().slice(0, 16)
  add('TRAININGEN VAN DE LAATSTE 4 WEKEN (gewicht in kg × reps, alleen werksets)', recent.map(x => dayBlock(x, days.get(x)!, today)).join('\n'))

  // ── verloop per oefening die nog leeft
  const live = [...ex.values()].filter(e => e.logs.length >= 2 && ago(e.logs[e.logs.length - 1].datum, today) <= 90).sort((a, b) => b.logs.length - a.logs.length).slice(0, 24)
  add('VERLOOP PER OEFENING (beste set per training, oud naar nieuw; e1RM = geschat maximum)', live.map(e => {
    const rows = e.logs.flatMap(l => { const s = bestSet(l); return s ? [{ l, s, e: estimate1RM(toNumber(s.gewicht), toNumber(s.reps)) }] : [] })
    if (!rows.length) return null
    const top = rows.reduce((a, b) => (b.e > a.e ? b : a))
    const seq = rows.slice(-7).map(r => `${setTxt(r.s)} (${short(r.l.datum)})`).join(' → ')
    const p = plateauOf(e.naam, e.logs.map(past), today)
    const now1 = rows[rows.length - 1].e
    return `- ${e.naam}: ${seq}${top.e > 0 ? `. e1RM nu ${Math.round(now1)}, beste ooit ${Math.round(top.e)} (${setTxt(top.s)}, ${dated(top.l.datum, today)})` : ''}${p ? `. STAAT STIL sinds ${p.weeks} weken` : ''}`
  }).filter(Boolean).join('\n'))

  // ── records (zwaarste gewicht)
  add('ZWAARSTE SETS OOIT', [...ex.values()].map(e => {
    const b = e.logs.reduce((n, l) => mergeBest(n, bestOf(l.sets_data)), NO_BEST)
    return b.weight > 0 ? `${e.naam} ${nl(b.weight)}×${b.reps}` : b.bodyReps > 0 ? `${e.naam} ${b.bodyReps} reps` : null
  }).filter(Boolean).join('; '))

  const w = d.warRoom
  if (w?.exercise && w.goal) {
    const ph = w.phases?.find(p => p.startDate && p.endDate && p.startDate <= today && today <= p.endDate)
    add('DOEL (War Room)', `${w.exercise} naar ${nl(w.goal)} kg${w.targetDate ? ` op ${dated(w.targetDate, today)} (${ago(w.targetDate, today) > 0 ? 'die datum is voorbij' : `over ${Math.round(-ago(w.targetDate, today) / 7)} weken`})` : ''}.${ph ? ` Nu: ${ph.name}, werksets ${ph.workSets}×${ph.workReps} met ${nl(ph.workWeight)} kg, topset ${nl(ph.topSingle)} kg.` : ''}`)
  }
  add('CARDIO', cardioLines(d.cardio, short))
  add('GEWICHT', weightLine(d.weights, short))
  const groups = new Map<string, string[]>()
  for (const e of d.exercises) groups.set(e.categorie || 'Overig', [...(groups.get(e.categorie || 'Overig') ?? []), e.naam])
  add('OEFENINGEN IN DE APP (alleen deze namen gebruiken in een schema)', [...groups].map(([c, n]) => `${c}: ${n.join('; ')}`).join('\n'))
  return out.join('\n\n')
}

export interface Lookup { oefening?: string; van?: string; tot?: string }

const GEAR = new Set(['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'seated', 'standing'])

/** Voor de opzoekfunctie van de coach: trainingen uit de hele geschiedenis. */
export function lookup(logs: CoachLog[], q: Lookup, today: string): string {
  const words = (q.oefening ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  const iso = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined)
  const from = iso(q.van), to = iso(q.tot)
  const hits = logs.filter(l => (!from || l.datum >= from) && (!to || l.datum <= to) && words.every(w => l.oefening_naam.toLowerCase().includes(w)))
  if (!hits.length) {
    // "Deadlift (Barbell)" bestaat niet, "Romanian Deadlift" wel: noem wat erop lijkt
    const near = [...new Set(logs.map(l => l.oefening_naam))].filter(n => words.some(w => w.length > 3 && !GEAR.has(w) && n.toLowerCase().includes(w)))
    if (near.length) return `Niets gevonden voor "${q.oefening}"${from || to ? ' in deze periode' : ''}. Wel in de logs: ${near.slice(0, 12).join(', ')}. Zoek op een van die namen als dat bedoeld kan zijn.`
    return `Niets gevonden. De logs lopen van ${logs[0]?.datum ?? '-'} tot ${logs[logs.length - 1]?.datum ?? '-'}.`
  }
  // De eerste keren zijn net zo vaak de vraag als de laatste; het midden mag weg.
  const shown = hits.length > 60 ? [...hits.slice(0, 10), ...hits.slice(-50)] : hits
  const days = [...groupDays(shown).keys()]
  // Van de eerste en laatste dagen de hele training: anders vult het model de
  // andere oefeningen van die dag zelf in.
  const whole = new Set(words.length ? [...days.slice(0, 3), ...days.slice(-3)] : [])
  const all = groupDays(logs)
  return `${hits.length} gevonden${hits.length > shown.length ? ', de eerste 10 en laatste 50' : ''}:\n`
    + [...groupDays(shown)].map(([x, l]) => (whole.has(x) ? `(hele training) ${dayBlock(x, all.get(x)!, today)}` : dayBlock(x, l, today))).join('\n')
    + (days.length > whole.size && words.length ? `\nBij de dagen zonder "(hele training)" staat alleen "${q.oefening}". Zoek op de datum als je de rest nodig hebt.` : '')
}
