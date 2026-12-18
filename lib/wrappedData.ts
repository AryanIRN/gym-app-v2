/**
 * Haalt alles op voor TITAN Wrapped: je logs (hele geschiedenis t/m het jaar,
 * voor de PR-baseline), sessies, cardio en de jaarlogs van je vrienden.
 * Een mislukte vriendenquery is geen ramp: die dia valt dan gewoon weg.
 */
import { supabase } from '@/lib/supabase'
import { fetchAllLogs } from '@/lib/logs'
import { listFriends } from '@/lib/friends'
import {
  computeWrapped, rankPeers,
  type WrappedLog, type WrappedSession, type WrappedCardio, type PeerRow, type WrappedStats, type PeerEntry,
} from '@/lib/wrapped'

export interface WrappedData { stats: WrappedStats; peers: PeerEntry[] | null }

const PAGE = 1000

async function friendRows(names: string[], year: number): Promise<PeerRow[]> {
  const all: PeerRow[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('logs')
      .select('username, datum, sets_data')
      .in('username', names)
      .gte('datum', `${year}-01-01`)
      .lte('datum', `${year}-12-31`)
      .order('datum', { ascending: true })
      .range(from, from + PAGE - 1)
    if (error || !data) break
    all.push(...(data as PeerRow[]))
    if (data.length < PAGE) break
  }
  return all
}

export async function loadWrapped(user: string, year: number): Promise<WrappedData> {
  const from = `${year}-01-01`, to = `${year}-12-31`
  const [logs, sessions, cardio, friends] = await Promise.all([
    fetchAllLogs<WrappedLog>(user, 'oefening_naam, datum, created_at, sets_data', q => q.lte('datum', to)),
    supabase.from('workout_sessions').select('datum, duration_sec').eq('username', user).gte('datum', from).lte('datum', to).limit(2000)
      .then(r => (r.data ?? []) as WrappedSession[], () => []),
    supabase.from('cardio_logs').select('datum, duur_min, soort').eq('username', user).gte('datum', from).lte('datum', to).limit(1000)
      .then(r => (r.data ?? []) as WrappedCardio[], () => []),
    listFriends(user).catch(() => []),
  ])

  const stats = computeWrapped(year, logs, sessions, cardio)

  let peers: PeerEntry[] | null = null
  const names = friends.map(f => f.username).filter(n => n !== user)
  if (names.length > 0 && stats.days > 0) {
    try {
      const rows = await friendRows(names, year)
      const ranked = rankPeers(year, rows, user, stats)
      peers = ranked.length > 1 ? ranked : null
    } catch { peers = null }
  }
  return { stats, peers }
}
