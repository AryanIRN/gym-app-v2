'use client'
import { Trophy, Flame, Zap, TrendingDown, Dumbbell } from 'lucide-react'

interface GhostOverlayProps {
  currentUser: string
  ghostSets: any[] | null
  ghostNote?: string
  ghostDate?: string
}

const INTENSITY_TAGS: { tag: string; label: string; color: string; bg: string }[] = [
  { tag: '[EASY]',   label: 'Makkelijk', color: 'text-green-400',   bg: 'bg-green-500/10 border border-green-500/20' },
  { tag: '[SOLID]',  label: 'Goed',      color: 'text-amber-400',   bg: 'bg-amber-500/10 border border-amber-500/20' },
  { tag: '[FAIL]',   label: 'Tot Falen', color: 'text-red-400',     bg: 'bg-red-500/10 border border-red-500/20' },
  { tag: '[FAILED]', label: 'Mislukt',   color: 'text-neutral-400', bg: 'bg-neutral-500/10 border border-neutral-500/20' },
]

function parseNote(raw: string | undefined) {
  if (!raw) return { intensity: null, note: '' }
  let note = raw
  let intensity: typeof INTENSITY_TAGS[number] | null = null
  for (const it of INTENSITY_TAGS) {
    if (note.includes(it.tag)) {
      intensity = it
      note = note.replace(it.tag, '').trim()
      break
    }
  }
  return { intensity, note }
}

function getTypeConfig(type: string | undefined) {
  switch (type) {
    case 'warmup':
    case 'opwarmset':
      return { icon: <Flame size={10} />, color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20', name: 'Opwarmset' }
    case 'backoff':
      return { icon: <TrendingDown size={10} />, color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20', name: 'Back-off' }
    case 'dropset':
      return { icon: <Zap size={10} />, color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20', name: 'Drop Set' }
    case 'pr':
      return { icon: <Trophy size={10} />, color: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500/40', name: 'PR Poging' }
    default:
      return { icon: <Dumbbell size={10} />, color: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20', name: 'Werkset' }
  }
}

export default function GhostOverlay({ ghostSets, ghostNote, ghostDate }: GhostOverlayProps) {
  if (!ghostSets || ghostSets.length === 0) return null

  const { intensity, note } = parseNote(ghostNote)

  const formattedDate = ghostDate
    ? new Date(ghostDate).toLocaleDateString('nl-NL', { day: '2-digit', month: 'short', year: 'numeric' })
    : null

  return (
    <div className="bg-neutral-900/50 border border-white/[0.06] rounded-2xl p-4 mb-4">
      {/* Header */}
      <div className="flex justify-between items-center mb-3">
        <div className="flex items-center gap-2">
          <p className="text-xs text-neutral-500">Vorige sessie</p>
          {intensity && (
            <span className={`text-[10px] px-2 py-0.5 rounded-md ${intensity.bg} ${intensity.color}`}>
              {intensity.label}
            </span>
          )}
        </div>
        {formattedDate && <p className="text-xs text-neutral-600">{formattedDate}</p>}
      </div>

      {/* Sets */}
      <div className="space-y-1.5">
        {ghostSets.map((s: any, i: number) => {
          const cfg = getTypeConfig(s.type)
          const isWarmup = s.type === 'warmup' || s.type === 'opwarmset'
          return (
            <div key={i} className="flex justify-between items-center opacity-50">
              <div className="flex items-center gap-2">
                {/* Sequential number always visible */}
                <span className="text-[10px] font-mono text-neutral-600 w-5 text-right">{i + 1}</span>
                {/* Colored type pill */}
                <span className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-md border ${cfg.bg} ${cfg.border} ${cfg.color}`}>
                  {cfg.icon}
                  {!isWarmup && cfg.name !== 'Werkset' && <span>{cfg.name}</span>}
                </span>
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

      {/* Note (intensity already stripped) */}
      {note && (
        <p className="mt-3 pt-3 border-t border-white/5 text-xs text-neutral-600 italic">
          "{note}"
        </p>
      )}
    </div>
  )
}
