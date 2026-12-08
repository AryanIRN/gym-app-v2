/**
 * Vrienden + privacy. Helpers rond de friends-tabel en de friend_code /
 * is_private velden op user_bio. Privacy wordt in de database afgedwongen
 * (RLS, zie supabase/migrations/20261208_security_rls.sql): je ziet alleen
 * logs van geaccepteerde vrienden die niet op privé staan. Zoeken naar
 * mensen gaat via functies die alleen naam + privé-vlag teruggeven.
 */
import { supabase } from '@/lib/supabase'

// zonder verwarrende tekens (0/O, 1/I)
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
function generateCode(len = 6): string {
  let s = ''
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  return s
}

export interface FriendInfo { username: string; isPrivate: boolean }

/** Haalt friend_code + privacy van de gebruiker; maakt een code aan als die ontbreekt. */
export async function getMyProfileMeta(username: string): Promise<{ code: string | null; isPrivate: boolean }> {
  const { data } = await supabase.from('user_bio').select('friend_code, is_private').eq('username', username).maybeSingle()
  let code = data?.friend_code ?? null
  if (!code) code = await ensureFriendCode(username)
  return { code, isPrivate: !!data?.is_private }
}

export async function ensureFriendCode(username: string): Promise<string | null> {
  const { data } = await supabase.from('user_bio').select('friend_code').eq('username', username).maybeSingle()
  if (data?.friend_code) return data.friend_code
  for (let i = 0; i < 6; i++) {
    const code = generateCode()
    const { error } = await supabase.from('user_bio').upsert({ username, friend_code: code }, { onConflict: 'username' })
    if (!error) return code // bij code-collisie throwt de unieke index → opnieuw
  }
  return null
}

export async function setPrivacy(username: string, isPrivate: boolean): Promise<boolean> {
  const { error } = await supabase.from('user_bio').upsert({ username, is_private: isPrivate }, { onConflict: 'username' })
  if (error) console.error('Privacy opslaan mislukt:', error)
  return !error
}

/** RPC bestaat nog niet (migratie nog niet gedraaid)? Dan de oude manier. */
const rpcMissing = (e: { code?: string } | null) => !!e && (e.code === 'PGRST202' || e.code === '42883')

/** Zoekt een gebruiker op exacte friend_code of (hoofdletter-ongevoelig) gebruikersnaam. */
export async function lookupUser(query: string): Promise<FriendInfo | null> {
  const q = query.trim().slice(0, 40)
  if (!q) return null

  const rpc = await supabase.rpc('titan_lookup_user', { q })
  if (!rpc.error) {
    const row = (rpc.data as { username: string; is_private: boolean }[] | null)?.[0]
    return row ? { username: row.username, isPrivate: !!row.is_private } : null
  }
  if (!rpcMissing(rpc.error)) return null

  const byCode = await supabase.from('user_bio').select('username, is_private').eq('friend_code', q.toUpperCase()).limit(1)
  if (byCode.data && byCode.data[0]) return { username: byCode.data[0].username, isPrivate: !!byCode.data[0].is_private }

  const byName = await supabase.from('user_bio').select('username, is_private').ilike('username', q).limit(1)
  if (byName.data && byName.data[0]) return { username: byName.data[0].username, isPrivate: !!byName.data[0].is_private }

  // gebruiker met logs maar (nog) geen bio-rij
  const byLog = await supabase.from('logs').select('username').ilike('username', q).limit(1)
  if (byLog.data && byLog.data[0]) return { username: byLog.data[0].username, isPrivate: false }

  return null
}

async function fetchPrivacy(names: string[]): Promise<Map<string, boolean>> {
  if (!names.length) return new Map()
  const { data } = await supabase.from('user_bio').select('username, is_private').in('username', names)
  return new Map((data || []).map(b => [b.username, !!b.is_private]))
}

/** Geaccepteerde, wederzijdse vrienden (relatie in beide richtingen geteld). */
export async function listFriends(username: string): Promise<FriendInfo[]> {
  const { data } = await supabase
    .from('friends')
    .select('username, friend_username, created_at')
    .eq('status', 'accepted')
    .or(`username.eq.${username},friend_username.eq.${username}`)
    .order('created_at', { ascending: false })
  const names = (data || []).map(r => (r.username === username ? r.friend_username : r.username))
  const priv = await fetchPrivacy(names)
  return names.map(n => ({ username: n, isPrivate: priv.get(n) ?? false }))
}

