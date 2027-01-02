/**
 * Een week van de coach in je app zetten: schema's aanmaken en op de juiste dag
 * zetten. De oefeningen in je bestaande schema's blijven zoals ze zijn; een schema
 * met dezelfde oefeningen wordt hergebruikt (stond er nog geen aantal sets bij,
 * dan komt dat erbij). Gaat er iets mis, dan staat alles
 * weer zoals het was. Achteraf terugdraaien kan ook.
 */
import { supabase } from '@/lib/supabase'
import { nameKey } from '@/lib/logs'
import { createTemplate, freeName } from '@/lib/templates'
import { matchSchema, type CoachDay, type ListedExercise } from '@/lib/coachSchema'

type Id = string | number
export interface SavedTemplate { id: Id; naam: string; items: { id?: Id; naam: string; doel: string | null }[] }
export interface WeekState { /** kent de database al een doel per oefening */ goals: boolean; list: ListedExercise[]; templates: SavedTemplate[]; week: { day: number; id: Id }[] }

export async function loadWeekState(username: string): Promise<WeekState | null> {
  const [ex, tpl, week] = await Promise.all([
    supabase.from('oefeningen').select('naam, categorie').order('naam'),
    supabase.from('templates').select('id, naam, template_oefeningen(*)').eq('username', username),
    supabase.from('recurring_schedule').select('day_of_week, template_id').eq('username', username),
  ])
  if (ex.error || tpl.error || week.error || !ex.data?.length) return null
  type Row = { id: Id; naam: string; template_oefeningen: { id: Id; oefening_naam: string; volgorde: number | null; doel?: string | null }[] | null }
  const rows = (tpl.data ?? []) as Row[]
  return {
    goals: rows.some(t => t.template_oefeningen?.some(o => 'doel' in o)),
    list: ex.data as ListedExercise[],
    templates: rows.map(t => ({
      id: t.id, naam: t.naam,
      items: [...(t.template_oefeningen ?? [])].sort((a, b) => (a.volgorde ?? 0) - (b.volgorde ?? 0)).map(o => ({ id: o.id, naam: o.oefening_naam, doel: o.doel ?? null })),
    })),
    week: ((week.data ?? []) as { day_of_week: number; template_id: Id | null }[]).flatMap(w => (w.template_id === null ? [] : [{ day: w.day_of_week, id: w.template_id }])),
  }
}

export interface PlannedDay { day: number; naam: string; rows: (ListedExercise & { doel?: string })[]; missing: string[]; /** precies ditzelfde schema bestaat al */ existing?: SavedTemplate }

const sameNames = (t: SavedTemplate, rows: PlannedDay['rows']) =>
  t.items.length === rows.length && t.items.every((x, i) => nameKey(x.naam) === nameKey(rows[i].naam))
const sameGoals = (t: SavedTemplate, rows: PlannedDay['rows']) => rows.every((r, i) => !r.doel || t.items[i].doel === r.doel)
/** Jouw schema met dezelfde oefeningen. Staan er al andere sets en reps bij, dan is het een ander schema. */
const reusable = (t: SavedTemplate, rows: PlannedDay['rows'], goals: boolean) =>
  sameNames(t, rows) && (!goals || sameGoals(t, rows) || t.items.every(x => !x.doel))

/** Welke dagen worden het echt, met alleen oefeningen die in de app staan. */
export function planDays(days: CoachDay[], s: WeekState): PlannedDay[] {
  return days.flatMap(d => {
    const { found, missing } = matchSchema(d, s.list)
    if (!found.length) return []
    const same = s.templates.filter(t => reusable(t, found, s.goals)).sort((a, b) => Number(sameGoals(b, found)) - Number(sameGoals(a, found)))
    return [{ day: d.day, naam: d.naam, rows: found, missing, existing: same.find(t => nameKey(t.naam) === nameKey(d.naam)) ?? same[0] }]
  })
}

