'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { deleteLog } from '@/app/actions'
import ProgressGraph from './ProgressGraph'

interface LogListProps {
  selectedDate: string
  refreshTrigger: number
  onEdit: (log: any) => void
  autoEditLogs?: any[]
  onAutoEditStarted?: () => void
}

export default function LogList({ selectedDate, refreshTrigger, onEdit, autoEditLogs, onAutoEditStarted }: LogListProps) {
  const [logs, setLogs] = useState<any[]>([])
  const [allTimeMaxes, setAllTimeMaxes] = useState<{[key: string]: number}>({})
  
  // NIEUW: We houden bij wat de max is van VANDAAG per oefening
  const [dailyMaxes, setDailyMaxes] = useState<{[key: string]: number}>({})

  const parseNote = (note: string) => {
    if (!note) return { badge: null, text: '' }
    
    let badge = null
    let text = note

    if (note.includes('[EASY]')) {
      badge = <span className="bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider">Easy 🟢</span>
      text = note.replace('[EASY]', '').trim()
    } else if (note.includes('[SOLID]')) {
      badge = <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider">Solid 🟡</span>
      text = note.replace('[SOLID]', '').trim()
    } else if (note.includes('[FAIL]')) {
      badge = <span className="bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider">Failure 🔴</span>
      text = note.replace('[FAIL]', '').trim()
    }

    return { badge, text }
  }

  const getStats = (sets: any[]) => {
    let vol = 0, max = 0;
    sets?.forEach(s => {
      const g = parseFloat(s.gewicht) || 0;
      vol += g * (parseFloat(s.reps) || 0);
      if (g > max) max = g;
    });
    return { vol, max };
  }

  const fetchLogs = async () => {
    const { data } = await supabase.from('logs').select('*').eq('datum', selectedDate).order('created_at', { ascending: false });
    if (data) {
      setLogs(data);

      // 1. Bereken de maxes van VANDAAG
      const dMax: {[key: string]: number} = {};
      data.forEach(log => {
        const { max } = getStats(log.sets_data);
        // Als dit gewicht hoger is dan wat we tot nu toe hebben gezien vandaag, sla het op
        if (!dMax[log.oefening_naam] || max > dMax[log.oefening_naam]) {
          dMax[log.oefening_naam] = max;
        }
      });
      setDailyMaxes(dMax);

      // 2. Bereken de maxes van het VERLEDEN (All Time tot gisteren)
      const maxes: any = {};
      for (const log of data) {
        const { data: hist } = await supabase.from('logs').select('sets_data').eq('oefening_naam', log.oefening_naam).lt('datum', selectedDate);
        let hMax = 0;
        hist?.forEach(o => o.sets_data?.forEach((s: any) => { if (parseFloat(s.gewicht) > hMax) hMax = parseFloat(s.gewicht); }));
        maxes[log.oefening_naam] = hMax;
      }
      setAllTimeMaxes(maxes);
    }
  }

  useEffect(() => {
    fetchLogs();
    if (autoEditLogs && onAutoEditStarted) onAutoEditStarted(); 
  }, [selectedDate, refreshTrigger, autoEditLogs]);

  const handleDelete = async (id: string) => {
    if (confirm("Deze oefening verwijderen uit je log?")) {
      await deleteLog(id);
      fetchLogs();
    }
  }

  return (
    <div className="space-y-4 pb-12">
      {logs.map((log) => {
        const { vol, max } = getStats(log.sets_data);
        const prevBest = allTimeMaxes[log.oefening_naam] || 0;
        
        // DE FIX:
        // Het is pas visueel een PR als:
        // 1. Je record van vorig keer is verbroken (max > prevBest)
        // 2. Dit ook echt je beste set van VANDAAG is (max === dailyMaxes...)
        const isDailyBest = dailyMaxes[log.oefening_naam] === max;
        const isPR = isDailyBest && max > prevBest && prevBest > 0;
        
        const { badge, text } = parseNote(log.notitie);

        return (
          <div key={log.id} className={`${THEME.card} ${isPR ? 'bg-amber-500/[0.03] border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.05)]' : THEME.surface}`}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className={isPR ? 'text-amber-500 text-[10px] font-bold uppercase tracking-widest' : THEME.textMuted}>{log.categorie}</span>
                <h3 className={THEME.heading + " text-base mt-1"}>{log.oefening_naam} {isPR && '🏆'}</h3>
              </div>
              
              <div className="flex gap-1">
                <button 
                  onClick={() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    onEdit(log);
                  }} 
                  className={THEME.btnGhost}
                >
                  ✏️
                </button>
                <button onClick={() => handleDelete(log.id)} className={THEME.btnGhost + " hover:text-red-500"}>🗑️</button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-4">
              <div className="bg-black/20 rounded-xl p-3 border border-white/5">
                <p className={THEME.textMuted}>Volume</p>
                <p className="font-mono text-zinc-100 font-bold">{vol}kg</p>
              </div>
              <div className="bg-black/20 rounded-xl p-3 border border-white/5">
                <p className={isPR ? 'text-amber-500/50 text-[10px] font-bold uppercase tracking-widest' : THEME.textMuted}>Max</p>
                <p className={`font-mono font-bold ${isPR ? 'text-amber-500' : 'text-zinc-100'}`}>{max}kg</p>
              </div>
            </div>

            {(badge || text) && (
              <div className="mb-4 bg-black/20 p-3 rounded-xl border border-white/5">
                <div className="flex flex-col items-start gap-2">
                  {badge && <div>{badge}</div>}
                  {text && <p className="text-xs text-zinc-300 italic leading-relaxed">{text}</p>}
                </div>
              </div>
            )}

            <div className="space-y-1">
              {log.sets_data?.map((s: any, i: number) => (
                <div key={i} className="flex justify-between items-center py-2 border-b border-white/5 last:border-0">
                  <span className="text-zinc-600 font-mono text-[9px]">SET {i+1}</span>
                  <span className={`font-mono text-sm ${isPR && parseFloat(s.gewicht) === max ? 'text-amber-500 font-bold' : 'text-zinc-400'}`}>
                    {s.gewicht}kg × {s.reps}
                  </span>
                </div>
              ))}
            </div>
            
            <ProgressGraph oefeningNaam={log.oefening_naam} selectedDate={selectedDate} />
          </div>
        )
      })}
      
      {logs.length === 0 && (
        <div className="text-center py-12">
          <p className="text-zinc-600 text-sm">Nog geen trainingen gelogd vandaag.</p>
        </div>
      )}
    </div>
  )
}