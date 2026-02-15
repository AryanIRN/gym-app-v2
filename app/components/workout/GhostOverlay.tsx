'use client'

interface GhostOverlayProps {
    currentUser: string
    ghostSets: any[] | null
    ghostNote?: string // Nieuwe prop voor de notitie
}

export default function GhostOverlay({ currentUser, ghostSets, ghostNote }: GhostOverlayProps) {
    if (!ghostSets || ghostSets.length === 0) return null;

    return (
      <div className="bg-zinc-900/40 border border-white/5 rounded-2xl p-4 mb-2 animate-in slide-in-from-top-2 duration-500">
        <div className="flex justify-between items-center mb-3 border-b border-white/5 pb-2">
          <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Previous Session</h4>
          <span className="text-[9px] font-bold text-blue-500/50 uppercase tracking-widest">{currentUser} History</span>
        </div>

        <div className="space-y-2">
          {ghostSets.map((s: any, i: number) => (
            <div key={i} className="flex justify-between items-center opacity-40">
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-mono text-zinc-600 w-8">SET {i + 1}</span>
                {/* Type Badge */}
                {s.type && (
                  <span className={`text-[7px] px-1.5 py-0.5 rounded-md font-black uppercase border ${
                    s.type === 'warmup' ? 'border-amber-500/30 text-amber-500/50' : 
                    s.type === 'pr' ? 'border-primary text-primary shadow-[0_0_5px_var(--primary)]' :
                    'border-zinc-700 text-zinc-500'
                  }`}>
                    {s.type}
                  </span>
                )}
              </div>
              <div className="flex gap-4 font-mono">
                <span className="text-xs font-bold text-white w-10 text-right">{s.gewicht}kg</span>
                <span className="text-xs text-zinc-600">×</span>
                <span className="text-xs font-bold text-white w-6 text-left">{s.reps}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Vorige Notitie */}
        {ghostNote && (
          <div className="mt-3 pt-2 border-t border-white/5">
            <p className="text-[9px] text-zinc-500 italic leading-tight">
              <span className="text-zinc-400 font-bold not-italic uppercase mr-1">Note:</span>
              "{ghostNote}"
            </p>
          </div>
        )}
      </div>
    );
}