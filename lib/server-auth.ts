/**
 * Voor API-routes: wie roept dit aan? Nooit de naam uit de request-body
 * geloven — alleen de inlog-token (Authorization: Bearer …), gecontroleerd door
 * Supabase, en de naam die de database aan dat account koppelt.
 *
 * Elke route krijgt ook een Supabase-client die als déze gebruiker praat, zodat
 * RLS op de server precies hetzelfde afdwingt als in de app.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

/** Wie onbeperkt mag chatten en het betaalde AI-spoor mag kiezen. */
export const OWNER_USERNAME = process.env.TITAN_OWNER_USERNAME || 'Aryan'

export interface AuthedUser {
  userId: string
  username: string
  isOwner: boolean
  db: SupabaseClient
}

const deny = (status: number, msg: string) =>
  new Response(msg, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })

/** Geeft de gebruiker terug, of een kant-en-klaar 401/403-antwoord. */
export async function requireUser(req: Request): Promise<AuthedUser | Response> {
  const header = req.headers.get('authorization') || ''
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : ''
  if (!token || token === anonKey) return deny(401, 'Niet ingelogd')

  const db = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })

  const { data: { user }, error } = await db.auth.getUser(token)
  if (error || !user) return deny(401, 'Sessie verlopen, log opnieuw in')

  const { data: profile } = await db.from('profiles').select('username').eq('user_id', user.id).maybeSingle()
  if (profile?.username) {
    return { userId: user.id, username: profile.username, isOwner: profile.username === OWNER_USERNAME, db }
  }

  return deny(403, 'Geen profiel gevonden voor dit account')
}

/** Tekst inkorten tot een maximum aantal tekens (en altijd een string). */
export const clip = (v: unknown, max: number): string => String(v ?? '').slice(0, max)
