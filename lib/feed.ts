/**
 * Vriendenfeed: per persoon per trainingsdag één kaart, met PR's erin.
 * Een PR telt (net als elders in de app) alleen als hij een eerder record
 * van die oefening verbetert — een eerste log is een startpunt.
 *
 * High-fives staan in de tabel `high_fives` (migratie 20261130_high_fives.sql).
 * Bestaat die tabel nog niet, dan werkt de feed gewoon zonder high-fives.
 */
import { supabase } from '@/lib/supabase'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { listFriends } from '@/lib/friends'
import { logVolume } from '@/lib/stats'
import { bestOf, mergeBest, newRecord, NO_BEST, type Best } from '@/lib/records'
import { toLocalDateString } from '@/lib/date'
import type { SetData } from '@/app/types'

export interface FeedPR { naam: string; weight: number; prev: number; unit: 'kg' | 'reps' }

export interface FeedEvent {
  key: string            // "<username>:<datum>" — ook de sleutel voor high-fives
  user: string
  datum: string
  at: string             // laatste log van die dag (voor sortering)
  exercises: string[]
  volume: number         // kg
  prs: FeedPR[]
}

export interface HighFiveInfo { count: number; mine: boolean; from: string[] }

interface RawLog { oefening_naam: string; datum: string; created_at?: string; sets_data: SetData[] | null }

const DAYS = 21

/** Feed voor jou en je (niet-privé) vrienden, nieuwste eerst. */
export async function buildFeed(me: string): Promise<FeedEvent[]> {
  const friends = await listFriends(me).catch(() => [])
  const people = [me, ...friends.filter(f => !f.isPrivate).map(f => f.username)]
  const since = new Date(); since.setDate(since.getDate() - DAYS)
  const sinceStr = toLocalDateString(since)

  const perPerson = await Promise.all(people.map(async user => {
    // volledige geschiedenis: nodig om te weten of iets een verbetering is
    const logs = await fetchAllLogs<RawLog>(user, 'oefening_naam, datum, created_at, sets_data').catch(() => [])
    const best = new Map<string, Best>()
    const days = new Map<string, FeedEvent>()
    for (const log of logs) {
      const sets = Array.isArray(log.sets_data) ? log.sets_data : []
      const k = nameKey(log.oefening_naam)
      const prev = best.get(k) ?? NO_BEST
      const now = bestOf(sets)
      const rec = newRecord(prev, now)
      best.set(k, mergeBest(prev, now))
      if (log.datum < sinceStr) continue

      let ev = days.get(log.datum)
      if (!ev) {
        ev = { key: `${user}:${log.datum}`, user, datum: log.datum, at: log.created_at ?? log.datum, exercises: [], volume: 0, prs: [] }
        days.set(log.datum, ev)
      }
      if (!ev.exercises.includes(log.oefening_naam)) ev.exercises.push(log.oefening_naam)
      ev.volume += logVolume({ sets_data: sets })
      if ((log.created_at ?? '') > ev.at) ev.at = log.created_at!
      if (rec) {
        const existing = ev.prs.find(p => nameKey(p.naam) === k)
        if (existing) existing.weight = Math.max(existing.weight, rec.value)
        else ev.prs.push({ naam: log.oefening_naam, weight: rec.value, prev: rec.prev, unit: rec.unit })
      }
    }
    return [...days.values()]
  }))

  return perPerson.flat().sort((a, b) => (b.datum === a.datum ? b.at.localeCompare(a.at) : b.datum.localeCompare(a.datum)))
}

/** High-fives per kaart. `null` = tabel bestaat (nog) niet. */
export async function loadHighFives(me: string, keys: string[]): Promise<Map<string, HighFiveInfo> | null> {
  const map = new Map<string, HighFiveInfo>()
  if (!keys.length) return map
  const { data, error } = await supabase.from('high_fives').select('from_user, event_key').in('event_key', keys)
  if (error) return null
  for (const row of data ?? []) {
    const info = map.get(row.event_key) ?? { count: 0, mine: false, from: [] }
    info.count++
    if (row.from_user === me) info.mine = true
    else info.from.push(row.from_user)
    map.set(row.event_key, info)
  }
  return map
}

export async function giveHighFive(me: string, ev: FeedEvent): Promise<boolean> {
  const { error } = await supabase.from('high_fives').insert({ from_user: me, to_user: ev.user, event_key: ev.key })
  return !error
}

export async function takeBackHighFive(me: string, ev: FeedEvent): Promise<boolean> {
  const { error } = await supabase.from('high_fives').delete().eq('from_user', me).eq('event_key', ev.key)
  return !error
}

const SEEN_KEY = 'titan_feed_seen'

/** Aantal high-fives dat je kreeg sinds je de feed voor het laatst opende. */
export async function countNewHighFives(me: string): Promise<number> {
  let since = '1970-01-01T00:00:00Z'
  try { since = localStorage.getItem(SEEN_KEY) || since } catch { /* ignore */ }
  const { count, error } = await supabase
    .from('high_fives')
    .select('id', { count: 'exact', head: true })
    .eq('to_user', me)
    .neq('from_user', me)
    .gt('created_at', since)
  return error ? 0 : count ?? 0
}

export function markFeedSeen() {
  try { localStorage.setItem(SEEN_KEY, new Date().toISOString()) } catch { /* ignore */ }
}
