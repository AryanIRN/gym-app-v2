'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Skeleton } from '@/app/components/ui/Skeleton'
import { toLocalDateString } from '@/lib/date'

interface WeeklyChartProps {
  currentUser: string
  refreshTrigger?: number
}

type Metric = 'sets' | 'volume' | 'duration'

interface DayData {
  date: string
  label: string
  sets: number
  volume: number    // kg
  duration: number  // min
}

function startOfWeek(d: Date): Date {
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  return new Date(d.getFullYear(), d.getMonth(), diff)
}
function addDays(d: Date, n: number): Date { const r = new Date(d); r.setDate(r.getDate() + n); return r }

const DAY_LABELS = ['M', 'D', 'W', 'D', 'V', 'Z', 'Z']

export default function WeeklyChart({ currentUser, refreshTrigger = 0 }: WeeklyChartProps) {
  const [days, setDays] = useState<DayData[] | null>(null)
  const [metric, setMetric] = useState<Metric>('volume')

  useEffect(() => {
    const fetch = async () => {
      setDays(null)
      const monday = startOfWeek(new Date())
      const sunday = addDays(monday, 6)
      const from = toLocalDateString(monday)
      const to = toLocalDateString(sunday)

      const [{ data: logs }, { data: sessions }] = await Promise.all([
        supabase.from('logs').select('datum, sets_data').eq('username', currentUser).gte('datum', from).lte('datum', to),
        supabase.from('workout_sessions').select('datum, duration_sec').eq('username', currentUser).gte('datum', from).lte('datum', to),
      ])

      const buckets: DayData[] = Array.from({ length: 7 }, (_, i) => {
        const d = addDays(monday, i)
        return { date: toLocalDateString(d), label: DAY_LABELS[i], sets: 0, volume: 0, duration: 0 }
      })

      logs?.forEach(log => {
        const idx = buckets.findIndex(b => b.date === log.datum)
        if (idx === -1 || !Array.isArray(log.sets_data)) return
        log.sets_data.forEach((s: any) => {
          if (s.type === 'warmup' || s.type === 'opwarmset') return
          const w = parseFloat(String(s.gewicht)) || 0
          const r = parseFloat(String(s.reps)) || 0
          if (r > 0) buckets[idx].sets += 1
          buckets[idx].volume += w * r
        })
      })

      sessions?.forEach((s: any) => {
        const idx = buckets.findIndex(b => b.date === s.datum)
        if (idx === -1) return
        buckets[idx].duration += Math.round((s.duration_sec || 0) / 60)
      })

      setDays(buckets)
    }
    fetch()
  }, [currentUser, refreshTrigger])

  const todayStr = toLocalDateString(new Date())

  const formatValue = (n: number, m: Metric) => {
    if (m === 'volume') return n >= 1000 ? `${(n / 1000).toFixed(1)}t` : `${Math.round(n)}kg`
    if (m === 'duration') return `${n}m`
    return `${n}`
  }

  const total = days ? days.reduce((acc, d) => acc + d[metric], 0) : 0
  const max = days ? Math.max(...days.map(d => d[metric]), 1) : 1

  return (
    <div className="bg-neutral-900/50 border border-white/[0.06] rounded-2xl p-4">
      {/* Header + tabs */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-[9px] text-neutral-600 uppercase font-bold tracking-[0.2em]">Deze week</p>
          {days ? (
            <p className="text-2xl font-black text-white leading-none mt-1">
              {formatValue(total, metric)}
            </p>
          ) : (
            <Skeleton className="h-7 w-20 mt-1" />
          )}
        </div>
        <div className="flex gap-1 bg-black/30 rounded-lg p-1 border border-white/5">
          {(['sets', 'volume', 'duration'] as Metric[]).map(m => (
            <button
              key={m}
              onClick={() => setMetric(m)}
              className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-all ${
                metric === m ? 'bg-primary/20 text-primary' : 'text-neutral-500 hover:text-neutral-300'
              }`}
            >
              {m === 'sets' ? 'Sets' : m === 'volume' ? 'Volume' : 'Tijd'}
            </button>
          ))}
        </div>
      </div>

      {/* Bars */}
      <div className="flex items-end justify-between gap-1.5 h-24 pt-2">
        {(days || Array.from({ length: 7 }, () => null)).map((d, i) => {
          const value = d ? d[metric] : 0
          const heightPct = d && max > 0 ? (value / max) * 100 : 0
          const isToday = d?.date === todayStr
          const isEmpty = !d || value === 0
          return (
            <div key={i} className="flex-1 flex flex-col items-center justify-end gap-1 h-full">
              <div className="flex-1 w-full flex items-end">
                {!d ? (
                  <Skeleton className="w-full h-8 rounded-md" />
                ) : (
                  <div
                    className={`w-full rounded-md transition-all duration-500 ${
                      isEmpty
                        ? 'bg-white/[0.03] border border-white/[0.04]'
                        : isToday
                          ? 'bg-primary shadow-[0_0_12px_var(--primary)]'
                          : 'bg-primary/40'
                    }`}
                    style={{ height: isEmpty ? '6px' : `${Math.max(heightPct, 8)}%` }}
                  />
                )}
              </div>
              <span className={`text-[9px] font-bold uppercase ${isToday ? 'text-primary' : 'text-neutral-600'}`}>
                {d ? d.label : DAY_LABELS[i]}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
