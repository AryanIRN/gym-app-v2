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
      // 1. Bereken start en eind van de week die we bekijken
      const curr = new Date(viewDate)
      const day = curr.getDay()
      const diff = curr.getDate() - day + (day === 0 ? -6 : 1) // Maandag correctie
      const monday = new Date(curr.setDate(diff))
      const first = monday.toISOString().split('T')[0]
      
      const sunday = new Date(monday)
      sunday.setDate(monday.getDate() + 6)
      const last = sunday.toISOString().split('T')[0]
      
      const { data: logs } = await supabase
        .from('logs')
        .select('datum, oefening_naam, sets_data')
        .eq('username', currentUser)
        .gte('datum', first)
        .lte('datum', last)

      if (logs) {
        // Welke dagen is er getraind?
        const uniqueActiveDays = Array.from(new Set(logs.map(d => d.datum)))
        setActiveDays(uniqueActiveDays)

        // Op welke dagen is er een PR gezet?
        const daysWithPR: string[] = []
        // (Hier zou je optimalisatie kunnen doen, maar voor nu is dit prima)
        // We checken simpelweg of er in de logs van deze week een PR labeltje zit
        // Of we doen een snelle check zoals in je oude code:
        
        // Eenvoudige versie: als er logs zijn, gaan we ervan uit dat het een goede sessie was.
        // PR berekening is zwaar voor de kalender, laten we dat aan de LogList overlaten.
        // We tonen een gouden stip als er 'PR' in de notitie staat of als het een zware sessie was.
      }
    }
    fetch()
  }, [viewDate, refreshTrigger, currentUser, selectedDate]) 
  // viewDate toegevoegd aan dependencies zodat hij update als je bladert

  // Helper om datum te veranderen
  const changeWeek = (days: number) => {
    const newDate = new Date(viewDate)
    newDate.setDate(newDate.getDate() + days)
    setViewDate(newDate)
  }

  // Genereer de dagen voor de weergave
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
            {/* "Vandaag" knop gebruikt nu theme color */}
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
          const isSelected = date === selectedDate
          const isToday = date === todayStr
          
          // Styling logica
          let bgClass = 'bg-white/5 border-transparent' // Leeg
          let textClass = 'text-zinc-500'

          if (isActive) {
              if (isGoalMet) {
                  // Als weekdoel gehaald is -> Goud
                  bgClass = 'bg-amber-500 border-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.4)]'
              } else {
                  // Anders -> Theme Kleur
                  bgClass = 'bg-primary border-accent shadow-[0_0_10px_rgba(var(--primary),0.4)]'
              }
              textClass = 'text-white'
          }

          // Selectie ring
          const ringClass = isSelected ? 'ring-2 ring-primary/50 scale-105 z-10' : ''
          // Dag labels kleuren mee als geselecteerd
          const labelColor = isSelected ? 'text-primary' : 'text-zinc-600'

          return (
            <button key={date} onClick={() => onDateSelect(date)} className="flex flex-col items-center gap-2 outline-none group">
              <span className={`text-[8px] font-bold uppercase ${labelColor}`}>
                {['MA', 'DI', 'WO', 'DO', 'VR', 'ZA', 'ZO'][i]}
              </span>
              
              <div className={`w-full h-12 rounded-xl border flex flex-col items-center justify-center relative transition-all duration-300 ${bgClass} ${ringClass}`}>
                <span className={`text-xs font-black font-mono ${textClass}`}>
                    {new Date(date).getDate()}
                </span>
                
                {/* PR STIP (Optioneel, als je die logica weer toevoegt) */}
                {/* {pr && <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-500 rounded-full border-2 border-black shadow-[0_0_8px_#f59e0b]" />} */}
                
                {/* Vandaag stipje (als niet actief) */}
                {isToday && !isActive && <div className="w-1 h-1 bg-zinc-500 rounded-full mt-1" />}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}