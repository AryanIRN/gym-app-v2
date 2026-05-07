'use client'
import { Calendar } from 'lucide-react'

interface GhostOverlayProps {
  currentUser: string
  ghostSets: any[] | null
  ghostNote?: string
  ghostDate?: string
}

const INTENSITY_MAP: Record<string, { label: string; color: string; border: string }> = {
  '[EASY]':   { label: 'Makkelijk', color: 'text-green-400',   border: 'border-green-500/30' },
  '[SOLID]':  { label: 'Goed',      color: 'text-amber-400',   border: 'border-amber-500/30' },
  '[FAIL]':   { label: 'Tot Falen', color: 'text-red-400',     border: 'border-red-500/30' },
  '[FAILED]': { label: 'Mislukt',   color: 'text-neutral-500', border: 'border-neutral-600/30' },
}

function parseNote(raw: string | undefined) {
  if (!raw) return { intensity: null, note: '' }
  for (const [tag, cfg] of Object.entries(INTENSITY_MAP)) {
    if (raw.includes(tag)) {
      return { intensity: cfg, note: raw.replace(tag, '').trim() }
    }
  }
  return { intensity: null, note: raw.trim() }
}

function getTypeBadge(type: string | undefined) {
  if (type === 'warmup' || type === 'opwarmset')
    return { label: 'opwarmset', cls: 'border-amber-500/30 text-amber-500/60' }
  if (type === 'pr')
    return { label: 'pr poging', cls: 'border-primary/50 text-primary shadow-[0_0_5px_rgba(var(--primary),0.2)]' }
  if (type === 'backoff')
    return { label: 'back-off', cls: 'border-blue-500/30 text-blue-400/60' }
  if (type === 'dropset')
    return { label: 'drop set', cls: 'border-purple-500/30 text-purple-400/60' }
  return { label: 'werkset', cls: 'border-primary/30 text-primary/50' }
}

export default function GhostOverlay({ currentUser, ghostSets, ghostNote, ghostDate }: GhostOverlayProps) {
  if (!ghostSets || ghostSets.length === 0) return null

  const { intensity, note } = parseNote(ghostNote)

  const formattedDate = ghostDate
    ? new Date(ghostDate).toLocaleDateString('nl-NL', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()
    : 'UNKNOWN'

  return (
    <div className="bg-neutral-900/60 border border-white/10 rounded-2xl p-4 mb-4 animate-in slide-in-from-top-2 duration-500 relative overflow-hidden backdrop-blur-sm">
      <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 blur-3xl -mr-10 -mt-10 pointer-events-none" />

      <div className="flex justify-between items-center mb-3 border-b border-white/5 pb-2 relative z-10">
        <div className="flex flex-col gap-1">
          <h4 className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em]">Laatste Sessie</h4>
          <div className="flex items-center gap-2">
            <Calendar size={10} className="text-blue-500/50" />
            <span className="text-[9px] font-black text-blue-500/50 uppercase tracking-widest">{formattedDate}</span>
            {intensity && (
              <span className={`text-[8px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded border ${intensity.border} ${intensity.color}`}>
                {intensity.label}
              </span>
            )}
          </div>
        </div>
        <span className="text-[8px] font-black text-neutral-700 uppercase tracking-[0.3em]">Archief // {currentUser}</span>
      </div>

      <div className="space-y-2 relative z-10">
        {ghostSets.map((s: any, i: number) => {
          const badge = getTypeBadge(s.type)
          return (
            <div key={i} className="flex justify-between items-center opacity-50">
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-mono text-neutral-600 w-8 font-bold">SET {i + 1}</span>
                <span className={`text-[7px] px-1.5 py-0.5 rounded-md font-black uppercase border ${badge.cls}`}>
                  {badge.label}
                </span>
              </div>
              <div className="flex gap-4 font-mono">
                <span className="text-xs font-black text-white w-10 text-right">
                  {s.gewicht}<span className="text-[8px] ml-0.5 opacity-50 font-normal">kg</span>
                </span>
                <span className="text-xs text-neutral-700">×</span>
                <span className="text-xs font-black text-white w-6 text-left">{s.reps}</span>
              </div>
            </div>
          )
        })}
      </div>

      {note && (
        <div className="mt-4 pt-3 border-t border-white/5 relative z-10">
          <p className="text-[10px] text-neutral-500 italic leading-relaxed bg-black/20 p-2 rounded-xl border border-white/5">
            <span className="text-neutral-600 font-black not-italic uppercase text-[8px] tracking-widest mr-2">Notitie:</span>
            "{note}"
          </p>
        </div>
      )}
    </div>
  )
}
