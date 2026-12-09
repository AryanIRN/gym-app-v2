/**
 * Ranglijsten voor iedereen in de app, per week of all-time.
 * Logs worden gepagineerd opgehaald (Supabase geeft er max. 1000 per keer).
 */
import { supabase } from '@/lib/supabase'
import { logVolume, topWorkWeight, isSuccessfulPr, toNumber } from '@/lib/stats'
import { toLocalDateString } from '@/lib/date'
import type { SetData } from '@/app/types'

export type Metric = 'bench' | 'volume' | 'visits'
export type Period = 'week' | 'all'
export interface RankEntry { name: string; score: number }

interface Row { username: string; datum: string; oefening_naam: string; sets_data: SetData[] | null; notitie: string | null }

const PAGE = 1000

export function weekStart(d = new Date()): string {
  const x = new Date(d)
  const day = (x.getDay() + 6) % 7 // maandag = 0
  x.setDate(x.getDate() - day)
  return toLocalDateString(x)
}

async function fetchRows(period: Period, onlyBench: boolean): Promise<Row[]> {
  const all: Row[] = []
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from('logs').select('username, datum, oefening_naam, sets_data, notitie')
      .order('datum', { ascending: true }).range(from, from + PAGE - 1)
    if (period === 'week') q = q.gte('datum', weekStart())
    if (onlyBench) q = q.ilike('oefening_naam', '%bench press%')
    const { data, error } = await q
    if (error || !data) break
    all.push(...(data as Row[]))
    if (data.length < PAGE) break
  }
  return all
}

export async function rank(metric: Metric, period: Period): Promise<RankEntry[]> {
  const rows = await fetchRows(period, metric === 'bench')
  const score = new Map<string, number>()
  const days = new Map<string, Set<string>>()

  for (const r of rows) {
    const sets = Array.isArray(r.sets_data) ? r.sets_data : []
    if (metric === 'volume') {
      score.set(r.username, (score.get(r.username) ?? 0) + logVolume({ sets_data: sets }))
    } else if (metric === 'visits') {
      const s = days.get(r.username) ?? new Set<string>()
      s.add(r.datum); days.set(r.username, s)
    } else {
      // all-time: alleen geslaagde PR-pogingen; deze week: zwaarste werkset
      const failed = r.notitie?.includes('[FAILED]') || r.notitie?.includes('mislukt')
      if (failed) continue
      const w = period === 'all'
        ? sets.filter(isSuccessfulPr).reduce((m, s) => Math.max(m, toNumber(s.gewicht)), 0)
        : topWorkWeight(sets)
      if (w > (score.get(r.username) ?? 0)) score.set(r.username, w)
    }
  }
  if (metric === 'visits') for (const [u, s] of days) score.set(u, s.size)

  return [...score.entries()]
    .filter(([, v]) => v > 0)
    .map(([name, v]) => ({ name, score: metric === 'volume' ? Math.round(v) : v }))
    .sort((a, b) => b.score - a.score)
}

export const METRIC_LABEL: Record<Metric, { tab: string; unit: string; sub: (p: Period) => string }> = {
  bench: { tab: 'Bench', unit: 'kg', sub: p => (p === 'all' ? 'beste bench PR' : 'zwaarste bench deze week') },
  volume: { tab: 'Volume', unit: 'kg', sub: p => (p === 'all' ? 'totaal getild' : 'getild deze week') },
  visits: { tab: 'Sessies', unit: 'd', sub: p => (p === 'all' ? 'trainingsdagen' : 'dagen getraind deze week') },
}
