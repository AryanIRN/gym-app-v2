'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { deleteLog } from '@/app/actions'
import ProgressGraph from './ProgressGraph'
import confetti from 'canvas-confetti'

export default function LogList({ selectedDate, refreshTrigger, autoEditLogs, onAutoEditStarted }: any) {
  const [logs, setLogs] = useState<any[]>([])
  const [activeEdits, setActiveEdits] = useState<{[key: string]: any[]}>({})
  const [allTimeMaxes, setAllTimeMaxes] = useState<{[key: string]: number}>({})
  const firedRef = useRef<string[]>([])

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
    if (autoEditLogs) {
      const initial: any = {};
      autoEditLogs.forEach((l: any) => initial[l.id] = [...l.sets_data]);
      setActiveEdits(initial);
      onAutoEditStarted?.();
    }
  }, [selectedDate, refreshTrigger, autoEditLogs]);

  useEffect(() => {
    logs.forEach(l => {
      const { max } = getStats(l.sets_data);
      const prev = allTimeMaxes[l.oefening_naam] || 0;
      if (prev > 0 && max > prev && !firedRef.current.includes(l.id)) {
        confetti({ particleCount: 150, spread: 70, origin: { y: 0.7 }, colors: ['#3b82f6', '#f59e0b'] });
        firedRef.current.push(l.id);
      }
    });
  }, [logs, allTimeMaxes]);

  const saveEdit = async (id: string) => {
    await supabase.from('logs').update({ sets_data: activeEdits[id] }).eq('id', id);
    setActiveEdits(prev => { const n = {...prev}; delete n[id]; return n; });
    fetchLogs();
  }

  const handleDelete = async (id: string) => {
    if (confirm("Deze oefening verwijderen uit je log?")) {
      await deleteLog(id);
      fetchLogs();
    }
  }

  return (
    <div className="space-y-4 pb-12">
      {logs.map((log) => {
        const isEditing = !!activeEdits[log.id];
        const currentSets = isEditing ? activeEdits[log.id] : log.sets_data;
        const { vol, max } = getStats(currentSets);
        const prevBest = allTimeMaxes[log.oefening_naam] || 0;
        const isPR = max > prevBest && prevBest > 0;

        return (
          <div key={log.id} className={`${THEME.card} ${isEditing ? THEME.surfaceAccent : isPR ? 'bg-amber-500/[0.03] border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.05)]' : THEME.surface}`}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className={isPR ? 'text-amber-500 text-[10px] font-bold uppercase tracking-widest' : THEME.textMuted}>{log.categorie}</span>
                <h3 className={THEME.heading + " text-base mt-1"}>{log.oefening_naam} {isPR && '🏆'}</h3>
              </div>
              <div className="flex gap-1">
                {isEditing ? (
                  <button onClick={() => saveEdit(log.id)} className={THEME.btnPrimary + " py-2"}>Klaar</button>
                ) : (
                  <div className="flex gap-1">
                    <button onClick={() => setActiveEdits(p => ({...p, [log.id]: [...log.sets_data]}))} className={THEME.btnGhost}>✏️</button>
                    <button onClick={() => handleDelete(log.id)} className={THEME.btnGhost + " hover:text-red-500"}>🗑️</button>
                  </div>
                )}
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

            <div className="space-y-1">
              {currentSets?.map((s: any, i: number) => (
                <div key={i} className="flex justify-between items-center py-2 border-b border-white/5 last:border-0">
                  <span className="text-zinc-600 font-mono text-[9px]">SET {i+1}</span>
                  {isEditing ? (
                    <div className="flex gap-2">
                      {/* GEFIXT: 'set.gewicht' naar 's.gewicht' en 'set.reps' naar 's.reps' */}
                      <input 
                        type="number" 
                        value={s.gewicht || ''} 
                        onChange={e => { 
                          const n = [...activeEdits[log.id]]; 
                          n[i].gewicht = parseFloat(e.target.value) || 0; 
                          setActiveEdits(p => ({...p, [log.id]: n})); 
                        }} 
                        className="w-14 p-1 bg-zinc-800 rounded text-center text-xs text-white outline-none focus:border-blue-500/50" 
                      />
                      <input 
                        type="number" 
                        value={s.reps || ''} 
                        onChange={e => { 
                          const n = [...activeEdits[log.id]]; 
                          n[i].reps = parseFloat(e.target.value) || 0; 
                          setActiveEdits(p => ({...p, [log.id]: n})); 
                        }} 
                        className="w-10 p-1 bg-zinc-800 rounded text-center text-xs text-white outline-none focus:border-blue-500/50" 
                      />
                    </div>
                  ) : (
                    <span className={`font-mono text-sm ${isPR && parseFloat(s.gewicht) === max ? 'text-amber-500 font-bold' : 'text-zinc-400'}`}>
                      {s.gewicht}kg × {s.reps}
                    </span>
                  )}
                </div>
              ))}
            </div>
            {!isEditing && <ProgressGraph oefeningNaam={log.oefening_naam} selectedDate={selectedDate} />}
          </div>
        )
      })}
    </div>
  )
}