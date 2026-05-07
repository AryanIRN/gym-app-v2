'use client'
import { useState, useEffect, useMemo, useRef } from 'react'
import { THEME } from '@/lib/theme'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { motion, AnimatePresence } from 'framer-motion'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { Badge } from '@/app/components/ui/Badge'
import {
  Swords,
  Pencil,
  Trash2,
  ChevronDown,
  Activity
} from 'lucide-react'

import { LogEntry, SetData } from '@/app/types'

interface LogListProps {
  selectedDate: string;
  refreshTrigger: number;
  onEdit: (log: LogEntry) => void;
  autoEditLogs: boolean;
  onAutoEditStarted: () => void;
  currentUser: string;
}

export default function LogList({ selectedDate, refreshTrigger, onEdit, autoEditLogs, onAutoEditStarted, currentUser }: LogListProps) {
  const { logs, fetchSessionLogs, removeLog } = useWorkoutData(currentUser)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const toggleExpand = (id: string | number | undefined) => {
    if (!id) return;
    const strId = String(id);
    setExpandedId(expandedId === strId ? null : strId)
  }

  const parseNote = (note: string | undefined | null) => {
    if (!note) return { isWarRoom: false, cleanText: '', intensity: null, isFailed: false, phaseName: null }

    const isSuccess = note.includes('[SUCCESS]')
    const isWork = note.includes('[WORK]')
    const isFailed = note.includes('[FAILED]') || note.toLowerCase().includes('mislukt')
    const isWarRoom = isSuccess || isWork || isFailed || note.includes('[WAR_ROOM]') || note.includes('Fase ')

    let text = note
      .replace('[WAR_ROOM]', '')
      .replace('[TITAN_PROTOCOL]', '')
      .replace('[SUCCESS]', '')
      .replace('[FAILED]', '')
      .replace('[WORK]', '')
      .replace('[FAIL]', '')
      .replace('[EASY]', '')
      .replace('[SOLID]', '')
      .replace('PR Status: SOLID', '')
      .replace('PR Status: EASY', '')
      .replace('PR Status: FAIL', '')
      .split('.')[0] // Vaak staat de fase voor de punt
      .trim();

    let phaseName = null
    if (isWarRoom) {
      const match = note.match(/Fase\s+\d+:[^.]+/i)
      if (match) phaseName = match[0]
      else if (note.includes('FINAL BOSS')) phaseName = 'FINAL BOSS: 180KG'
    }

    let intensity = null;
    if (isFailed) intensity = 'failed'
    else if (isSuccess) intensity = 'solid'
    else if (isWork) intensity = 'work'
    else if (note.includes('[EASY]')) intensity = 'easy'
    else if (note.includes('[SOLID]')) intensity = 'solid'

    return { isWarRoom, cleanText: text, intensity, isFailed, phaseName, isSuccess }
  }

  const getStats = (sets: SetData[]) => {
    let vol = 0, max = 0;
    sets?.forEach(s => {
      const g = parseFloat(String(s.gewicht)) || 0;
      vol += g * (parseFloat(String(s.reps)) || 0);
      if (s.type !== 'warmup' && s.status !== 'failed' && g > max) max = g;
    });
    return { vol, max };
  }

  useEffect(() => {
    fetchSessionLogs(selectedDate);
    if (autoEditLogs && onAutoEditStarted) onAutoEditStarted();
  }, [selectedDate, refreshTrigger, autoEditLogs, currentUser]);

  const handleDelete = async (id: string | number | undefined, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!id) return;
    if (confirm("Deze oefening verwijderen?")) {
      await removeLog(String(id), selectedDate);
    }
  }

  const processedLogs = useMemo(() => {
    return logs.map((log) => ({
      ...log,
      stats: getStats(log.sets_data),
      noteData: parseNote(log.notitie)
    }));
  }, [logs]);

  // Window Virtualizer setup for performance on massive lists
  const virtualizer = useWindowVirtualizer({
    count: processedLogs.length,
    estimateSize: () => 100, // Rough estimate of collapsed card height
    overscan: 5,
  })

  return (
    <div ref={listRef} className="pb-24 w-full relative" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((virtualItem) => {
        const log = processedLogs[virtualItem.index];
        const { vol, max } = log.stats;
        const { isWarRoom, cleanText, phaseName, intensity, isFailed, isSuccess } = log.noteData;
        const isOpen = expandedId === log.id;

        return (
          <div
            key={virtualItem.key}
            data-index={virtualItem.index}
            ref={virtualizer.measureElement}
            className="absolute top-0 left-0 w-full"
            style={{
              transform: `translateY(${virtualItem.start}px)`,
              paddingBottom: '1rem'
            }}
          >
            <div className={`relative overflow-hidden transition-all duration-500 rounded-[2.5rem] border ${isOpen ? 'z-20 shadow-2xl scale-[1.01]' : 'z-10'
              } ${isWarRoom
                ? (isFailed
                  ? 'bg-neutral-900 border-red-500/30'
                  : `bg-gradient-to-br from-neutral-900 via-neutral-900 to-orange-950/30 border-orange-500/30 shadow-[0_0_30px_rgba(249,115,22,0.1)] ${isSuccess ? 'shadow-orange-500/10' : ''}`)
                : 'bg-neutral-900/40 border-white/5 backdrop-blur-md shadow-xl'
              }`}>

              {/* TACTICAL HUD ACCENTS FOR WAR ROOM */}
              {isWarRoom && (
                <>
                  <div className="absolute top-0 left-0 w-2 h-2 border-t border-l border-orange-500/30 m-4" />
                  <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-orange-500/30 m-4" />
                  {isSuccess && <div className="absolute -inset-10 bg-orange-500/5 blur-[50px] animate-pulse pointer-events-none" />}
                </>
              )}

              <div onClick={() => toggleExpand(log.id)} className="p-5 cursor-pointer relative z-10 select-none">
                {isWarRoom && (
                  <div className={`absolute top-0 right-0 px-4 py-1.5 rounded-bl-2xl flex items-center gap-2 shadow-lg border-b border-l ${isFailed ? 'bg-red-900/40 border-red-500/30 text-red-500' : 'bg-orange-600 border-orange-400 text-white shadow-orange-900/50'}`}>
                    <span className="text-[7px] font-black uppercase tracking-[0.3em]">
                      {isFailed ? 'MISSION: FAILED' : isSuccess ? 'MISSION: SUCCESS' : 'MISSION: ACTIVE'}
                    </span>
                    <Swords size={10} className={isSuccess ? 'animate-pulse' : ''} />
                  </div>
                )}

                <div className="mb-1 pointer-events-none">
                  <span className={isWarRoom 
                    ? 'text-orange-500/60 text-[8px] font-black uppercase tracking-[0.4em] italic' 
                    : "text-neutral-500 text-[9px] uppercase font-black tracking-widest"}>
                    {isWarRoom ? (phaseName || 'WAR ROOM PROTOCOL') : log.categorie}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex-1 min-w-0 pr-4">
                    <h3 className={`text-sm uppercase tracking-tighter flex items-center gap-2 ${isWarRoom ? 'font-black italic text-white' : 'font-bold text-neutral-100'}`}>
                      <span className="truncate">{log.oefening_naam}</span>
                      {isWarRoom && <div className={`w-1 h-3 rounded-full ${isFailed ? 'bg-red-500' : 'bg-orange-500'}`} />}
                      
                      {intensity === 'easy' && <span className="shrink-0 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-green-400 ml-1"><div className="w-1.5 h-1.5 rounded-full bg-green-500" /> Makkelijk</span>}
                      {intensity === 'solid' && <span className="shrink-0 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-orange-400 ml-1"><div className="w-1.5 h-1.5 rounded-full bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.6)]" /> {isWarRoom ? 'Objective Met' : 'Goed'}</span>}
                      {intensity === 'work' && <span className="shrink-0 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-neutral-400 ml-1"><div className="w-1.5 h-1.5 rounded-full bg-neutral-500" /> Werk-Sessie</span>}
                      <motion.span animate={{ rotate: isOpen ? 180 : 0 }} className="shrink-0 text-neutral-600 border border-white/5 rounded-full p-0.5 bg-black/20 ml-auto">
                        <ChevronDown size={12} strokeWidth={3} />
                      </motion.span>
                    </h3>
                  </div>

                  <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                    <button onClick={(e) => onEdit(log)} className="w-9 h-9 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl flex items-center justify-center transition-all active:scale-95">
                      <Pencil size={14} className="text-neutral-400" />
                    </button>
                    <button onClick={(e) => handleDelete(log.id, e)} className="w-9 h-9 bg-red-500/10 hover:bg-red-500/20 border border-red-500/10 text-red-500 rounded-xl flex items-center justify-center transition-all active:scale-95 z-30 relative">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>

              <AnimatePresence>
                {isOpen && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="px-5 pb-5 space-y-5">
                      <div className="grid grid-cols-2 gap-3 relative z-10">
                        <div className="bg-neutral-950/60 rounded-2xl p-4 border border-white/5 shadow-inner">
                          <p className="text-[7px] text-neutral-500 uppercase font-black tracking-[0.3em] mb-1">Total Impact</p>
                          <p className="font-mono text-neutral-100 font-black text-[11px] tracking-tight">{vol.toLocaleString()} KG VOLUME</p>
                        </div>
                        <div className="bg-neutral-950/60 rounded-2xl p-4 border border-white/5 flex flex-col justify-center shadow-inner">
                          <p className="text-[7px] text-neutral-500 uppercase font-black tracking-[0.3em] mb-1">Peak Intensity</p>
                          <p className={`font-mono font-black text-[11px] tracking-tight ${isFailed ? 'text-neutral-500 line-through' : isWarRoom ? 'text-orange-500' : 'text-primary'}`}>{max} KG TOP</p>
                        </div>
                      </div>

                      {(intensity === 'work' || intensity === 'solid') && isWarRoom && (
                        <div className="flex items-center gap-3 p-4 bg-orange-500/5 border border-orange-500/20 rounded-2xl">
                          <Activity size={14} className="text-orange-500" />
                          <span className="text-[9px] font-black text-orange-500 uppercase tracking-widest leading-none">WAR ROOM DATA SYNC COMPLETE</span>
                        </div>
                      )}


                      {cleanText && (
                        <div className="bg-neutral-950/80 p-3 rounded-xl border border-white/5 relative z-10 shadow-inner">
                          <p className="text-[10px] text-neutral-400 italic leading-relaxed">"{cleanText}"</p>
                        </div>
                      )}

                      <div className="space-y-1 relative z-10 border-t border-white/5 pt-3">
                        {log.sets_data?.map((s: SetData, i: number) => {
                          let setBadge = null;
                          let rowColor = 'text-neutral-400';
                          const isSetFailed = s.status === 'failed';

                          if (s.type === 'warmup') {
                            setBadge = <Badge variant="warmup" size="md" className="mr-2" />;
                          } else if (s.type === 'pr') {
                            setBadge = <Badge variant={isSetFailed ? "pr-failed" : "pr"} size="md" className="mr-2" />;
                            rowColor = isSetFailed ? 'text-neutral-600 line-through' : 'text-orange-400 font-black';
                          } else if (s.type === 'backoff') {
                            setBadge = <Badge variant="backoff" size="md" className="mr-2" />;
                            rowColor = isSetFailed ? 'text-neutral-600 line-through' : 'text-blue-200';
                          } else if (s.type === 'dropset') {
                            setBadge = <Badge variant="dropset" size="md" className="mr-2" />;
                            rowColor = isSetFailed ? 'text-neutral-600 line-through' : 'text-purple-200';
                          } else {
                            setBadge = <Badge variant="working" size="md" className="mr-2" />;
                            rowColor = isSetFailed ? 'text-neutral-600 line-through' : 'text-neutral-100';
                          }

                          let smallStatusBadge = null;
                          if (s.status && s.status !== 'solid' && s.status !== 'failed') {
                            smallStatusBadge = <Badge variant={s.status as any} size="sm" isStatusOnly />;
                          }

                          return (
                            <div key={i} className="flex justify-between items-center py-2 px-1 border-b border-white/5 last:border-0 hover:bg-white/[0.02] transition-colors rounded">
                              <div className="flex items-center gap-2">
                                <span className="text-neutral-600 font-mono text-[9px] w-5">{i + 1 < 10 ? `0${i + 1}` : `${i + 1}`}</span>
                                {setBadge}
                                {smallStatusBadge}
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
          </div>
        )
      })}
    </div>
  )
}