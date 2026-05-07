'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

interface UnifiedCalendarProps {
  selectedDate: string
  onDateSelect: (date: string) => void
  refreshTrigger: number
  weeklyGoal: number
  currentUser: string
}

export default function UnifiedCalendar({ selectedDate, onDateSelect, refreshTrigger, weeklyGoal, currentUser }: UnifiedCalendarProps) {
  const [activeDays, setActiveDays] = useState<string[]>([])
  const [prDays, setPrDays] = useState<string[]>([])
  const [viewDate, setViewDate] = useState(new Date(selectedDate))
  const todayStr = new Date().toISOString().split('T')[0]

  useEffect(() => {
    const fetch = async () => {
      const curr = new Date(viewDate)
      const day = curr.getDay()
      const diff = curr.getDate() - day + (day === 0 ? -6 : 1)
      const monday = new Date(curr.setDate(diff))
      const first = monday.toISOString().split('T')[0]

      const sunday = new Date(monday)
      sunday.setDate(monday.getDate() + 6)
      const last = sunday.toISOString().split('T')[0]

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
                    return log.sets_data.some((set: any) => set.type === 'pr')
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
        return d.toISOString().split('T')[0]
    })
  }

  const days = getDays()
  const isGoalMet = activeDays.length >= (weeklyGoal || 4)

  return (
    <div className={`${THEME.surface} ${THEME.card} relative overflow-hidden transition-colors duration-300`}>

      {/* HEADER */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-4">
          <button onClick={() => changeWeek(-7)} className={THEME.btnGhost}>←</button>

          <div className="flex flex-col items-center min-w-[140px]">
            <h3 className="text-sm font-semibold text-white capitalize">
              {viewDate.toLocaleString('nl-NL', { month: 'long' })}
            </h3>

            <div className="h-4 mt-1 flex items-center justify-center">
              {selectedDate === todayStr ? (
                <span className="text-[10px] text-neutral-600">Vandaag</span>
              ) : (
                <button
                  onClick={() => { const n = new Date(); setViewDate(n); onDateSelect(todayStr); }}
                  className="text-[10px] text-primary hover:text-accent transition-colors"
                >
                  Terug naar vandaag
                </button>
              )}
            </div>
          </div>

          <button onClick={() => changeWeek(7)} className={THEME.btnGhost}>→</button>
        </div>

        {/* GOAL BADGE */}
        <div className={`text-[10px] font-medium px-3 py-1 rounded-full border ${
            isGoalMet
            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
            : 'bg-primary/10 text-primary border-primary/20'
        }`}>
          {activeDays.length}/{weeklyGoal || 4}
        </div>
      </div>

      {/* DAGEN GRID */}
      <div className="grid grid-cols-7 gap-2">
        {days.map((date, i) => {
          const isActive = activeDays.includes(date)
          const hasPR = prDays.includes(date)
          const isSelected = date === selectedDate
          const isToday = date === todayStr

          let dayClasses = `w-full h-12 rounded-xl border flex flex-col items-center justify-center relative transition-all duration-200 `
          let bgClass = 'bg-white/5 border-transparent'
          let textClass = 'text-neutral-500'

          if (isActive) {
              if (isGoalMet) {
                  bgClass = 'bg-amber-500 border-amber-400'
              } else {
                  bgClass = 'bg-primary border-primary/80'
              }
              textClass = 'text-white'
          }

          // PR days get the gold ring — kept special
          if (hasPR && isActive) {
             bgClass += ' ring-2 ring-yellow-400 ring-offset-1 ring-offset-black'
          }

          const ringClass = isSelected ? 'ring-2 ring-primary/40 scale-105 z-10' : ''
          const labelColor = isSelected ? 'text-primary' : 'text-neutral-600'

          return (
            <button key={date} onClick={() => onDateSelect(date)} className="flex flex-col items-center gap-2 outline-none group">
              <span className={`text-[8px] font-medium uppercase ${labelColor}`}>
                {['MA', 'DI', 'WO', 'DO', 'VR', 'ZA', 'ZO'][i]}
              </span>

              <div className={`${dayClasses} ${bgClass} ${ringClass}`}>
                <span className={`text-xs font-semibold font-mono ${textClass}`}>
                    {new Date(date).getDate()}
                </span>

                {hasPR && isActive && (
                    <span className="absolute -top-1 -right-1 text-[8px]">👑</span>
                )}

                {isToday && !isActive && (
                    <div className={`w-1 h-1 rounded-full mt-1 ${isSelected ? 'bg-primary' : 'bg-neutral-600'}`} />
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
