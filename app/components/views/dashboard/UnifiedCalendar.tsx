'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { todayLocal, toLocalDateString } from '@/lib/date'
import { Icon, Eyebrow } from '@/app/components/ui/titan'

interface UnifiedCalendarProps {
  selectedDate: string
  onDateSelect: (date: string) => void
  refreshTrigger: number
  weeklyGoal: number
  currentUser: string
}

const DAY_LETTERS = ['M', 'D', 'W', 'D', 'V', 'Z', 'Z']

export default function UnifiedCalendar({ selectedDate, onDateSelect, refreshTrigger, weeklyGoal, currentUser }: UnifiedCalendarProps) {
  const [activeDays, setActiveDays] = useState<string[]>([])
  const [prDays, setPrDays] = useState<string[]>([])
  const [viewDate, setViewDate] = useState(new Date(selectedDate))
  const todayStr = todayLocal()

  useEffect(() => {
    const fetch = async () => {
      const curr = new Date(viewDate)
      const day = curr.getDay()
      const diff = curr.getDate() - day + (day === 0 ? -6 : 1)
      const monday = new Date(curr.setDate(diff))
      const first = toLocalDateString(monday)

      const sunday = new Date(monday)
      sunday.setDate(monday.getDate() + 6)
      const last = toLocalDateString(sunday)

      const { data: logs, error } = await supabase
        .from('logs')
        .select('datum, sets_data')
        .eq('username', currentUser)
        .gte('datum', first)
        .lte('datum', last)

      if (error) {
        console.error("Fout bij ophalen kalender logs:", error)
        return
      }

      if (logs) {
        const uniqueActiveDays = Array.from(new Set(logs.map(d => d.datum)))
        setActiveDays(uniqueActiveDays)

        const prDates = logs
            .filter(log => {
                if (Array.isArray(log.sets_data)) {
                    return log.sets_data.some((set: { type?: string; status?: string }) => set.type === 'pr' && set.status !== 'failed')
                }
                return false
            })
            .map(log => log.datum)

        setPrDays(Array.from(new Set(prDates)))
      }
    }
    fetch()
  }, [viewDate, refreshTrigger, currentUser, selectedDate])

  const changeWeek = (days: number) => {
    const newDate = new Date(viewDate)
    newDate.setDate(newDate.getDate() + days)
    setViewDate(newDate)
  }

  const getDays = () => {
    const curr = new Date(viewDate)
    const day = curr.getDay()
    const diff = curr.getDate() - day + (day === 0 ? -6 : 1)
    const monday = new Date(curr.setDate(diff))

    return Array.from({ length: 7 }).map((_, i) => {
        const d = new Date(monday)
        d.setDate(monday.getDate() + i)
        return toLocalDateString(d)
    })
  }

  const days = getDays()
  const goal = weeklyGoal || 4
  const isGoalMet = activeDays.length >= goal

  return (
    <div className="card anim-up d1" style={{ padding: '12px 12px 14px' }}>

      {/* HEADER */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 2px', marginBottom: 11 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => changeWeek(-7)}
            aria-label="Vorige week"
            className="icon-btn"
            style={{ width: 26, height: 26, borderRadius: 8 }}
          >
            <Icon name="chevL" size={15} />
          </button>
          <Eyebrow icon="calendar">
            {viewDate.toLocaleString('nl-NL', { month: 'long' })}
          </Eyebrow>
          <button
            onClick={() => changeWeek(7)}
            aria-label="Volgende week"
            className="icon-btn"
            style={{ width: 26, height: 26, borderRadius: 8 }}
          >
            <Icon name="chevR" size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          {/* GOAL BADGE — compact */}
          <span
            className="chip"
            style={{
              cursor: 'default',
              fontSize: 11.5,
              padding: '5px 11px',
              background: isGoalMet ? 'var(--gold-soft)' : 'var(--surface-2)',
              color: isGoalMet ? 'var(--gold-text)' : 'var(--text-2)',
              border: '1px solid ' + (isGoalMet ? 'rgba(245,180,60,0.25)' : 'transparent'),
            }}
          >
            <span className="num" style={{ fontSize: 12 }}>{activeDays.length}/{goal}</span> doel
          </span>

          {/* VANDAAG — only when selected day is not today */}
          {selectedDate !== todayStr && (
            <button
              className="chip anim-in"
              onClick={() => { setViewDate(new Date()); onDateSelect(todayStr) }}
              style={{
                background: 'var(--accent-soft)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-line)',
                fontSize: 11.5,
                padding: '5px 11px',
              }}
            >
              <Icon name="calendar" size={12} color="var(--accent-text)" /> Vandaag
            </button>
          )}
        </div>
      </div>

      {/* DAGEN GRID */}
      <div style={{ display: 'flex', gap: 4 }}>
        {days.map((date, i) => {
          const isActive = activeDays.includes(date)
          const hasPR = prDays.includes(date)
          const isSelected = date === selectedDate
          const isToday = date === todayStr

          const numColor = isSelected
            ? 'var(--on-accent)'
            : isToday
              ? 'var(--text)'
              : 'var(--text-2)'

          const dotColor = isActive
            ? (isSelected ? 'var(--on-accent)' : (hasPR ? 'var(--gold)' : 'var(--accent)'))
            : 'transparent'

          return (
            <button
              key={date}
              onClick={() => onDateSelect(date)}
              style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7,
                padding: '8px 0', borderRadius: 12, border: 'none', cursor: 'pointer',
                background: isSelected ? 'var(--accent)' : 'transparent', transition: 'background .18s',
              }}
            >
              <span className="stat-label" style={{ fontSize: 9, color: isSelected ? 'var(--on-accent)' : 'var(--text-3)' }}>
                {DAY_LETTERS[i]}
              </span>
              <span className="num" style={{ fontSize: 17, color: numColor }}>
                {new Date(date).getDate()}
              </span>
              <span style={{ width: 5, height: 5, borderRadius: 99, background: dotColor }} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
