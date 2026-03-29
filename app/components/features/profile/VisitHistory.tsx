'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

interface VisitHistoryProps {
  onDayClick: (date: string) => void
  currentUser: string 
}

export default function VisitHistory({ onDayClick, currentUser }: VisitHistoryProps) {
  const [visits, setVisits] = useState<string[]>([])
  const [prDays, setPrDays] = useState<string[]>([])
  const [viewDate, setViewDate] = useState(new Date())

  useEffect(() => {
    const fetchHistory = async () => {
      const { data } = await supabase
        .from('logs')
        .select('datum, oefening_naam, sets_data')
        .eq('username', currentUser)
        .order('datum', { ascending: true })

      if (data) {
        const uniqueVisits = new Set<string>()
        const prDates = new Set<string>()
        const exerciseRecords: { [key: string]: number } = {} 

        data.forEach(log => {
          uniqueVisits.add(log.datum)
          let sessionMax = 0
          if (Array.isArray(log.sets_data)) {
            log.sets_data.forEach((s: any) => {
              const g = parseFloat(s.gewicht) || 0
              if (g > sessionMax) sessionMax = g
            })
          }
          const currentRecord = exerciseRecords[log.oefening_naam] || 0
          if (sessionMax > currentRecord) {
            exerciseRecords[log.oefening_naam] = sessionMax
            if (currentRecord > 0) prDates.add(log.datum)
          }
        })
        setVisits(Array.from(uniqueVisits))
        setPrDays(Array.from(prDates))
      }
    }
    fetchHistory()
  }, [currentUser])

  // Kalender logica
  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDay = new Date(year, month, 1).getDay()
  const offset = firstDay === 0 ? 6 : firstDay - 1
  
  const monthName = viewDate.toLocaleString('nl-NL', { month: 'long', year: 'numeric' })
  const prevMonth = () => setViewDate(new Date(year, month - 1, 1))
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1))

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
      
      {/* HEADER (THEME AWARE) */}
      <div className="text-center space-y-1">
        <h2 className={THEME.heading + " text-2xl tracking-widest uppercase"}>
            Bezoeken <span className="text-primary italic">Archief</span>
        </h2>
        <p className="text-[9px] font-black text-neutral-500 uppercase tracking-[0.3em]">
          Consistentie is koning • <span className="text-white">{currentUser}</span>
        </p>
      </div>

      <div className={`${THEME.surface} ${THEME.card}`}>
        <div className="flex justify-between items-center mb-6">
          <button onClick={prevMonth} className="p-2 text-neutral-500 hover:text-white transition-colors">←</button>
          <span className="text-[10px] font-black uppercase tracking-[0.2em] italic text-neutral-400">{monthName}</span>
          <button onClick={nextMonth} className="p-2 text-neutral-500 hover:text-white transition-colors">→</button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {['M', 'D', 'W', 'D', 'V', 'Z', 'Z'].map((d, i) => (
            <span key={i} className="text-[8px] font-black text-neutral-700 text-center mb-2">{d}</span>
          ))}
          
          {Array.from({ length: offset }).map((_, i) => <div key={`empty-${i}`} />)}
          
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const d = i + 1
            const dateObj = new Date(year, month, d)
            // Fix timezone offset issue
            const dateStr = new Date(dateObj.getTime() - (dateObj.getTimezoneOffset() * 60000)).toISOString().split('T')[0]
            
            const hasVisited = visits.includes(dateStr)
            const isPR = prDays.includes(dateStr)
            const isToday = dateStr === new Date().toISOString().split('T')[0]

            let btnClass = 'bg-white/5 border-transparent text-neutral-600 hover:border-white/10'
            
            if (hasVisited) {
                if (isPR) {
                    // PR DAGEN BLIJVEN GOUD (Speciaal)
                    btnClass = 'bg-amber-500/10 border-amber-500/30 text-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.1)]'
                } else {
                    // NORMALE DAGEN ZIJN THEME KLEUR (Primary)
                    btnClass = 'bg-primary border-primary text-white shadow-[0_0_15px_rgba(var(--primary),0.4)]'
                }
            }

            return (
              <button
                key={d}
                onClick={() => onDayClick(dateStr)}
                className={`aspect-square rounded-lg flex flex-col items-center justify-center transition-all border ${btnClass} ${isToday ? 'ring-1 ring-white/50' : ''}`}
              >
                <span className="text-[10px] font-mono font-bold">{d}</span>
                {isPR && <span className="text-[8px] leading-none mt-[-2px]">🏆</span>}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className={`${THEME.surface} ${THEME.card} p-4 text-center`}>
          <p className="text-[8px] font-black text-neutral-600 uppercase tracking-widest mb-1">Totale Discipline</p>
          <p className="text-2xl font-black italic text-neutral-100">{visits.length}</p>
        </div>
        
        <div className={`${THEME.surface} ${THEME.card} p-4 text-center`}>
          <p className="text-[8px] font-black text-neutral-600 uppercase tracking-widest mb-1">Huidige Maand</p>
          {/* STATS ZIJN NU THEME KLEUR */}
          <p className="text-2xl font-black italic text-primary">
            {visits.filter(v => v.startsWith(viewDate.toISOString().slice(0, 7))).length}
          </p>
        </div>
      </div>
    </div>
  )
}