/** Live zoeken naar mensen op (deel van) gebruikersnaam of exacte vriendcode. */
export async function searchUsers(me: string, query: string): Promise<FriendInfo[]> {
  const term = query.trim().replace(/[,%()*_\\]/g, '').slice(0, 40)
  if (term.length < 1) return []

  const rpc = await supabase.rpc('titan_search_users', { term })
  if (!rpc.error) {
    return ((rpc.data as { username: string; is_private: boolean }[] | null) ?? [])
      .filter(r => r.username && r.username.toLowerCase() !== me.toLowerCase())
      .map(r => ({ username: r.username, isPrivate: !!r.is_private }))
  }
  if (!rpcMissing(rpc.error)) return []

  const { data } = await supabase
    .from('user_bio')
    .select('username, is_private')
    .or(`username.ilike.%${term}%,friend_code.eq.${term.toUpperCase()}`)
    .limit(8)
  const seen = new Set<string>()
  const res: FriendInfo[] = []
  for (const r of data || []) {
    if (!r.username || r.username.toLowerCase() === me.toLowerCase() || seen.has(r.username)) continue
    seen.add(r.username)
    res.push({ username: r.username, isPrivate: !!r.is_private })
  }
  return res
}

/** Uitgaande verzoeken die nog niet geaccepteerd zijn. */
export async function listOutgoingRequests(username: string): Promise<string[]> {
  const { data } = await supabase.from('friends').select('friend_username').eq('username', username).eq('status', 'pending')
  return (data || []).map(r => r.friend_username)
}

/** Binnenkomende verzoeken (mensen die jou hebben toegevoegd). */
export async function listIncomingRequests(username: string): Promise<string[]> {
  const { data } = await supabase
    .from('friends')
    .select('username')
    .eq('friend_username', username)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
  return (data || []).map(r => r.username)
}

/**
 * Stuur een vriendverzoek. Heeft de ander jou al uitgenodigd, dan wordt dat
 * meteen geaccepteerd (jullie zijn dan direct vrienden).
 */
export async function requestFriend(me: string, other: string): Promise<{ message: string; accepted: boolean }> {
  if (other.toLowerCase() === me.toLowerCase()) return { message: 'Dat ben jij 😄', accepted: false }
  const { data } = await supabase
    .from('friends')
    .select('username, friend_username, status')
    .or(`and(username.eq.${me},friend_username.eq.${other}),and(username.eq.${other},friend_username.eq.${me})`)
  const rows = data || []

  if (rows.some(r => r.status === 'accepted')) return { message: `Jullie zijn al vrienden`, accepted: false }

  const incoming = rows.find(r => r.username === other && r.friend_username === me && r.status === 'pending')
  if (incoming) {
    await supabase.from('friends').update({ status: 'accepted' }).eq('username', other).eq('friend_username', me)
    return { message: `Je bent nu vrienden met ${other}! 🎉`, accepted: true }
  }
  if (rows.some(r => r.username === me && r.friend_username === other && r.status === 'pending')) {
    return { message: 'Verzoek is al verstuurd', accepted: false }
  }
  const { error } = await supabase.from('friends').insert({ username: me, friend_username: other, status: 'pending' })
  if (error) return { message: 'Versturen mislukt', accepted: false }
  return { message: `Verzoek verstuurd naar ${other}`, accepted: false }
}

export async function acceptRequest(me: string, requester: string): Promise<boolean> {
  const { data, error } = await supabase.from('friends').update({ status: 'accepted' })
    .eq('username', requester).eq('friend_username', me).eq('status', 'pending').select()
  if (error) console.error('Verzoek accepteren mislukt:', error)
  return !error && !!data && data.length > 0
}

export async function declineRequest(me: string, requester: string): Promise<boolean> {
  const { error } = await supabase.from('friends').delete()
    .eq('username', requester).eq('friend_username', me).eq('status', 'pending')
  return !error
}

/** Verwijder de vriendschap (in welke richting dan ook). */
export async function removeFriend(me: string, other: string): Promise<boolean> {
  const { error } = await supabase.from('friends').delete()
    .or(`and(username.eq.${me},friend_username.eq.${other}),and(username.eq.${other},friend_username.eq.${me})`)
  return !error
}

/** Is dit profiel privé? (voor het bekijken van een ander) */
export async function isUserPrivate(username: string): Promise<boolean> {
  const { data } = await supabase.from('user_bio').select('is_private').eq('username', username).maybeSingle()
  return !!data?.is_private
}
