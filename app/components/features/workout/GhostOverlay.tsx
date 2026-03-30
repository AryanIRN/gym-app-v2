'use client'
import { Calendar } from 'lucide-react'

interface GhostOverlayProps {
  currentUser: string
  ghostSets: any[] | null
  ghostNote?: string
  ghostDate?: string // Nieuwe prop voor de datum
}

export default function GhostOverlay({ currentUser, ghostSets, ghostNote, ghostDate }: GhostOverlayProps) {
  if (!ghostSets || ghostSets.length === 0) return null;

  // Formatteer de datum naar iets korts en krachtigs (bijv. 14 MRT 2026)
  const formattedDate = ghostDate
    ? new Date(ghostDate).toLocaleDateString('nl-NL', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()
    : 'UNKNOWN';

  return (
    <div className="bg-neutral-900/60 border border-white/10 rounded-2xl p-4 mb-4 animate-in slide-in-from-top-2 duration-500 relative overflow-hidden backdrop-blur-sm">
      {/* Subtiele achtergrond glow om aan te geven dat dit 'historische' data is */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 blur-3xl -mr-10 -mt-10 pointer-events-none" />

      <div className="flex justify-between items-center mb-3 border-b border-white/5 pb-2 relative z-10">
        <div className="flex flex-col">
          <h4 className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em]">Laatste Sessie</h4>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Calendar size={10} className="text-blue-500/50" />
            <span className="text-[9px] font-black text-blue-500/50 uppercase tracking-widest">{formattedDate}</span>
          </div>
        </div>
        <span className="text-[8px] font-black text-neutral-700 uppercase tracking-[0.3em]">Archief // {currentUser}</span>
      </div>

      <div className="space-y-2 relative z-10">
        {ghostSets.map((s: any, i: number) => (
          <div key={i} className="flex justify-between items-center opacity-50">
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-mono text-neutral-600 w-8 font-bold">SET {i + 1}</span>
              <span className={`text-[7px] px-1.5 py-0.5 rounded-md font-black uppercase border ${(s.type === 'warmup' || s.type === 'opwarmset') ? 'border-amber-500/30 text-amber-500/50' :
                s.type === 'pr' ? 'border-primary/50 text-primary shadow-[0_0_5px_rgba(var(--primary),0.2)]' :
                  (!s.type || s.type === 'work' || s.type === 'werkset') ? 'border-primary/30 text-primary/50' :
                    'border-neutral-700 text-neutral-500'
                }`}>
                {(s.type === 'warmup' || s.type === 'opwarmset') ? 'opwarmset' :
                  (s.type === 'pr') ? 'pr' :
                    'werkset'}
              </span>
            </div>
            <div className="flex gap-4 font-mono">
              <span className="text-xs font-black text-white w-10 text-right">{s.gewicht}<span className="text-[8px] ml-0.5 opacity-50 font-normal">kg</span></span>
              <span className="text-xs text-neutral-700">×</span>
              <span className="text-xs font-black text-white w-6 text-left">{s.reps}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Vorige Notitie */}
      {ghostNote && (
        <div className="mt-4 pt-3 border-t border-white/5 relative z-10">
          <p className="text-[10px] text-neutral-500 italic leading-relaxed bg-black/20 p-2 rounded-xl border border-white/5">
            <span className="text-neutral-600 font-black not-italic uppercase text-[8px] tracking-widest mr-2">Notitie:</span>
            "{ghostNote}"
          </p>
        </div>
      )}
    </div>
  );
}