'use client'
import { useEffect, useState } from 'react'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'

interface Props {
  currentUser: string
  exerciseName: string
  selectedDate: string
}

interface SessionTop {
  datum: string
  gewicht: number
  reps: number
}

function topWorkSet(sets: any[]): { gewicht: number; reps: number } {
  let best = { gewicht: 0, reps: 0 }
  for (const s of sets || []) {
    if (s.type === 'warmup' || s.type === 'opwarmset') continue
    const g = parseFloat(String(s.gewicht)) || 0
    if (g > best.gewicht) best = { gewicht: g, reps: parseFloat(String(s.reps)) || 0 }
  }
  return best
}

function formatDate(d: string) {
  const parts = d.split('-')
  if (parts.length !== 3) return d
  return `${parts[2]}/${parts[1]}`
}

export default function ExerciseHistory({ currentUser, exerciseName, selectedDate }: Props) {
  const { fetchRecentSessions } = useWorkoutData(currentUser)
  const [sessions, setSessions] = useState<SessionTop[]>([])

  useEffect(() => {
    if (!exerciseName || exerciseName.length < 3) {
      setSessions([])
      return
    }
    fetchRecentSessions(exerciseName, selectedDate, 5).then((rows: any[]) => {
      const mapped = rows
        .map(r => ({ datum: r.datum, ...topWorkSet(r.sets_data) }))
        .filter(r => r.gewicht > 0)
      setSessions(mapped)
    })
  }, [exerciseName, selectedDate, fetchRecentSessions])

  if (sessions.length < 2) return null

  // Order chronologically (oldest left → newest right) so the eye reads trend left-to-right
  const chrono = [...sessions].reverse()
  const newest = chrono[chrono.length - 1]
  const second = chrono[chrono.length - 2]
  const trend = newest.gewicht > second.gewicht ? 'up' : newest.gewicht < second.gewicht ? 'down' : 'flat'

  return (
    <div className="bg-white/[0.02] border border-white/5 rounded-2xl p-3 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[9px] font-black text-neutral-500 uppercase tracking-widest">Recente sessies</p>
        <div className={`flex items-center gap-1 text-[9px] font-black uppercase tracking-widest ${trend === 'up' ? 'text-emerald-400' : trend === 'down' ? 'text-red-400' : 'text-neutral-500'}`}>
          {trend === 'up' && <TrendingUp size={11} />}
          {trend === 'down' && <TrendingDown size={11} />}
          {trend === 'flat' && <Minus size={11} />}
          {trend === 'up' ? 'omhoog' : trend === 'down' ? 'omlaag' : 'plateau'}
        </div>
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {chrono.map((s, i) => {
          const isLatest = i === chrono.length - 1
          return (
            <div
              key={i}
              className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-center min-w-[60px] ${isLatest ? 'border-primary/30 bg-primary/5' : 'border-white/5 bg-black/20'}`}
            >
              <p className={`text-[7px] font-bold uppercase tracking-widest ${isLatest ? 'text-primary/70' : 'text-neutral-600'}`}>{formatDate(s.datum)}</p>
              <p className={`text-[10px] font-black font-mono mt-0.5 ${isLatest ? 'text-primary' : 'text-neutral-300'}`}>
                {s.gewicht}<span className="text-[7px] opacity-50 ml-0.5">kg</span>×{s.reps}
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
