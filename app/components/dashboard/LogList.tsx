'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { deleteLog } from '@/app/actions'

interface LogListProps {
  selectedDate: string
  refreshTrigger: number
  onEdit: (log: any) => void
  autoEditLogs?: any[]
  onAutoEditStarted?: () => void
  currentUser: string
}

export default function LogList({ selectedDate, refreshTrigger, onEdit, autoEditLogs, onAutoEditStarted, currentUser }: LogListProps) {
  const [logs, setLogs] = useState<any[]>([])
  const [dailyMaxes, setDailyMaxes] = useState<{[key: string]: number}>({})

  const parseWarRoomFeedback = (note: string) => {
    if (!note || !note.includes('FB:')) return {}
    const fbPart = note.split('FB:')[1].trim()
    const entries = fbPart.split('|')
    const map: Record<string, string> = {}
    entries.forEach(e => {
      const [stepIdx, status] = e.split(':').map(s => s.trim())
      if (stepIdx && status) map[stepIdx] = status
    })
    return map
  }

  const parseNote = (note: string) => {
    if (!note) return { badge: null, cleanText: '', isWarRoom: false }
    const isWarRoom = note.includes('[WAR_ROOM]');
    let text = note;
    if (isWarRoom) text = text.replace('[WAR_ROOM]', '').split('FB:')[0].trim();

    let badge = null;
    if (text.includes('[EASY]')) { 
      badge = <span className="bg-green-500/10 text-green-400 border border-green-500/20 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider">Easy 🟢</span>; 
      text = text.replace('[EASY]', '').trim(); 
    }
    else if (text.includes('[SOLID]')) { 
      badge = <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider">Solid 🟡</span>; 
      text = text.replace('[SOLID]', '').trim(); 
    }
    else if (text.includes('[FAIL]')) { 
      badge = <span className="bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider">Failure 🔴</span>; 
      text = text.replace('[FAIL]', '').trim(); 
    }
    return { isWarRoom, cleanText: text, badge }
  }

  const getStats = (sets: any[]) => {
    let vol = 0, max = 0;
    sets?.forEach(s => {
      const g = parseFloat(s.gewicht) || 0;
      vol += g * (parseFloat(s.reps) || 0);
      if (s.type !== 'warmup' && g > max) max = g;
    });
    return { vol, max };
  }

  const fetchLogs = async () => {
    const { data } = await supabase.from('logs').select('*').eq('datum', selectedDate).eq('username', currentUser).order('created_at', { ascending: false });
    if (data) {
      setLogs(data);
      const dMax: {[key: string]: number} = {};
      data.forEach(log => { 
        const { max } = getStats(log.sets_data); 
        if (!dMax[log.oefening_naam] || max > dMax[log.oefening_naam]) dMax[log.oefening_naam] = max; 
      });
      setDailyMaxes(dMax);
    }
  }

  useEffect(() => { fetchLogs(); if (autoEditLogs && onAutoEditStarted) onAutoEditStarted(); }, [selectedDate, refreshTrigger, autoEditLogs, currentUser]);

  const handleDelete = async (id: string) => { if (confirm("Deze oefening verwijderen?")) { await deleteLog(id); fetchLogs(); } }

  return (
    <div className="space-y-4 pb-12">
      {logs.map((log) => {
        const { vol, max } = getStats(log.sets_data);
        const { isWarRoom, cleanText, badge } = parseNote(log.notitie);
        const fbMap = parseWarRoomFeedback(log.notitie);

        return (
          <div key={log.id} className={`relative overflow-hidden ${THEME.card} ${isWarRoom ? 'bg-gradient-to-br from-zinc-900 to-orange-950/20 border-orange-500/40 shadow-[0_0_25px_rgba(249,115,22,0.15)]' : THEME.surface}`}>
            {isWarRoom && <div className="absolute top-0 right-0 bg-orange-600 text-white text-[7px] font-black px-3 py-1 uppercase tracking-[0.2em] rounded-bl-xl shadow-lg">WAR ROOM ⚔️</div>}

            <div className="flex justify-between items-start mb-4 relative z-10">
              <div>
                <span className={isWarRoom ? 'text-orange-500/70 text-[10px] font-bold uppercase tracking-widest' : THEME.textMuted}>{isWarRoom ? 'Titan Protocol' : log.categorie}</span>
                <h3 className={THEME.heading + " text-base mt-1"}>{log.oefening_naam}</h3>
              </div>
              <div className="flex gap-1">
                <button onClick={() => onEdit(log)} className="p-2 text-zinc-600 hover:text-primary transition-colors">✏️</button>
                <button onClick={() => handleDelete(log.id)} className="p-2 text-zinc-600 hover:text-red-500 transition-colors">🗑️</button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-4 relative z-10">
              <div className="bg-black/20 rounded-xl p-3 border border-white/5">
                <p className={THEME.textMuted}>Volume</p>
                <p className="font-mono text-zinc-100 font-bold">{vol}kg</p>
              </div>
              <div className="bg-black/20 rounded-xl p-3 border border-white/5 flex flex-col justify-center">
                <p className={THEME.textMuted}>Max</p>
                <p className={`font-mono font-bold ${isWarRoom ? 'text-orange-500' : 'text-zinc-100'}`}>{max}kg</p>
              </div>
            </div>

            {(badge || cleanText) && (
              <div className="mb-4 bg-black/40 p-3 rounded-xl border border-white/5 relative z-10">
                <div className="flex flex-col items-start gap-2">
                  {badge && <div>{badge}</div>}
                  {cleanText && <p className="text-[10px] text-zinc-400 italic leading-relaxed">{cleanText}</p>}
                </div>
              </div>
            )}

            <div className="space-y-1 relative z-10">
              {log.sets_data?.map((s: any, i: number) => {
                let setBadge = null;
                let feedbackBadge = null;
                let rowColor = 'text-zinc-400';
                let isPR = s.type === 'pr';
                
                if (isWarRoom) {
                    const status = s.type === 'warmup' ? fbMap['0'] : s.type === 'pr' ? fbMap['1'] : fbMap['2'];
                    if (status) {
                        const colors: any = { easy: 'text-green-400 bg-green-500/10', solid: 'text-amber-400 bg-amber-500/10', fail: 'text-red-400 bg-red-500/10' };
                        feedbackBadge = <span className={`text-[7px] font-black uppercase px-1.5 py-0.5 rounded ${colors[status]}`}>{status}</span>;
                    }
                }

                if (s.type === 'warmup') {
                    setBadge = <span className="text-[8px] font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded mr-2 uppercase tracking-tighter">Warm Up</span>;
                } else if (isPR) {
                    // --- TITAN PR GLOW (Badge & Tekst alleen) ---
                    setBadge = (
                      <span className={`text-[8px] font-black px-2 py-0.5 rounded mr-2 border animate-pulse transition-all duration-700 ${
                        isWarRoom 
                          ? 'text-orange-500 border-orange-500/50 bg-orange-500/20 shadow-[0_0_10px_rgba(249,115,22,0.4)]' 
                          : 'text-amber-400 border-amber-500/50 bg-amber-500/20 shadow-[0_0_10px_rgba(245,158,11,0.4)]'
                      }`}>
                        {isWarRoom ? 'PRIME ⚔️' : '★ PR'}
                      </span>
                    );
                    rowColor = isWarRoom ? 'text-orange-400 font-black drop-shadow-sm' : 'text-amber-400 font-black drop-shadow-sm';
                } else if (s.type === 'backoff') {
                    setBadge = <span className="text-[8px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded mr-2 uppercase tracking-tighter">Backoff</span>;
                    rowColor = 'text-blue-400/80';
                } else if (s.type === 'dropset') {
                    setBadge = <span className="text-[8px] font-bold text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded mr-2 uppercase tracking-tighter">Drop</span>;
                    rowColor = 'text-purple-400/80';
                } else {
                    setBadge = <span className="text-[8px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded mr-2 uppercase tracking-tighter">Work</span>;
                    rowColor = 'text-zinc-100';
                }

                return (
                  <div key={i} className="flex justify-between items-center py-2 px-1 border-b border-white/5 last:border-0">
                    <div className="flex items-center gap-2">
                        <span className="text-zinc-600 font-mono text-[9px] w-6">S{i+1}</span>
                        {setBadge}
                        {feedbackBadge}
                    </div>
                    <span className={`font-mono text-sm ${rowColor}`}>
                      {s.gewicht}kg × {s.reps}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}