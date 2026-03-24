'use client'

interface WarmupWizardProps {
  targetWeight: number
  onClose: () => void
}

export default function WarmupWizard({ targetWeight, onClose }: WarmupWizardProps) {
  const steps = [
      { label: 'Bar Warm Up',   pct: 0,    weight: 20, reps: 20 },
      { label: 'Flow Warm Up',  pct: 0.40, weight: Math.round((targetWeight * 0.40) / 2.5) * 2.5, reps: 10 },
      { label: 'Prep Warm Up',  pct: 0.60, weight: Math.round((targetWeight * 0.60) / 2.5) * 2.5, reps: 5 },
      { label: 'Ramp Warm Up',  pct: 0.80, weight: Math.round((targetWeight * 0.80) / 2.5) * 2.5, reps: 3 },
      { label: 'Prime Warm Up', pct: 0.90, weight: Math.round((targetWeight * 0.90) / 2.5) * 2.5, reps: 1 },
  ].filter(s => s.weight < targetWeight && s.weight > 0)

  // Filter dubbele gewichten eruit
  const uniqueSteps = steps.filter((s, i, self) => 
      i === self.findIndex((t) => (t.weight === s.weight))
  )

  return (
      <div className="bg-neutral-900 border border-amber-500/30 rounded-2xl p-4 mb-4 animate-in slide-in-from-top-4 duration-300 shadow-xl relative">
          <button onClick={onClose} className="absolute top-2 right-2 text-neutral-500 hover:text-white transition-colors">✕</button>
          <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-2">
              <span className="text-lg">🔥</span>
              <div>
                  <h4 className="text-[10px] font-black text-amber-500 uppercase tracking-widest">Warm Up Protocol</h4>
                  <p className="text-[9px] text-neutral-500 italic">Target: <span className="text-white font-bold">{targetWeight}kg</span></p>
              </div>
          </div>
          <div className="space-y-2">
              {uniqueSteps.map((s, i) => (
                  <div key={i} className="flex justify-between items-center group">
                      <div className="flex flex-col">
                          <span className="text-[8px] font-black uppercase text-amber-500/60 group-hover:text-amber-500 transition-colors">
                              {s.label}
                          </span>
                      </div>
                      <div className="flex items-center gap-3">
                          <span className="text-sm font-black text-white">{s.weight}kg</span>
                          <span className="text-[10px] font-bold text-neutral-600">x {s.reps}</span>
                      </div>
                  </div>
              ))}
              
              {/* Visual Transition naar Work Set */}
              <div className="mt-2 pt-2 border-t border-dashed border-white/10 flex justify-between items-center opacity-50">
                  <span className="text-[8px] uppercase text-primary font-bold tracking-tighter">Work Set</span>
                  <div className="flex items-center gap-3">
                      <span className="text-sm font-black text-white/50">{targetWeight}kg</span>
                      <span className="text-[10px] font-bold text-neutral-700">x ?</span>
                  </div>
              </div>
          </div>
      </div>
  )
}