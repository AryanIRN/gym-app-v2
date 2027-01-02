/** Haalt alles voor de coach op, als de ingelogde gebruiker zelf (RLS). */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { CoachData, CoachLog, Id } from '@/lib/coach/context'
import { shiftDay } from '@/lib/coach/context'
import { fetchAllLogs } from '@/lib/logs'

type Tpl = { id: Id; naam: string; template_oefeningen: { oefening_naam: string; volgorde: number | null; doel?: string | null }[] | null }

export async function loadCoachData(db: SupabaseClient, username: string, today: string): Promise<CoachData> {
  const mine = (table: string, cols: string) => db.from(table).select(cols).eq('username', username)
  const [logs, bio, tpl, week, planned, war, cardio, weights, exercises] = await Promise.all([
    fetchAllLogs<CoachLog>(username, 'oefening_naam, categorie, datum, created_at, notitie, sets_data', undefined, db),
    mine('user_bio', 'current_weight, weekly_goal').maybeSingle(),
    mine('templates', 'id, naam, template_oefeningen(*)').order('naam').limit(30),
    mine('recurring_schedule', 'day_of_week, template_id'),
    mine('workout_schedule', 'scheduled_date, template_id, is_completed').gte('scheduled_date', today).lte('scheduled_date', shiftDay(today, 7)),
    mine('war_room_config', 'config').maybeSingle(),
    mine('cardio_logs', 'datum, soort, duur_min, snelheid, incline, niveau, afstand_km').gte('datum', shiftDay(today, -28)).limit(200),
    mine('bodyweight_logs', 'datum, gewicht').gte('datum', shiftDay(today, -120)).order('datum', { ascending: true }).limit(200),
    db.from('oefeningen').select('naam, categorie').order('naam').limit(400),
  ])
  // liever geen antwoord dan een coach die denkt dat je nooit traint
  const broken = [bio, tpl, week].find(r => r.error)
  if (broken) throw new Error(`Gegevens voor de coach laden mislukt: ${broken.error!.message}`)
  const b = bio.data as { current_weight?: number; weekly_goal?: number } | null
  const rows = <T>(r: { data: unknown }) => (r.data ?? []) as T[]
  return {
    logs,
    bodyweight: Number(b?.current_weight) || null,
    weeklyGoal: Number(b?.weekly_goal) || null,
    templates: rows<Tpl>(tpl).map(t => {
      const ex = [...(t.template_oefeningen ?? [])].sort((x, y) => (x.volgorde ?? 0) - (y.volgorde ?? 0))
      return { id: t.id, naam: t.naam, oefeningen: ex.map(o => o.oefening_naam), doelen: ex.map(o => o.doel ?? null) }
    }),
    week: rows<{ day_of_week: number; template_id: Id }>(week).map(w => ({ day: w.day_of_week, templateId: w.template_id })),
    planned: rows<{ scheduled_date: string; template_id: Id; is_completed: boolean }>(planned).map(p => ({ date: p.scheduled_date, templateId: p.template_id, done: p.is_completed })),
    warRoom: ((war.data as { config?: CoachData['warRoom'] } | null)?.config) ?? null,
    cardio: rows(cardio),
    weights: rows(weights),
    exercises: rows(exercises),
  }
}