/** Staat deze week er al precies zo in? */
export const isActive = (plan: PlannedDay[], s: WeekState): boolean =>
  plan.length > 0 && plan.length === s.week.length && plan.every(p => {
    const id = s.week.find(w => w.day === p.day)?.id
    const t = s.templates.find(x => x.id === id)
    return !!t && sameNames(t, p.rows) && (!s.goals || sameGoals(t, p.rows))
  })

export interface Undo { week: WeekState['week']; created: Id[]; /** regels van je eigen schema's die een doel kregen */ aimed: Id[] }

/** Maakt je week precies zo: eerst de nieuwe dagen erin, dan pas de andere eruit. */
async function setWeek(username: string, week: WeekState['week']): Promise<'ok' | 'untouched' | 'half'> {
  if (week.length) {
    const { error } = await supabase.from('recurring_schedule')
      .upsert(week.map(w => ({ username, day_of_week: w.day, template_id: w.id })), { onConflict: 'username,day_of_week' })
    if (error) return 'untouched'
  }
  const off = [1, 2, 3, 4, 5, 6, 7].filter(d => !week.some(w => w.day === d))
  if (!off.length) return 'ok'
  const { error } = await supabase.from('recurring_schedule').delete().eq('username', username).in('day_of_week', off)
  return !error ? 'ok' : week.length ? 'half' : 'untouched'
}

/** Zet sets en reps bij je eigen schema waar nog niets stond. Mislukt dat, dan blijft de week gewoon goed. */
async function aim(t: SavedTemplate, rows: PlannedDay['rows']): Promise<Id[]> {
  const todo = t.items.flatMap((x, i) => (x.id !== undefined && !x.doel && rows[i].doel ? [{ id: x.id, doel: rows[i].doel }] : []))
  const res = await Promise.all(todo.map(async x => ((await supabase.from('template_oefeningen').update({ doel: x.doel }).eq('id', x.id)).error ? [] : [x.id])))
  return res.flat()
}

const drop = async (ids: Id[]) => { if (ids.length) await supabase.from('templates').delete().in('id', ids) }

export async function undoWeek(username: string, u: Undo): Promise<boolean> {
  if ((await setWeek(username, u.week)) !== 'ok') return false
  if (u.aimed.length) await supabase.from('template_oefeningen').update({ doel: null }).in('id', u.aimed)
  await drop(u.created)
  return true
}

export async function applyWeek(username: string, plan: PlannedDay[], s: WeekState): Promise<Undo | null> {
  const undo: Undo = { week: s.week, created: [], aimed: [] }
  const names = s.templates.map(t => t.naam)
  const made: { p: PlannedDay; id: Id }[] = []
  const week: WeekState['week'] = []
  for (const p of plan) {
    // twee keer dezelfde training in de week: één schema
    const twin = made.find(m => nameKey(m.p.naam) === nameKey(p.naam) && JSON.stringify(m.p.rows) === JSON.stringify(p.rows))
    let id = p.existing?.id ?? twin?.id
    if (id === undefined) {
      const naam = freeName(p.naam, names)
      const res = await createTemplate(username, naam, p.rows.map(r => ({ oefening_naam: r.naam, categorie: r.categorie, doel: r.doel })))
      if (!res.ok || res.id === undefined) { await drop(undo.created); return null }
      id = res.id
      names.push(naam)
      undo.created.push(id)
      made.push({ p, id })
    }
    week.push({ day: p.day, id })
  }
  const res = await setWeek(username, week)
  if (res === 'ok') {
    if (s.goals) for (const p of plan) if (p.existing && !undo.aimed.some(id => p.existing!.items.some(x => x.id === id))) undo.aimed.push(...await aim(p.existing, p.rows))
    return undo
  }
  // je oude week is nog heel: alleen de nieuwe schema's weer weg. Half gelukt: eerst je week terug,
  // want een schema weggooien haalt ook de dag leeg waar het op staat
  if (res === 'untouched') await drop(undo.created)
  else await undoWeek(username, undo)
  return null
}
