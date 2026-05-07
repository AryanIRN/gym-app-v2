'use client'
import { Trophy, Flame, Zap, TrendingDown, Dumbbell } from 'lucide-react'

interface GhostOverlayProps {
  currentUser: string
  ghostSets: any[] | null
  ghostNote?: string
  ghostDate?: string
}

function getTypeConfig(type: string | undefined, index: number) {
  switch (type) {
    case 'warmup':
    case 'opwarmset':
      return { label: 'W', icon: <Flame size={10} />, color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20', name: 'Opwarmset' }
    case 'backoff':
      return { label: 'B', icon: <TrendingDown size={10} />, color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20', name: 'Back-off' }
    case 'dropset':
      return { label: 'D', icon: <Zap size={10} />, color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20', name: 'Drop Set' }
    case 'pr':
      return { label: '★', icon: <Trophy size={10} />, color: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500/40', name: 'PR Poging' }
    default:
      return { label: String(index + 1), icon: <Dumbbell size={10} />, color: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20', name: 'Werkset' }
  }
}

export default function GhostOverlay({ ghostSets, ghostNote, ghostDate }: GhostOverlayProps) {
  if (!ghostSets || ghostSets.length === 0) return null

  const formattedDate = ghostDate
    ? new Date(ghostDate).toLocaleDateString('nl-NL', { day: '2-digit', month: 'short', year: 'numeric' })
    : null

  return (
    <div className="bg-neutral-900/50 border border-white/[0.06] rounded-2xl p-4 mb-4">
      <div className="flex justify-between items-center mb-3">
        <p className="text-xs text-neutral-500">Vorige sessie</p>
        {formattedDate && <p className="text-xs text-neutral-600">{formattedDate}</p>}
      </div>

      <div className="space-y-1.5">
        {ghostSets.map((s: any, i: number) => {
          const cfg = getTypeConfig(s.type, i)
          return (
            <div key={i} className="flex justify-between items-center opacity-50">
              <div className="flex items-center gap-2">
                <div className={`w-7 h-7 flex flex-col items-center justify-center rounded-md border ${cfg.bg} ${cfg.border} ${cfg.color}`}>
                  <span className="text-[9px] font-bold leading-none">{cfg.label}</span>
                </div>
                <span className={`text-[10px] ${cfg.color}`}>{cfg.name}</span>
              </div>
              <div className="flex gap-3 font-mono text-xs text-neutral-300">
                <span>{s.gewicht}<span className="text-neutral-600 ml-0.5">kg</span></span>
                <span className="text-neutral-700">×</span>
                <span>{s.reps}</span>
              </div>
            </div>
          )
        })}
      </div>

      {ghostNote && (
        <p className="mt-3 pt-3 border-t border-white/5 text-xs text-neutral-600 italic">
          "{ghostNote}"
        </p>
      )}
    </div>
  )
}
