'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { deleteLog } from '@/app/actions'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Trophy, 
  Flame, 
  CheckCircle2, 
  XCircle, 
  Swords, 
  Pencil, 
  Trash2, 
  Zap, 
  TrendingDown,
  Dumbbell,
  ChevronDown,
  Target
} from 'lucide-react'

export default function LogList({ selectedDate, refreshTrigger, onEdit, autoEditLogs, onAutoEditStarted, currentUser }: any) {
  const [logs, setLogs] = useState<any[]>([])
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const toggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id)
  }

  const parseNote = (note: string) => {
    if (!note) return { badge: null, cleanText: '', isWarRoom: false, isFailed: false }
    
    // Herkenning van de speciale Titan sessies
    const isWarRoom = note.includes('[WAR_ROOM]') || note.includes('[TITAN_PROTOCOL]') || note.includes('[SUCCESS]') || note.includes('[FAILED]');
    const isFailed = note.includes('[FAILED]') || note.toLowerCase().includes('mislukt');
    
    let text = note
      .replace('[WAR_ROOM]', '')
      .replace('[TITAN_PROTOCOL]', '')
      .replace('[SUCCESS]', '')
      .replace('[FAILED]', '')
      .trim();

    let badge = null;

    if (isFailed) {
      badge = <span className="flex items-center gap-1 bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider"><XCircle size={10} /> Mislukt</span>;
    } else if (note.includes('[EASY]')) { 
      badge = <span className="flex items-center gap-1 bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider"><CheckCircle2 size={10} /> Easy</span>; 
    } else if (note.includes('[SOLID]') || note.includes('[SUCCESS]')) { 
      badge = <span className="flex items-center gap-1 bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider"><Zap size={10} /> Solid</span>; 
    }

    return { isWarRoom, cleanText: text, badge, isFailed }
  }

  const getStats = (sets: any[]) => {
    let vol = 0, max = 0;
    sets?.forEach(s => {
      const g = parseFloat(s.gewicht) || 0;
      vol += g * (parseFloat(s.reps) || 0);
      if (s.type !== 'warmup' && s.status !== 'failed' && g > max) max = g;
    });
    return { vol, max };
  }

  const fetchLogs = async () => {
    const { data } = await supabase.from('logs').select('*').eq('datum', selectedDate).eq('username', currentUser).order('created_at', { ascending: false });
    if (data) setLogs(data);
  }

  useEffect(() => { fetchLogs(); if (autoEditLogs && onAutoEditStarted) onAutoEditStarted(); }, [selectedDate, refreshTrigger, autoEditLogs, currentUser]);

  const handleDelete = async (id: string, e: React.MouseEvent) => { 
    e.stopPropagation();
    if (confirm("Deze oefening verwijderen?")) { 
      await deleteLog(id); 
      fetchLogs(); 
    } 
  }

  return (
    <div className="space-y-3 pb-12">
      {logs.map((log) => {
        const { vol, max } = getStats(log.sets_data);
        const { isWarRoom, cleanText, badge, isFailed } = parseNote(log.notitie);
        const isOpen = expandedId === log.id;

        return (
          <div key={log.id} className={`relative overflow-hidden transition-all duration-300 ${THEME.card} ${isOpen ? 'ring-1 ring-primary/30' : ''} ${
            isWarRoom 
              ? (isFailed ? 'bg-zinc-900 border-red-500/30' : 'bg-gradient-to-br from-zinc-900 to-orange-950/20 border-orange-500/40 shadow-[0_0_25px_rgba(249,115,22,0.1)]') 
              : THEME.surface
          }`}>
            
            <div onClick={() => toggleExpand(log.id)} className="p-4 cursor-pointer relative z-10 select-none">
              {isWarRoom && (
                <div className={`absolute top-0 right-0 ${isFailed ? 'bg-zinc-800 text-zinc-500' : 'bg-orange-600 text-white'} text-[7px] font-black px-3 py-1 uppercase tracking-[0.2em] rounded-bl-xl shadow-lg flex items-center gap-1`}>
                  {isFailed ? 'MISSION FAILED' : 'TITAN PROTOCOL'} <Swords size={8} />
                </div>
              )}

              <div className="flex justify-between items-center">
                <div className="flex-1 min-w-0 pr-4">
                  <span className={isWarRoom ? 'text-orange-500/70 text-[9px] font-bold uppercase tracking-[0.15em]' : THEME.textMuted + " text-[9px] uppercase tracking-wider"}>
                    {isWarRoom ? 'Overseer Analysis' : log.categorie}
                  </span>
                  <h3 className={`${THEME.heading} text-sm mt-0.5 uppercase tracking-tight truncate flex items-center gap-2`}>
                    {log.oefening_naam}
                    <motion.span animate={{ rotate: isOpen ? 180 : 0 }} className="text-zinc-600">
                      <ChevronDown size={14} />
                    </motion.span>
                  </h3>
                </div>

                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <button onClick={(e) => onEdit(log)} className="w-9 h-9 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl flex items-center justify-center transition-all active:scale-90">
                    <Pencil size={14} className="text-zinc-400" />
                  </button>
                  <button onClick={(e) => handleDelete(log.id, e)} className="w-9 h-9 bg-red-500/10 hover:bg-red-500/20 border border-red-500/10 text-red-500 rounded-xl flex items-center justify-center transition-all active:scale-90">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>

            <AnimatePresence>
              {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="px-4 pb-4 space-y-4">
                    <div className="grid grid-cols-2 gap-2 relative z-10">
                      <div className="bg-black/20 rounded-xl p-3 border border-white/5">
                        <p className={THEME.textMuted + " text-[8px] uppercase font-black tracking-widest"}>Volume</p>
                        <p className="font-mono text-zinc-100 font-bold text-xs">{vol.toLocaleString()}kg</p>
                      </div>
                      <div className="bg-black/20 rounded-xl p-3 border border-white/5 flex flex-col justify-center">
                        <p className={THEME.textMuted + " text-[8px] uppercase font-black tracking-widest"}>Peak Lift</p>
                        <p className={`font-mono font-bold text-xs ${isFailed ? 'text-zinc-500 line-through' : isWarRoom ? 'text-orange-500' : 'text-primary'}`}>{max}kg</p>
                      </div>
                    </div>

                    {(badge || cleanText) && (
                      <div className="bg-black/40 p-3 rounded-xl border border-white/5 relative z-10">
                        <div className="flex flex-col items-start gap-2">
                          {badge && <div>{badge}</div>}
                          {cleanText && <p className="text-[10px] text-zinc-400 italic leading-relaxed">"{cleanText}"</p>}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1 relative z-10 border-t border-white/5 pt-3">
                      {log.sets_data?.map((s: any, i: number) => {
                        let setBadge = null;
                        let rowColor = 'text-zinc-400';
                        const isSetFailed = s.status === 'failed';

                        if (s.type === 'warmup') {
                            setBadge = <span className="flex items-center gap-1 text-[8px] font-bold text-amber-500/60 bg-amber-500/5 px-2 py-0.5 rounded mr-2 uppercase border border-amber-500/10"><Flame size={8} /> Warm</span>;
                        } else if (s.type === 'pr') {
                            setBadge = (
                              <span className={`flex items-center gap-1 text-[8px] font-black px-2 py-0.5 rounded mr-2 border ${
                                isSetFailed 
                                  ? 'text-zinc-500 border-zinc-700 bg-zinc-800/50' 
                                  : 'text-orange-500 border-orange-500/50 bg-orange-500/20 shadow-[0_0_10px_rgba(249,115,22,0.3)] animate-pulse'
                              }`}>
                                <Trophy size={8} /> {isSetFailed ? 'FAIL' : 'PRIME'}
                              </span>
                            );
                            rowColor = isSetFailed ? 'text-zinc-600 line-through' : 'text-orange-400 font-black';
                        } else {
                            setBadge = <span className="flex items-center gap-1 text-[8px] font-bold text-primary/60 bg-primary/5 px-2 py-0.5 rounded mr-2 uppercase border border-primary/10"><Dumbbell size={10} /> Battle</span>;
                            rowColor = isSetFailed ? 'text-zinc-600 line-through' : 'text-zinc-100';
                        }

                        return (
                          <div key={i} className="flex justify-between items-center py-2 px-1 border-b border-white/5 last:border-0 hover:bg-white/[0.02] transition-colors">
                            <div className="flex items-center gap-2">
                                <span className="text-zinc-600 font-mono text-[9px] w-5">0{i+1}</span>
                                {setBadge}
                                {s.status && s.status !== 'solid' && s.status !== 'failed' && (
                                   <span className={`text-[7px] font-black uppercase px-1.5 py-0.5 rounded ${s.status === 'easy' ? 'text-green-400 bg-green-500/10' : 'text-orange-400 bg-orange-500/10'}`}>{s.status}</span>
                                )}
                            </div>
                            <span className={`font-mono text-[11px] ${rowColor}`}>
                              {s.gewicht}<span className="text-[8px] opacity-50 ml-0.5">kg</span> × {s.reps}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}