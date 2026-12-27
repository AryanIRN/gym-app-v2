'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Icon, Ring } from '@/app/components/ui/titan'
import { logVolume, workSets } from '@/lib/stats'
import { todayLocal } from '@/lib/date'
import { minutesByDay } from '@/lib/trainingTime'
import { weekStart } from '@/lib/leaderboard'
import type { SetData } from '@/app/types'
import SessionTimer, { useSessionTimer } from '@/app/components/features/workout/SessionTimer'
import { volume, nl } from '@/lib/format'
import CountUp from '@/app/components/ui/CountUp'

interface Props {
  currentUser: string
  selectedDate: string
  weeklyGoal: number
  refreshTrigger: number
  onSessionEnd: () => void
  onOpenWeek: () => void
}

const MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']

/**
 * Bovenaan het dashboard: weekdoel als ring, de cijfers van de gekozen dag
 * (volume, sets, tijd). De tijd komt vanzelf uit je logs; wil je preciezer meten,
 * dan start je met een tik op Tijd de timer.
 */
export default function TodayCard({ currentUser, selectedDate, weeklyGoal, refreshTrigger, onSessionEnd, onOpenWeek }: Props) {
  const [week, setWeek] = useState<number | null>(null)
  const [day, setDay] = useState<{ volume: number; sets: number; minutes: number } | null>(null)
  const { timer, setTimer, start } = useSessionTimer()
  const isToday = selectedDate === todayLocal()
  const goal = weeklyGoal || 4

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const [{ data: weekLogs }, { data: dayLogs }, { data: sessions }] = await Promise.all([
        supabase.from('logs').select('datum').eq('username', currentUser).gte('datum', weekStart()),
        supabase.from('logs').select('datum, created_at, sets_data').eq('username', currentUser).eq('datum', selectedDate),
        supabase.from('workout_sessions').select('datum, duration_sec').eq('username', currentUser).eq('datum', selectedDate),
      ])
      if (cancelled) return
      setWeek(new Set((weekLogs ?? []).map(l => l.datum)).size)
      const logs = (dayLogs ?? []) as { datum: string; created_at: string | null; sets_data: SetData[] | null }[]
      setDay({
        volume: logs.reduce((v, l) => v + logVolume({ sets_data: l.sets_data ?? [] }), 0),
        sets: logs.reduce((n, l) => n + workSets(l.sets_data ?? []).length, 0),
        minutes: minutesByDay(sessions ?? [], logs).get(selectedDate) ?? 0,
      })
    })()
    return () => { cancelled = true }
  }, [currentUser, selectedDate, refreshTrigger])

  const done = week ?? 0
  const met = done >= goal
  const [, m, d] = selectedDate.split('-').map(Number)
  const vol = day?.volume ?? 0

  return (
    <section className="card today-card anim-up" aria-label="Vandaag">
      <button type="button" className="row today-week" onClick={onOpenWeek} aria-label="Open je weekoverzicht">
        <Ring pct={(done / goal) * 100} size={54} stroke={5} color={met ? 'var(--gold)' : 'var(--accent)'}>
          <div style={{ textAlign: 'center', lineHeight: 1 }}>
            <span className="num" style={{ fontSize: 19, color: 'var(--text)' }}>{done}</span>
            <span className="num" style={{ fontSize: 12, color: 'var(--text-3)' }}>/{goal}</span>
          </div>
        </Ring>
        <div className="row-main">
          <p className="eyebrow">{met ? 'Weekdoel gehaald' : 'Deze week'}</p>
          <p className="h2" style={{ marginTop: 4 }}>
            {met ? 'Lekker bezig' : goal - done === 1 ? 'Nog 1 sessie te gaan' : `Nog ${goal - done} sessies te gaan`}
          </p>
        </div>
        <Icon name="chevR" size={17} color="var(--text-3)" />
      </button>

      <div className="today-stats">
        <div>
          <span className="stat-label">{isToday ? 'Vandaag' : `${d} ${MONTHS[m - 1].slice(0, 3)}`}</span>
          <span className="num"><CountUp value={vol >= 1000 ? Math.round(vol / 100) / 10 : Math.round(vol)} format={n => nl(n, vol >= 1000 ? 1 : 0)} /><small>{volume(vol).unit}</small></span>
        </div>
        <div>
          <span className="stat-label">Sets</span>
          <span className="num"><CountUp value={day?.sets ?? 0} /></span>
        </div>
        {isToday && !timer ? (
          <button type="button" onClick={start} aria-label={`Tijd: ${day?.minutes ?? 0} minuten. Start de timer`}>
            <span className="stat-label">Tijd <Icon name="play" size={10} fill="currentColor" color="var(--accent-text)" /></span>
            <span className="num"><CountUp value={day?.minutes ?? 0} /><small>min</small></span>
          </button>
        ) : (
          <div>
            <span className="stat-label">Tijd</span>
            <span className="num"><CountUp value={day?.minutes ?? 0} /><small>min</small></span>
          </div>
        )}
      </div>

      {isToday && timer && (
        <div style={{ marginTop: 'var(--s-3)' }}>
          <SessionTimer timer={timer} setTimer={setTimer} currentUser={currentUser} onSessionEnd={onSessionEnd} />
        </div>
      )}
    </section>
  )
}
