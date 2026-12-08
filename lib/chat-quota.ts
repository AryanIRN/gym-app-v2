/**
 * Daglimiet voor AI-aanroepen (coach-chat en War Room-planner) van
 * niet-eigenaren. Telt in de database via titan_chat_quota(): een teller die
 * gebruikers zelf niet kunnen lezen of wissen.
 */
import type { AuthedUser } from '@/lib/server-auth'

export const DAILY_LIMIT = Math.max(1, parseInt(process.env.CHAT_DAILY_LIMIT || '15', 10) || 15)

/** true = deze aanroep mag nog. Bij twijfel (databasefout): weigeren. */
export async function checkDailyQuota(me: AuthedUser): Promise<boolean> {
  const { data, error } = await me.db.rpc('titan_chat_quota', { p_limit: DAILY_LIMIT })
  if (!error) return data === true

  // Functie bestaat nog niet (migratie nog niet gedraaid): oude telling via chat_messages.
  if (error.code === 'PGRST202' || error.code === '42883') {
    const dayStart = new Date()
    dayStart.setUTCHours(0, 0, 0, 0)
    const { count, error: countError } = await me.db
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('username', me.username)
      .eq('role', 'user')
      .gte('created_at', dayStart.toISOString())
    if (countError) return false
    return (count ?? 0) <= DAILY_LIMIT
  }

  console.error('CHAT QUOTA ERROR:', error)
  return false
}
