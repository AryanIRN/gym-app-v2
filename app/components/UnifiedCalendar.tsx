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
  const [prDays, setPrDays] = useState<string[]>([]) // Nieuw: houdt bij op welke dagen PRs zijn gezet
  const [viewDate, setViewDate] = useState(new Date(selectedDate))
  const todayStr = new Date().toISOString().split('T')[0]

  useEffect(() => {
    const fetch = async () => {
      // 1. Bereken start en eind van de week die we bekijken
      const curr = new Date(viewDate)
      const day = curr.getDay()
      const diff = curr.getDate() - day + (day === 0 ? -6 : 1) // Maandag correctie
      const monday = new Date(curr.setDate(diff))
      const first = monday.toISOString().split('T')[0]
      
      const sunday = new Date(monday)
      sunday.setDate(monday.getDate() + 6)
      const last = sunday.toISOString().split('T')[0]
      
      // 2. Query met de JUISTE kolomnamen (datum & username)
      const { data: logs, error } = await supabase
        .from('logs')
        .select('datum, sets_data') // We halen sets_data ook op voor PR check
        .eq('username', currentUser)
        .gte('datum', first)
        .lte('datum', last)

      if (error) {
        console.error("Fout bij ophalen kalender logs:", error)
        return
      }

      if (logs) {
        // Welke dagen is er getraind? (Unieke datums)
        const uniqueActiveDays = Array.from(new Set(logs.map(d => d.datum)))
        setActiveDays(uniqueActiveDays)

        // Op welke dagen is er een PR gezet?
        const prDates = logs
            .filter(log => {
                // Check of sets_data bestaat en een array is
                if (Array.isArray(log.sets_data)) {
                    // Check of er een set is met type: 'pr'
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
          
          <div className="flex flex-col items-center min-w-[100px]">
             <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-white italic">
                {viewDate.toLocaleString('nl-NL', { month: 'long' })}
            </h3>
            {selectedDate !== todayStr && (
                <button 
                    onClick={() => { const n = new Date(); setViewDate(n); onDateSelect(todayStr); }} 
                    className="text-[7px] font-black text-primary uppercase mt-1 hover:text-accent transition-colors"
                >
                    Vandaag
                </button>
            )}
          </div>

          <button onClick={() => changeWeek(7)} className={THEME.btnGhost}>→</button>
        </div>

        {/* GOAL BADGE */}
        <div className={`text-[9px] font-black px-3 py-1 rounded-full border ${
            isGoalMet 
            ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' 
            : 'bg-primary/10 text-primary border-primary/20'
        }`}>
          {activeDays.length}/{weeklyGoal || 4} GOAL
        </div>
      </div>

      {/* DAGEN GRID */}
      <div className="grid grid-cols-7 gap-2">
        {days.map((date, i) => {
          const isActive = activeDays.includes(date)
          const hasPR = prDays.includes(date)
          const isSelected = date === selectedDate
          const isToday = date === todayStr
          
          let dayClasses = `w-full h-12 rounded-xl border flex flex-col items-center justify-center relative transition-all duration-300 `
          let bgClass = 'bg-white/5 border-transparent' 
          let textClass = 'text-zinc-500'

          if (isActive) {
              if (isGoalMet) {
                  bgClass = 'bg-amber-500 border-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.4)]'
              } else {
                  bgClass = 'bg-primary border-accent shadow-[0_0_10px_rgba(var(--primary),0.4)]'
              }
              textClass = 'text-white'
          }

          // Als er een PR is gezet op deze dag, geef een extra gouden randje (zelfs als goal nog niet gehaald is)
          if (hasPR && isActive) {
             bgClass += ' ring-2 ring-yellow-400 ring-offset-1 ring-offset-black'
          }

          const ringClass = isSelected ? 'ring-2 ring-primary/50 scale-105 z-10' : ''
          const labelColor = isSelected ? 'text-primary' : 'text-zinc-600'

          return (
            <button key={date} onClick={() => onDateSelect(date)} className="flex flex-col items-center gap-2 outline-none group">
              <span className={`text-[8px] font-bold uppercase ${labelColor}`}>
                {['MA', 'DI', 'WO', 'DO', 'VR', 'ZA', 'ZO'][i]}
              </span>
              
              <div className={`${dayClasses} ${bgClass} ${ringClass}`}>
                <span className={`text-xs font-black font-mono ${textClass}`}>
                    {new Date(date).getDate()}
                </span>
                
                {/* PR Indicator (Klein sterretje of puntje) */}
                {hasPR && isActive && (
                    <span className="absolute -top-1 -right-1 text-[8px]">👑</span>
                )}
                
                {isToday && !isActive && <div className="w-1 h-1 bg-zinc-500 rounded-full mt-1" />}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}