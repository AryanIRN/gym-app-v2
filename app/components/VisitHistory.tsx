'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

export default function VisitHistory({ onDayClick }: { onDayClick: (date: string) => void }) {
  const [visits, setVisits] = useState<string[]>([])
  // Let op: Ik heb de Fetch logic iets aangepast zodat hij de 'visits' state ook echt vult
  const [viewDate, setViewDate] = useState(new Date())

  useEffect(() => {
    const fetchAllVisits = async () => {
      const { data } = await supabase.from('logs').select('datum')
      if (data) {
        // Zorg dat we strings opslaan
        const uniqueDays = Array.from(new Set(data.map(d => d.datum)))
        setVisits(uniqueDays)
      }
    }
    fetchAllVisits()
  }, [])

  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDay = new Date(year, month, 1).getDay()
  const offset = firstDay === 0 ? 6 : firstDay - 1

  const monthName = viewDate.toLocaleString('nl-NL', { month: 'long', year: 'numeric' })

  // Helpers voor navigatie
  const prevMonth = () => setViewDate(new Date(year, month - 1, 1))
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1))

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
      <div className="text-center space-y-1">
        <h2 className={THEME.heading + " text-2xl"}>Visit <span className="text-blue-500">Archive</span></h2>
        <p className={THEME.textMuted}>Consistentie is koning</p>
      </div>

      <div className={`${THEME.surface} ${THEME.card}`}>
        <div className="flex justify-between items-center mb-6">
          <button onClick={prevMonth} className="p-2 text-zinc-500 hover:text-white">←</button>
          <span className="text-[10px] font-black uppercase tracking-[0.2em] italic text-white">{monthName}</span>
          <button onClick={nextMonth} className="p-2 text-zinc-500 hover:text-white">→</button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {/* HIER WAS DE FOUT: Nu gebruiken we 'i' (index) als key */}
          {['M', 'D', 'W', 'D', 'V', 'Z', 'Z'].map((d, i) => (
            <span key={i} className="text-[8px] font-black text-zinc-700 text-center mb-2">{d}</span>
          ))}
          
          {Array.from({ length: offset }).map((_, i) => <div key={`empty-${i}`} />)}
          
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const d = i + 1
            // Let op timezone issues, maar voor simpele logica werkt dit vaak prima:
            const dateObj = new Date(year, month, d);
            // Corrigeer voor timezone offset om de juiste YYYY-MM-DD string te krijgen
            const dateStr = new Date(dateObj.getTime() - (dateObj.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
            
            const hasVisited = visits.includes(dateStr)
            const isToday = dateStr === new Date().toISOString().split('T')[0]

            return (
              <button
                key={d}
                onClick={() => onDayClick(dateStr)}
                className={`aspect-square rounded-lg flex items-center justify-center text-[10px] font-mono transition-all border ${
                  hasVisited 
                    ? 'bg-blue-600 border-blue-400 text-white shadow-[0_0_10px_rgba(37,99,235,0.2)]' 
                    : 'bg-white/5 border-transparent text-zinc-600 hover:border-zinc-700'
                } ${isToday ? 'ring-1 ring-white/30' : ''}`}
              >
                {d}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className={`${THEME.surface} ${THEME.card} p-4 text-center`}>
          <p className={THEME.textMuted}>Totaal Sessies</p>
          <p className="text-2xl font-black italic text-blue-500">{visits.length}</p>
        </div>
        <div className={`${THEME.surface} ${THEME.card} p-4 text-center`}>
          <p className={THEME.textMuted}>Maand Score</p>
          <p className="text-2xl font-black italic text-zinc-100">
             {/* Filter logic iets veiliger gemaakt */}
            {visits.filter(v => v.startsWith(viewDate.toISOString().slice(0, 7))).length}
          </p>
        </div>
      </div>
    </div>
  )
}