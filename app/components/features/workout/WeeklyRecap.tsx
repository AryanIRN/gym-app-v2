'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { Skeleton } from '@/app/components/ui/Skeleton'
import { toLocalDateString } from '@/lib/date'
import { Icon, Eyebrow, Delta } from '@/app/components/ui/titan'
import { SetData } from '@/app/types'
import { nl } from '@/lib/format'
import CountUp from '@/app/components/ui/CountUp'

interface WeeklyRecapProps {
  currentUser: string
  weeklyGoal: number
  refreshTrigger: number
}

interface WeekStats {
  sets: number
  volume: number
  prs: number
}

interface RecapData {
  thisWeek: WeekStats
  lastWeek: WeekStats
  streak: number
}

/** Returns Monday 00:00 of the week containing the given date. */
function startOfWeek(d: Date): Date {
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(d.getFullYear(), d.getMonth(), diff)
  return monday
}

function addDays(d: Date, n: number): Date {
  const result = new Date(d)
  result.setDate(result.getDate() + n)
  return result
}

/** Sum (weight*reps) across all non-warmup sets in a log row. */
function logVolume(sets: SetData[] | null): number {
  if (!Array.isArray(sets)) return 0
  return sets.reduce((acc, s) => {
    if (s.type === 'warmup' || s.type === 'opwarmset') return acc
    const w = parseFloat(String(s.gewicht)) || 0
    const r = parseFloat(String(s.reps)) || 0
    return acc + w * r
  }, 0)
}

/** Count non-warmup sets that actually contain reps. */
function workSetCount(sets: SetData[] | null): number {
  if (!Array.isArray(sets)) return 0
  return sets.filter(s => {
    if (s.type === 'warmup' || s.type === 'opwarmset') return false
    return (parseFloat(String(s.reps)) || 0) > 0
  }).length
}

function maxWeight(sets: SetData[] | null): number {
  if (!Array.isArray(sets)) return 0
  let m = 0
  for (const s of sets) {
    if (s.type === 'warmup' || s.type === 'opwarmset' || s.status === 'failed') continue
    const w = parseFloat(String(s.gewicht)) || 0
    if (w > m) m = w
  }
  return m
}

