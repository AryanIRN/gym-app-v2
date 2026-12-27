/**
 * Log-fetch helpers.
 *
 * Supabase silently caps every select at 1000 rows. Views that aggregate the
 * full training history (codex, PR dashboard, kalender, recap) used to fetch
 * "all" logs in one query and lost everything past row 1000. Always go through
 * fetchAllLogs() for whole-history reads.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

const PAGE_SIZE = 1000

// Loose builder type: supabase's filter builder generics don't compose well
// across dynamic column lists, and this app types its rows at the call site.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type QueryModifier = (query: any) => any

/**
 * Fetch ALL logs for a user, paging past the 1000-row cap.
 * `modify` can add extra filters (e.g. q => q.lt('datum', cutoff)).
 * Rows come back in chronological order (datum, then created_at).
 */
export async function fetchAllLogs<T = Record<string, unknown>>(
  username: string,
  columns: string,
  modify?: QueryModifier,
  /** op de server: de client van de aanvrager */
  db: SupabaseClient = supabase,
): Promise<T[]> {
  const all: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    let query = db
      .from('logs')
      .select(columns)
      .eq('username', username)
      .order('datum', { ascending: true })
      .order('created_at', { ascending: true })
      .range(from, from + PAGE_SIZE - 1)
    if (modify) query = modify(query)
    const { data, error } = await query
    if (error || !data) break
    all.push(...(data as T[]))
    if (data.length < PAGE_SIZE) break
  }
  return all
}

/**
 * Escape ilike wildcards so an exercise name matches literally but
 * case-insensitively ("Cable Fly" ↔ "CABLE FLY").
 */
export function nameMatch(name: string): string {
  return name.replace(/[\\%_]/g, m => '\\' + m)
}

/** Canonical grouping key for an exercise name (case/whitespace-insensitive). */
export function nameKey(name: string): string {
  return name.trim().toLowerCase()
}
