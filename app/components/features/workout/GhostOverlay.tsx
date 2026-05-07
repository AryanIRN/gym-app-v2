'use client'

interface GhostOverlayProps {
  currentUser: string
  ghostSets: any[] | null
  ghostNote?: string
  ghostDate?: string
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

      <div className="space-y-2">
        {ghostSets.map((s: any, i: number) => {
          const isWarmup = s.type === 'warmup' || s.type === 'opwarmset'
          return (
            <div key={i} className="flex justify-between items-center opacity-50">
              <div className="flex items-center gap-2">
                <span className="text-xs text-neutral-600 font-mono w-6">{i + 1}</span>
                <span className={`text-[10px] ${isWarmup ? 'text-amber-500/60' : 'text-neutral-500'}`}>
                  {isWarmup ? 'warm-up' : 'werk'}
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

      {ghostNote && (
        <p className="mt-3 pt-3 border-t border-white/5 text-xs text-neutral-600 italic">
          "{ghostNote}"
        </p>
      )}
    </div>
  )
}