export default function WeeklyRecap({ currentUser, weeklyGoal, refreshTrigger }: WeeklyRecapProps) {
  const [data, setData] = useState<RecapData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetch = async () => {
      setLoading(true)
      const today = new Date()
      const thisMonday = startOfWeek(today)
      const lastMonday = addDays(thisMonday, -7)

      // Pull all logs from last week through today + all-time PRs
      const { data: recentLogs } = await supabase
        .from('logs')
        .select('datum, oefening_naam, sets_data')
        .eq('username', currentUser)
        .gte('datum', toLocalDateString(lastMonday))
        .lte('datum', toLocalDateString(addDays(thisMonday, 6)))

      // For PR detection we need historical max per exercise BEFORE this week
      // (paged — a long history exceeds Supabase's silent 1000-row cap)
      const priorLogs = await fetchAllLogs<{ oefening_naam: string; sets_data: SetData[] | null }>(
        currentUser,
        'oefening_naam, sets_data',
        q => q.lt('datum', toLocalDateString(thisMonday))
      )

      // For streak: all distinct workout dates ever
      const allLogs = await fetchAllLogs<{ datum: string }>(currentUser, 'datum')

      // Build all-time max per exercise (before this week), case-insensitive
      const priorMax: Record<string, number> = {}
      priorLogs.forEach(log => {
        const m = maxWeight(log.sets_data)
        const key = nameKey(log.oefening_naam)
        if (m > (priorMax[key] || 0)) priorMax[key] = m
      })

      const thisStats: WeekStats = { sets: 0, volume: 0, prs: 0 }
      const lastStats: WeekStats = { sets: 0, volume: 0, prs: 0 }
      const thisWeekStr = toLocalDateString(thisMonday)
      const newPRsThisWeek: Record<string, number> = {}

      recentLogs?.forEach(log => {
        const inThisWeek = log.datum >= thisWeekStr
        const stats = inThisWeek ? thisStats : lastStats
        stats.volume += logVolume(log.sets_data)
        stats.sets += workSetCount(log.sets_data)

        if (inThisWeek) {
          const m = maxWeight(log.sets_data)
          const key = nameKey(log.oefening_naam)
          const benchmark = priorMax[key] || 0
          if (m > benchmark && m > (newPRsThisWeek[key] || 0)) {
            newPRsThisWeek[key] = m
          }
        }
      })

      thisStats.prs = Object.keys(newPRsThisWeek).length

      // Streak = consecutive weeks meeting weekly goal, working backwards from this week.
      // We count weeks where session count >= goal. Current week counts only if already met.
      let streak = 0
      const allDates = new Set<string>(allLogs.map(l => l.datum))
      let cursorWeekStart = thisMonday
      while (true) {
        let count = 0
        for (let i = 0; i < 7; i++) {
          if (allDates.has(toLocalDateString(addDays(cursorWeekStart, i)))) count++
        }
        if (count >= weeklyGoal) {
          streak++
          cursorWeekStart = addDays(cursorWeekStart, -7)
        } else {
          break
        }
      }

      setData({ thisWeek: thisStats, lastWeek: lastStats, streak })
      setLoading(false)
    }
    fetch()
  }, [currentUser, weeklyGoal, refreshTrigger])

  if (loading) return <Skeleton className="h-32 w-full rounded-2xl" />
  if (!data) return null

  const { thisWeek, lastWeek, streak } = data
  const setsDelta = thisWeek.sets - lastWeek.sets
  const volumeDelta = thisWeek.volume - lastWeek.volume
  const volumePct = lastWeek.volume > 0 ? Math.round((volumeDelta / lastWeek.volume) * 100) : 0

  return (
    <div className="card anim-up" style={{ marginBottom: 16 }}>
      {/* Streak corner — gold/orange flame badge */}
      {streak > 0 && (
        <div
          style={{
            position: 'absolute', top: 0, right: 0,
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '7px 12px',
            borderRadius: '0 var(--r-card) 0 var(--r-card)',
            background: 'var(--gold-soft)',
            borderBottom: '1px solid var(--gold-soft)',
            borderLeft: '1px solid var(--gold-soft)',
          }}
        >
          <Icon name="flame" size={12} color="var(--gold-text)" fill="var(--gold-soft)" />
          <span
            className="num"
            style={{ fontSize: 11, color: 'var(--gold-text)', letterSpacing: '0.06em', textTransform: 'uppercase' }}
          >
            {streak} {streak === 1 ? 'week' : 'weken'}
          </span>
        </div>
      )}

      <div style={{ marginBottom: 18 }}>
        <Eyebrow icon="flame">Deze week</Eyebrow>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
        {/* Sets */}
        <div>
          <p className="stat-label">Sets</p>
          <p className="num" style={{ fontSize: 34, lineHeight: 1, marginTop: 6, color: 'var(--text)' }}>
            <CountUp value={thisWeek.sets} />
          </p>
          <p style={{ marginTop: 6 }}><Delta value={setsDelta} /></p>
        </div>

        {/* Volume — tons */}
        <div>
          <p className="stat-label">Volume</p>
          <p className="num" style={{ fontSize: 34, lineHeight: 1, marginTop: 6, color: 'var(--text)' }}>
            <CountUp value={Math.round(thisWeek.volume / 100) / 10} format={n => nl(n, 1)} />
            <span className="num" style={{ fontSize: 16, color: 'var(--text-3)' }}>t</span>
          </p>
          <p style={{ marginTop: 6 }}><Delta value={volumePct} suffix="%" /></p>
        </div>

        {/* PR's — gold */}
        <div>
          <p className="stat-label">PR&apos;s</p>
          <p
            className="num"
            style={{
              fontSize: 34, lineHeight: 1, marginTop: 6,
              display: 'flex', alignItems: 'baseline', gap: 5,
              color: thisWeek.prs > 0 ? 'var(--gold-text)' : 'var(--text)',
            }}
          >
            {thisWeek.prs}
            {thisWeek.prs > 0 && <Icon name="trophy" size={13} color="var(--gold-text)" />}
          </p>
          <p className="sub" style={{ marginTop: 6, fontSize: 11, color: thisWeek.prs > 0 ? 'var(--gold-text)' : 'var(--text-3)' }}>
            {thisWeek.prs > 0 ? 'nieuwe records' : 'nog geen'}
          </p>
        </div>
      </div>
    </div>
  )
}
