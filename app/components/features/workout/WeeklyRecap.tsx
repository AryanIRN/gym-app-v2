'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Flame, TrendingUp, TrendingDown, Trophy, Activity } from 'lucide-react'
import { Skeleton } from '@/app/components/ui/Skeleton'
import { toLocalDateString } from '@/lib/date'

interface WeeklyRecapProps {
  currentUser: string
  weeklyGoal: number
  refreshTrigger: number
}

interface WeekStats {
  sessions: number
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
function logVolume(sets: any[]): number {
  if (!Array.isArray(sets)) return 0
  return sets.reduce((acc, s) => {
    if (s.type === 'warmup' || s.type === 'opwarmset') return acc
    const w = parseFloat(String(s.gewicht)) || 0
    const r = parseFloat(String(s.reps)) || 0
    return acc + w * r
  }, 0)
}

function maxWeight(sets: any[]): number {
  if (!Array.isArray(sets)) return 0
  let m = 0
  for (const s of sets) {
    if (s.type === 'warmup' || s.type === 'opwarmset') continue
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
      const { data: priorLogs } = await supabase
        .from('logs')
        .select('oefening_naam, sets_data')
        .eq('username', currentUser)
        .lt('datum', toLocalDateString(thisMonday))

      // For streak: all distinct workout dates ever
      const { data: allLogs } = await supabase
        .from('logs')
        .select('datum')
        .eq('username', currentUser)
        .order('datum', { ascending: false })

      // Build all-time max per exercise (before this week)
      const priorMax: Record<string, number> = {}
      priorLogs?.forEach(log => {
        const m = maxWeight(log.sets_data)
        if (m > (priorMax[log.oefening_naam] || 0)) priorMax[log.oefening_naam] = m
      })

      const thisStats: WeekStats = { sessions: 0, volume: 0, prs: 0 }
      const lastStats: WeekStats = { sessions: 0, volume: 0, prs: 0 }
      const thisDates = new Set<string>()
      const lastDates = new Set<string>()
      const thisWeekStr = toLocalDateString(thisMonday)
      const newPRsThisWeek: Record<string, number> = {}

      recentLogs?.forEach(log => {
        const inThisWeek = log.datum >= thisWeekStr
        const stats = inThisWeek ? thisStats : lastStats
        const dates = inThisWeek ? thisDates : lastDates
        dates.add(log.datum)
        stats.volume += logVolume(log.sets_data)

        if (inThisWeek) {
          const m = maxWeight(log.sets_data)
          const benchmark = priorMax[log.oefening_naam] || 0
          if (m > benchmark && m > (newPRsThisWeek[log.oefening_naam] || 0)) {
            newPRsThisWeek[log.oefening_naam] = m
          }
        }
      })

      thisStats.sessions = thisDates.size
      lastStats.sessions = lastDates.size
      thisStats.prs = Object.keys(newPRsThisWeek).length

      // Streak = consecutive weeks meeting weekly goal, working backwards from this week.
      // We count weeks where session count >= goal. Current week counts only if already met.
      let streak = 0
      const allDates = new Set<string>(allLogs?.map(l => l.datum) || [])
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
  const sessionDelta = thisWeek.sessions - lastWeek.sessions
  const volumeDelta = thisWeek.volume - lastWeek.volume
  const volumePct = lastWeek.volume > 0 ? Math.round((volumeDelta / lastWeek.volume) * 100) : 0

  const renderDelta = (delta: number, suffix = '') => {
    if (delta === 0) return <span className="text-neutral-600">→ gelijk</span>
    if (delta > 0) return (
      <span className="text-green-400 flex items-center gap-0.5">
        <TrendingUp size={10} /> +{delta}{suffix}
      </span>
    )
    return (
      <span className="text-red-400 flex items-center gap-0.5">
        <TrendingDown size={10} /> {delta}{suffix}
      </span>
    )
  }

  return (
    <div className="bg-neutral-900/50 border border-white/[0.06] rounded-2xl p-4 mb-4 relative overflow-hidden">
      {/* Streak corner */}
      {streak > 0 && (
        <div className="absolute top-0 right-0 px-3 py-1.5 rounded-bl-xl bg-orange-500/10 border-b border-l border-orange-500/30 flex items-center gap-1.5">
          <Flame size={12} className="text-orange-500" />
          <span className="text-[10px] font-black text-orange-500 uppercase tracking-wider">
            {streak} {streak === 1 ? 'week' : 'weken'}
          </span>
        </div>
      )}

      <div className="flex items-center gap-2 mb-4 mt-1">
        <Activity size={12} className="text-primary" />
        <h3 className="text-[9px] font-black text-neutral-500 uppercase tracking-[0.2em]">Deze week</h3>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <p className="text-[9px] text-neutral-600 uppercase font-bold tracking-wider">Sessies</p>
          <p className="text-2xl font-black text-white leading-none mt-1">
            {thisWeek.sessions}<span className="text-xs text-neutral-600 font-normal">/{weeklyGoal}</span>
          </p>
          <p className="text-[9px] mt-1">{renderDelta(sessionDelta)}</p>
        </div>
        <div>
          <p className="text-[9px] text-neutral-600 uppercase font-bold tracking-wider">Volume</p>
          <p className="text-2xl font-black text-white leading-none mt-1">
            {(thisWeek.volume / 1000).toFixed(1)}<span className="text-xs text-neutral-600 font-normal">t</span>
          </p>
          <p className="text-[9px] mt-1">{renderDelta(volumePct, '%')}</p>
        </div>
        <div>
          <p className="text-[9px] text-neutral-600 uppercase font-bold tracking-wider">PR's</p>
          <p className="text-2xl font-black leading-none mt-1 flex items-baseline gap-1">
            <span className={thisWeek.prs > 0 ? 'text-amber-400' : 'text-white'}>{thisWeek.prs}</span>
            {thisWeek.prs > 0 && <Trophy size={12} className="text-amber-400" />}
          </p>
          <p className="text-[9px] text-neutral-600 mt-1">{thisWeek.prs > 0 ? 'nieuwe records' : 'nog geen'}</p>
        </div>
      </div>
    </div>
  )
}
