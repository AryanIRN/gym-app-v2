'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Skeleton } from '@/app/components/ui/Skeleton'
import { toLocalDateString } from '@/lib/date'
import { volume } from '@/lib/format'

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
        log.sets_data.forEach((s: { type?: string; gewicht?: unknown; reps?: unknown }) => {
          if (s.type === 'warmup' || s.type === 'opwarmset') return
          const w = parseFloat(String(s.gewicht)) || 0
          const r = parseFloat(String(s.reps)) || 0
          if (r > 0) buckets[idx].sets += 1
          buckets[idx].volume += w * r
        })
      })

      sessions?.forEach((s: { datum: string; duration_sec?: number }) => {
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
    if (m === 'volume') { const v = volume(n); return `${v.value} ${v.unit}` }
    if (m === 'duration') return `${n}m`
    return `${n}`
  }

  const total = days ? days.reduce((acc, d) => acc + d[metric], 0) : 0
  const max = days ? Math.max(...days.map(d => d[metric]), 1) : 1

  const SEG: [Metric, string][] = [['sets', 'Sets'], ['volume', 'Volume'], ['duration', 'Tijd']]

  return (
    <div className="card">
      {/* Header: eyebrow + total · segmented control */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
        <div>
          <p className="eyebrow" style={{ marginBottom: 6 }}>Deze week</p>
          {days ? (
            <p className="num" style={{ fontSize: 34, lineHeight: 1 }}>{formatValue(total, metric)}</p>
          ) : (
            <Skeleton className="h-9 w-24" />
          )}
        </div>
        <div className="seg" style={{ padding: 3 }}>
          {SEG.map(([m, l]) => (
            <button
              key={m}
              className={metric === m ? 'on' : ''}
              onClick={() => setMetric(m)}
              style={{ fontSize: 11.5, padding: '7px 9px' }}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* 7-bar chart */}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 7, height: 90 }}>
        {(days || Array.from({ length: 7 }, () => null)).map((d, i) => {
          const v = d ? d[metric] : 0
          const empty = !d || v === 0
          const isToday = d?.date === todayStr
          return (
            <div
              key={i}
              style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, height: '100%', justifyContent: 'flex-end' }}
            >
              <div style={{ flex: 1, width: '100%', display: 'flex', alignItems: 'flex-end' }}>
                {!d ? (
                  <Skeleton className="w-full h-10 rounded-md" />
                ) : (
                  <div
                    style={{
                      width: '100%',
                      borderRadius: 6,
                      transition: 'height .5s var(--ease)',
                      height: empty ? 6 : `${Math.max((v / max) * 100, 8)}%`,
                      background: empty ? 'var(--surface-2)' : (isToday ? 'var(--accent)' : 'var(--accent-soft)'),
                      boxShadow: isToday && !empty ? '0 0 12px var(--accent-glow)' : 'none',
                      border: isToday && !empty ? 'none' : (empty ? '1px solid var(--line)' : '1px solid var(--accent-line)'),
                    }}
                  />
                )}
              </div>
              <span
                className="stat-label"
                style={{ fontSize: 9, color: isToday ? 'var(--accent-text)' : 'var(--text-3)' }}
              >
                {d ? d.label : DAY_LABELS[i]}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
