'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

interface UnifiedCalendarProps {
  selectedDate: string
  onDateSelect: (date: string) => void
  refreshTrigger: number
  weeklyGoal: number
  currentUser: string // <--- TOEGEVOEGD
}

export default function UnifiedCalendar({ selectedDate, onDateSelect, refreshTrigger, weeklyGoal, currentUser }: UnifiedCalendarProps) {
  const [activeDays, setActiveDays] = useState<string[]>([]), [prDays, setPrDays] = useState<string[]>([])
  const [viewDate, setViewDate] = useState(new Date(selectedDate))
  const todayStr = new Date().toISOString().split('T')[0]

  useEffect(() => {
    const fetch = async () => {
      const curr = new Date(viewDate), day = curr.getDay(), diff = curr.getDate() - day + (day === 0 ? -6 : 1)
      const monday = new Date(curr.setDate(diff)), first = monday.toISOString().split('T')[0]
      const last = new Date(new Date(monday).setDate(monday.getDate() + 6)).toISOString().split('T')[0]
      
      const { data: logs } = await supabase
        .from('logs')
        .select('datum, oefening_naam, sets_data')
        .eq('username', currentUser) // <--- FILTER OP USER
        .gte('datum', first)
        .lte('datum', last)

      if (logs) {
        setActiveDays(Array.from(new Set(logs.map(d => d.datum))))
        const daysWithPR: string[] = []
        for (const log of logs) {
          const { data: hist } = await supabase
            .from('logs')
            .select('sets_data')
            .eq('username', currentUser) // <--- FILTER OP USER HISTORIE
            .eq('oefening_naam', log.oefening_naam)
            .lt('datum', log.datum)

          let hMax = 0; 
          hist?.forEach(old => old.sets_data?.forEach((s: any) => { 
            if (s.type !== 'warmup' && parseFloat(s.gewicht) > hMax) hMax = parseFloat(s.gewicht) 
          }))
          
          const cMax = Math.max(...log.sets_data.filter((s:any) => s.type !== 'warmup').map((s: any) => parseFloat(s.gewicht) || 0))
          if (hMax > 0 && cMax > hMax && !daysWithPR.includes(log.datum)) daysWithPR.push(log.datum)
        }
        setPrDays(daysWithPR)
      }
    }
    fetch()
  }, [viewDate, refreshTrigger, currentUser]); // <--- REFRESH BIJ USER SWITCH

  return (
    <div className={`${THEME.surface} ${THEME.card} relative overflow-hidden`}>
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-4">
          <button onClick={() => setViewDate(new Date(viewDate.setDate(viewDate.getDate() - 7)))} className={THEME.btnGhost}>←</button>
          <div className="flex flex-col items-center">
            <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-white italic">{viewDate.toLocaleString('nl-NL', { month: 'long' })}</h3>
            {selectedDate !== todayStr && <button onClick={() => { const n = new Date(); setViewDate(n); onDateSelect(todayStr); }} className="text-[7px] font-black text-blue-500 uppercase mt-1">Vandaag</button>}
          </div>
          <button onClick={() => setViewDate(new Date(viewDate.setDate(viewDate.getDate() + 7)))} className={THEME.btnGhost}>→</button>
        </div>
        <div className={`text-[9px] font-black px-3 py-1 rounded-full ${activeDays.length >= (weeklyGoal || 4) ? 'bg-green-500/10 text-green-500' : 'bg-blue-500/10 text-blue-500'}`}>
          {activeDays.length}/{weeklyGoal || 4} GOAL
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 7 }).map((_, i) => {
          const curr = new Date(viewDate), d = curr.getDay(), diff = curr.getDate() - d + (d === 0 ? -6 : 1)
          const date = new Date(new Date(curr.setDate(diff)).setDate(new Date(curr.setDate(diff)).getDate() + i)).toISOString().split('T')[0]
          const active = activeDays.includes(date), pr = prDays.includes(date), sel = date === selectedDate, today = date === todayStr;
          return (
            <button key={i} onClick={() => onDateSelect(date)} className="flex flex-col items-center gap-2 outline-none">
              <span className={`text-[8px] font-bold ${sel ? 'text-blue-500' : 'text-zinc-600'}`}>{['MA', 'DI', 'WO', 'DO', 'VR', 'ZA', 'ZO'][i]}</span>
              <div className={`w-full h-12 rounded-xl border flex flex-col items-center justify-center relative transition-all ${active ? (activeDays.length >= (weeklyGoal || 4) ? 'bg-green-600 border-green-400' : 'bg-blue-600 border-blue-400') : 'bg-white/5 border-transparent'} ${sel ? 'ring-2 ring-blue-500/50 scale-105 z-10' : ''}`}>
                <span className={`text-xs font-black font-mono ${active ? 'text-white' : sel ? 'text-blue-500' : 'text-zinc-500'}`}>{new Date(date).getDate()}</span>
                {pr && <div className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-500 rounded-full border-2 border-black shadow-[0_0_8px_#f59e0b]" />}
                {today && !active && <div className="w-1 h-1 bg-zinc-500 rounded-full mt-1" />}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}