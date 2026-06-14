/**
 * Vrienden + privacy. Helpers rond de friends-tabel en de friend_code /
 * is_private velden op user_bio. Privacy wordt — net als de rest van deze
 * app — client-side afgedwongen (permissieve RLS).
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

/** Zoekt een gebruiker op exacte friend_code of (hoofdletter-ongevoelig) gebruikersnaam. */
export async function lookupUser(query: string): Promise<FriendInfo | null> {
  const q = query.trim()
  if (!q) return null

  const byCode = await supabase.from('user_bio').select('username, is_private').eq('friend_code', q.toUpperCase()).limit(1)
  if (byCode.data && byCode.data[0]) return { username: byCode.data[0].username, isPrivate: !!byCode.data[0].is_private }

  const byName = await supabase.from('user_bio').select('username, is_private').ilike('username', q).limit(1)
  if (byName.data && byName.data[0]) return { username: byName.data[0].username, isPrivate: !!byName.data[0].is_private }

  // gebruiker met logs maar (nog) geen bio-rij
  const byLog = await supabase.from('logs').select('username').ilike('username', q).limit(1)
  if (byLog.data && byLog.data[0]) return { username: byLog.data[0].username, isPrivate: false }

  return null
}

export async function listFriends(username: string): Promise<FriendInfo[]> {
  const { data } = await supabase.from('friends').select('friend_username').eq('username', username).order('created_at', { ascending: false })
  const names = (data || []).map(r => r.friend_username)
  if (!names.length) return []
  const { data: bios } = await supabase.from('user_bio').select('username, is_private').in('username', names)
  const priv = new Map((bios || []).map(b => [b.username, !!b.is_private]))
  return names.map(n => ({ username: n, isPrivate: priv.get(n) ?? false }))
}

export async function addFriend(username: string, friendUsername: string): Promise<{ error: string | null }> {
  if (friendUsername.toLowerCase() === username.toLowerCase()) return { error: 'Dat ben jij 😄' }
  const { error } = await supabase.from('friends').upsert(
    { username, friend_username: friendUsername },
    { onConflict: 'username,friend_username' }
  )
  return { error: error ? 'Toevoegen mislukt' : null }
}

export async function removeFriend(username: string, friendUsername: string): Promise<boolean> {
  const { error } = await supabase.from('friends').delete().eq('username', username).eq('friend_username', friendUsername)
  return !error
}

/** Is dit profiel privé? (voor het bekijken van een ander) */
export async function isUserPrivate(username: string): Promise<boolean> {
  const { data } = await supabase.from('user_bio').select('is_private').eq('username', username).maybeSingle()
  return !!data?.is_private
}
