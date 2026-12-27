/**
 * Een schema opslaan zonder dat het ooit leeg kan raken: eerst de nieuwe
 * oefeningen erin, dan pas de oude eruit. Gaat het tussendoor mis, dan worden
 * de nieuwe weer weggehaald en staat je schema er nog zoals het was.
 */
import { supabase } from '@/lib/supabase'

export interface TemplateRow { oefening_naam: string; categorie?: string | null; /** "4 × 6-8" */ doel?: string | null }
type Id = string | number

const rowsFor = (template_id: Id, list: TemplateRow[]) =>
  list.map((o, volgorde) => ({ template_id, oefening_naam: o.oefening_naam, categorie: o.categorie ?? 'Overig', volgorde, ...(o.doel ? { doel: o.doel } : {}) }))

/** Zet de oefeningen erin. Bestaat de kolom `doel` nog niet in de database, dan zonder. */
async function fill(template_id: Id, list: TemplateRow[]) {
  const put = (l: TemplateRow[]) => supabase.from('template_oefeningen').insert(rowsFor(template_id, l)).select('id')
  const res = await put(list)
  const old = res.error?.code === 'PGRST204' || res.error?.code === '42703'
  return old && list.some(o => o.doel) ? put(list.map(o => ({ ...o, doel: null }))) : res
}

const drop = (ids: Id[]) => supabase.from('template_oefeningen').delete().in('id', ids)

/**
 * Vervangt naam en oefeningen van een bestaand schema. Geeft false als er niets
 * veranderd is. `known` zijn de regels die het scherm al had: offline is de
 * lijst niet opnieuw op te halen.
 */
export async function updateTemplate(id: Id, naam: string, list: TemplateRow[], known: Id[] = []): Promise<boolean> {
  const { data: now } = await supabase.from('template_oefeningen').select('*').eq('template_id', id)
  const old = [...new Set([...known, ...(now ?? []).map(r => r.id as Id)])]
  // niet te lezen en ook niets bekend: dan zouden de oude regels blijven staan
  if (!now && !old.length) return false
  const { error: nameErr } = await supabase.from('templates').update({ naam }).eq('id', id)
  if (nameErr) return false
  // het schermpje kent alleen namen: het doel van de coach blijft bij de oefening
  const goals = new Map((now ?? []).map(r => [r.oefening_naam as string, r.doel as string | null | undefined]))
  const { data: fresh, error: insErr } = await fill(id, list.map(o => ({ ...o, doel: o.doel ?? goals.get(o.oefening_naam) })))
  if (insErr || !fresh) return false
  if (!old.length) return true
  const { error: delErr } = await drop(old)
  if (!delErr) return true
  await drop(fresh.map(r => r.id as Id))
  return false
}

/** Nieuw schema; lukt het vullen niet, dan blijft er geen leeg schema achter. */
export async function createTemplate(username: string, naam: string, list: TemplateRow[]): Promise<{ ok: boolean; duplicate?: boolean; id?: Id }> {
  const { data, error } = await supabase.from('templates').insert([{ naam, username }]).select('id').single()
  if (error || !data) return { ok: false, duplicate: error?.code === '23505' }
  const { error: insErr } = await fill(data.id, list)
  if (!insErr) return { ok: true, id: data.id }
  await supabase.from('templates').delete().eq('id', data.id)
  return { ok: false }
}

/** Naam die nog vrij is: "Push", anders "Push 2", "Push 3"… */
export function freeName(naam: string, taken: string[]): string {
  const used = new Set(taken.map(n => n.trim().toLowerCase()))
  if (!used.has(naam.trim().toLowerCase())) return naam.trim()
  let i = 2
  while (used.has(`${naam.trim()} ${i}`.toLowerCase())) i++
  return `${naam.trim()} ${i}`
}
