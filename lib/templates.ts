/**
 * Een schema opslaan zonder dat het ooit leeg kan raken: eerst de nieuwe
 * oefeningen erin, dan pas de oude eruit. Gaat het tussendoor mis, dan worden
 * de nieuwe weer weggehaald en staat je schema er nog zoals het was.
 */
import { supabase } from '@/lib/supabase'

export interface TemplateRow { oefening_naam: string; categorie?: string | null }

const rowsFor = (template_id: number, list: TemplateRow[]) =>
  list.map((o, volgorde) => ({ template_id, oefening_naam: o.oefening_naam, categorie: o.categorie, volgorde }))

const drop = (ids: number[]) => supabase.from('template_oefeningen').delete().in('id', ids)

/**
 * Vervangt naam en oefeningen van een bestaand schema. Geeft false als er niets
 * veranderd is. `known` zijn de regels die het scherm al had: offline is de
 * lijst niet opnieuw op te halen.
 */
export async function updateTemplate(id: number, naam: string, list: TemplateRow[], known: number[] = []): Promise<boolean> {
  const { data: now } = await supabase.from('template_oefeningen').select('id').eq('template_id', id)
  const old = [...new Set([...known, ...(now ?? []).map(r => r.id as number)])]
  // niet te lezen en ook niets bekend: dan zouden de oude regels blijven staan
  if (!now && !old.length) return false
  const { error: nameErr } = await supabase.from('templates').update({ naam }).eq('id', id)
  if (nameErr) return false
  const { data: fresh, error: insErr } = await supabase.from('template_oefeningen').insert(rowsFor(id, list)).select('id')
  if (insErr || !fresh) return false
  if (!old.length) return true
  const { error: delErr } = await drop(old)
  if (!delErr) return true
  await drop(fresh.map(r => r.id))
  return false
}

/** Nieuw schema; lukt het vullen niet, dan blijft er geen leeg schema achter. */
export async function createTemplate(username: string, naam: string, list: TemplateRow[]): Promise<{ ok: boolean; duplicate?: boolean }> {
  const { data, error } = await supabase.from('templates').insert([{ naam, username }]).select('id').single()
  if (error || !data) return { ok: false, duplicate: error?.code === '23505' }
  const { error: insErr } = await supabase.from('template_oefeningen').insert(rowsFor(data.id, list))
  if (!insErr) return { ok: true }
  await supabase.from('templates').delete().eq('id', data.id)
  return { ok: false }
}
