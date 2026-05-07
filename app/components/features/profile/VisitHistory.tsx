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

  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDay = new Date(year, month, 1).getDay()
  const offset = firstDay === 0 ? 6 : firstDay - 1

  const monthName = viewDate.toLocaleString('nl-NL', { month: 'long', year: 'numeric' })
  const prevMonth = () => setViewDate(new Date(year, month - 1, 1))
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1))

  const currentMonthStr = `${year}-${String(month + 1).padStart(2, '0')}`

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-white">Geschiedenis</h2>
        <p className="text-sm text-neutral-500 mt-0.5">{visits.length} sessies</p>
      </div>

      <div className={`${THEME.surface} ${THEME.card}`}>
        <div className="flex justify-between items-center mb-5">
          <button onClick={prevMonth} className="p-1.5 text-neutral-500 hover:text-white transition-colors">←</button>
          <span className="text-sm font-semibold text-neutral-300 capitalize">{monthName}</span>
          <button onClick={nextMonth} className="p-1.5 text-neutral-500 hover:text-white transition-colors">→</button>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'].map((d, i) => (
            <span key={i} className="text-[10px] text-neutral-600 text-center mb-1">{d}</span>
          ))}

          {Array.from({ length: offset }).map((_, i) => <div key={`empty-${i}`} />)}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const d = i + 1
            const dateObj = new Date(year, month, d)
            const dateStr = new Date(dateObj.getTime() - (dateObj.getTimezoneOffset() * 60000)).toISOString().split('T')[0]

            const hasVisited = visits.includes(dateStr)
            const isPR = prDays.includes(dateStr)
            const isToday = dateStr === new Date().toISOString().split('T')[0]

            let btnClass = 'text-neutral-700 hover:text-neutral-500'
            if (hasVisited) {
              btnClass = isPR
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                : 'bg-primary/10 border-primary/30 text-primary'
            }

            return (
              <button
                key={d}
                onClick={() => onDayClick(dateStr)}
                className={`aspect-square rounded-lg flex flex-col items-center justify-center transition-all border border-transparent ${btnClass} ${isToday ? 'ring-1 ring-white/30' : ''}`}
              >
                <span className="text-[11px] font-mono">{d}</span>
                {isPR && <span className="text-[8px] leading-none">🏆</span>}
              </button>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className={`${THEME.surface} ${THEME.card} text-center`}>
          <p className="text-xs text-neutral-600 mb-1">Totaal</p>
          <p className="text-2xl font-bold text-neutral-100">{visits.length}</p>
        </div>
        <div className={`${THEME.surface} ${THEME.card} text-center`}>
          <p className="text-xs text-neutral-600 mb-1">Deze maand</p>
          <p className="text-2xl font-bold text-primary">
            {visits.filter(v => v.startsWith(currentMonthStr)).length}
          </p>
        </div>
      </div>
    </div>
  )
}
