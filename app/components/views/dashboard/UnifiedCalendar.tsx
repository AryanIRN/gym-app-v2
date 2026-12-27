'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { todayLocal, toLocalDateString } from '@/lib/date'
import { nameKey } from '@/lib/logs'
import { bestOf, mergeBest, newRecord, NO_BEST, type Best } from '@/lib/records'
import type { SetData } from '@/app/types'

type WeekLog = { datum: string; oefening_naam: string; sets_data: SetData[] | null }

/** Dagen met een echt record: beter dan alles wat je daarvoor op die oefening deed. */
function recordDays(before: WeekLog[], week: WeekLog[]): string[] {
  const best = new Map<string, Best>()
  const add = (l: WeekLog) => {
    const key = nameKey(l.oefening_naam)
    const prev = best.get(key) ?? NO_BEST
    const now = bestOf(l.sets_data)
    best.set(key, mergeBest(prev, now))
    return newRecord(prev, now)
  }
  before.forEach(add)
  return [...new Set(week.filter(l => add(l)).map(l => l.datum))]
}
import { Icon, Eyebrow } from '@/app/components/ui/titan'

interface UnifiedCalendarProps {
  selectedDate: string
  onDateSelect: (date: string) => void
  refreshTrigger: number
  weeklyGoal?: number // doel staat nu in de Vandaag-kaart
  currentUser: string
}

const DAY_LETTERS = ['M', 'D', 'W', 'D', 'V', 'Z', 'Z']

export default function UnifiedCalendar({ selectedDate, onDateSelect, refreshTrigger, currentUser }: UnifiedCalendarProps) {
  const [activeDays, setActiveDays] = useState<string[]>([])
  const [prDays, setPrDays] = useState<string[]>([])
  const [viewDate, setViewDate] = useState(() => new Date(selectedDate + 'T12:00:00'))
  // andere dag gekozen van buitenaf (kalender, middernacht): spring naar die week
  const [seenDate, setSeenDate] = useState(selectedDate)
  if (seenDate !== selectedDate) { setSeenDate(selectedDate); setViewDate(new Date(selectedDate + 'T12:00:00')) }
  const todayStr = todayLocal()

  useEffect(() => {
    let live = true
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
        .select('datum, oefening_naam, sets_data')
        .eq('username', currentUser)
        .gte('datum', first)
        .lte('datum', last)
        .order('datum', { ascending: true })
        .order('created_at', { ascending: true })

      if (error) {
        console.error("Fout bij ophalen kalender logs:", error)
        return
      }

      if (logs && live) {
        const uniqueActiveDays = Array.from(new Set(logs.map(d => d.datum)))
        setActiveDays(uniqueActiveDays)

        if (!logs.length) { setPrDays([]); return }
        const { data: before } = await supabase
          .from('logs')
          .select('datum, oefening_naam, sets_data')
          .eq('username', currentUser)
          .in('oefening_naam', [...new Set(logs.map(l => l.oefening_naam))])
          .lt('datum', first)
          .order('datum', { ascending: false })
          .limit(1000)
        if (live && before) setPrDays(recordDays(before as WeekLog[], logs as WeekLog[]))
      }
    }
    fetch()
    return () => { live = false }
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
                background: isSelected ? 'var(--accent-fill)' : 'transparent', transition: 'background .18s',
              }}
            >
              <span className="stat-label" style={{ fontSize: 9, color: isSelected ? 'var(--on-accent)' : 'var(--text-3)' }}>
                {DAY_LETTERS[i]}
              </span>
              <span className="num" style={{ fontSize: 17, color: numColor }}>
                {Number(date.slice(8))}
              </span>
              <span style={{ width: 5, height: 5, borderRadius: 99, background: dotColor }} />
            </button>
          )
        })}
      </div>
    </div>
  )
}
