'use client'
import { useEffect, useState } from 'react'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { Skeleton } from '@/app/components/ui/Skeleton'
import { toLocalDateString } from '@/lib/date'
import { Icon, Eyebrow, Delta } from '@/app/components/ui/titan'
import { SetData } from '@/app/types'
import { nl } from '@/lib/format'
import { bestOf, mergeBest, newRecord, NO_BEST, type Best } from '@/lib/records'
import { mondayOf, weekStreak } from '@/lib/streak'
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

export default function WeeklyRecap({ currentUser, weeklyGoal, refreshTrigger }: WeeklyRecapProps) {
  const [data, setData] = useState<RecapData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetch = async () => {
      setLoading(true)
      const thisMonday = mondayOf(new Date())
      const thisWeekStr = toLocalDateString(thisMonday)
      const lastWeekStr = toLocalDateString(addDays(thisMonday, -7))
      // eerlijk vergelijken: vorige week tot en met dezelfde dag
      const sameDay = toLocalDateString(addDays(new Date(), -7))
      const logs = await fetchAllLogs<{ datum: string; oefening_naam: string; sets_data: SetData[] | null }>(currentUser, 'datum, oefening_naam, sets_data')

      const thisStats: WeekStats = { sets: 0, volume: 0, prs: 0 }
      const lastStats: WeekStats = { sets: 0, volume: 0, prs: 0 }
      const best = new Map<string, Best>()
      const newPRs = new Set<string>()
      for (const log of logs) { // oud → nieuw
        const key = nameKey(log.oefening_naam)
        const prev = best.get(key) ?? NO_BEST
        const now = bestOf(log.sets_data)
        if (log.datum >= thisWeekStr && newRecord(prev, now)) newPRs.add(key)
        best.set(key, mergeBest(prev, now))
        if (log.datum < lastWeekStr || (log.datum < thisWeekStr && log.datum > sameDay)) continue
        const stats = log.datum >= thisWeekStr ? thisStats : lastStats
        stats.volume += logVolume(log.sets_data)
        stats.sets += workSetCount(log.sets_data)
      }
      thisStats.prs = newPRs.size
      const streak = weekStreak(logs.map(l => l.datum), weeklyGoal)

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
            {streak === 1 ? 'Weekdoel gehaald' : `Weekdoel ${streak}× op rij`}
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
      <p className="sub" style={{ marginTop: 14, fontSize: 12, color: 'var(--text-3)' }}>
        Vergeleken met vorige week{new Date().getDay() === 0 ? '' : ` tot en met ${new Date().toLocaleDateString('nl-NL', { weekday: 'long' })}`}
      </p>
    </div>
  )
}
