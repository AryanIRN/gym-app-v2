'use client'
import { useState } from 'react'
import { THEME } from '@/lib/theme'
import PlateCalculator from './PlateCalculator'

interface SetRowProps {
  index: number
  set: { gewicht: number; reps: number; type?: string; locked: boolean }
  ghost: { gewicht: number; reps: number } | null
  onChange: (data: { gewicht: number; reps: number; type?: string; locked: boolean }) => void
  onRemove: () => void
  onToggleLock: () => void
  showRemove: boolean
}

export function SetRow({ index, set, ghost, onChange, onRemove, onToggleLock, showRemove }: SetRowProps) {
  const [showWarmup, setShowWarmup] = useState(false)
  const [showTypeMenu, setShowTypeMenu] = useState(false)

  const weight = set.gewicht || 0
  
  // PR Warmup Protocol Logica (afgerond op 2.5kg)
  const calculateWarmup = (pct: number) => Math.round((weight * pct) / 2.5) * 2.5
  

  const warmupSteps = [
    { label: 'Flow',    pct: 0.40,  reps: 10, color: 'text-zinc-500' },   // Smeren
    { label: 'Prep',    pct: 0.60,  reps: 5,  color: 'text-blue-400' },   // Activeren
    { label: 'Ramp',    pct: 0.75,  reps: 3,  color: 'text-indigo-400' }, // De echte opbouw
    { label: 'Heavy',   pct: 0.85,  reps: 1,  color: 'text-amber-500' },  // Zwaar gevoel zonder vermoeidheid
    { label: 'Acclimat', pct: 0.925, reps: 1,  color: 'text-orange-500' }, // De laatste stap voor de klap
  ]

  const setType = (t: string | undefined) => {
    onChange({ ...set, type: t })
    setShowTypeMenu(false)
  }

  // Kleurtjes en letters voor de types
  let typeLabel = `${index + 1}`
  let typeColor = "text-zinc-500 font-mono"
  let borderColor = "border-transparent hover:border-white/10"
  
  if (set.type === 'warmup') {
      typeLabel = 'W'; typeColor = "text-amber-500 font-black"; borderColor = "border-amber-500/20 bg-amber-500/5";
  } else if (set.type === 'backoff') {
      typeLabel = 'B'; typeColor = "text-blue-400 font-black"; borderColor = "border-blue-500/20 bg-blue-500/5";
  } else if (set.type === 'dropset') {
      typeLabel = 'D'; typeColor = "text-purple-400 font-black"; borderColor = "border-purple-500/20 bg-purple-500/5";
  }

  const inputStyle = set.locked 
    ? "text-green-500 border-green-500/20 bg-green-500/5" 
    : "border-white/10 text-white focus:border-blue-500 placeholder:text-zinc-700"

  return (
    <div className={`w-full flex gap-1.5 items-center animate-in slide-in-from-left-2 duration-300 relative ${showTypeMenu || showWarmup ? 'z-50' : 'z-0'}`}>
      
      {/* 1. TYPE SELECTOR (Links) */}
      <div className="relative shrink-0">
        <button 
            type="button"
            disabled={set.locked}
            onClick={() => setShowTypeMenu(!showTypeMenu)}
            className={`w-8 h-11 flex items-center justify-center text-[10px] transition-all active:scale-95 cursor-pointer select-none rounded-lg border ${borderColor} ${typeColor} ${set.locked ? 'opacity-50 cursor-not-allowed' : 'opacity-100'}`}
        >
            {typeLabel}
        </button>

        {showTypeMenu && !set.locked && (
            <>
                <div className="fixed inset-0 z-40" onClick={() => setShowTypeMenu(false)} />
                <div className="absolute left-0 top-12 z-50 flex flex-col gap-1 bg-zinc-900 border border-white/10 p-1.5 rounded-xl shadow-2xl min-w-[130px] animate-in zoom-in-95 duration-100">
                    <button type="button" onClick={() => setType(undefined)} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left"><span className="w-5 h-5 flex items-center justify-center rounded bg-zinc-800 text-zinc-400 text-[9px] font-bold">#{index+1}</span><span className="text-[10px] font-bold text-zinc-300">Working Set</span></button>
                    <button type="button" onClick={() => setType('warmup')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left"><span className="w-5 h-5 flex items-center justify-center rounded bg-amber-500/10 text-amber-500 text-[9px] font-bold border border-amber-500/20">W</span><span className="text-[10px] font-bold text-amber-500">Warm-up</span></button>
                    <button type="button" onClick={() => setType('backoff')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left"><span className="w-5 h-5 flex items-center justify-center rounded bg-blue-500/10 text-blue-400 text-[9px] font-bold border border-blue-500/20">B</span><span className="text-[10px] font-bold text-blue-400">Back-off Set</span></button>
                    <button type="button" onClick={() => setType('dropset')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left"><span className="w-5 h-5 flex items-center justify-center rounded bg-purple-500/10 text-purple-400 text-[9px] font-bold border border-purple-500/20">D</span><span className="text-[10px] font-bold text-purple-400">Drop Set</span></button>
                </div>
            </>
        )}
      </div>
      
      {/* 2. GEWICHT INPUT */}
      <div className="relative flex-1 min-w-[70px]">
        <input 
          type="number" 
          placeholder={ghost?.gewicht ? `${ghost.gewicht}` : "KG"} 
          value={set.gewicht || ''}
          onChange={e => onChange({ ...set, gewicht: parseFloat(e.target.value) || 0 })}
          disabled={set.locked}
          className={`${THEME.input} h-11 py-0 text-center font-black pr-8 w-full ${inputStyle}`} 
        />
        {!set.locked && set.gewicht >= 20 && (
            <div className="absolute right-0 top-0 bottom-0 z-10">
                <PlateCalculator targetWeight={set.gewicht} />
            </div>
        )}
      </div>
      
      {/* 3. REPS INPUT */}
      <div className="relative flex-1 min-w-[70px]">
        <input
          type="number" 
          placeholder={ghost?.reps ? `${ghost.reps}` : "Reps"} 
          value={set.reps || ''}
          onChange={e => onChange({ ...set, reps: parseFloat(e.target.value) || 0 })}
          disabled={set.locked}
          className={`${THEME.input} h-11 py-0 text-center font-black w-full ${inputStyle}`} 
        />
      </div>
      
      {/* 4. ACTIONS */}
      <div className="flex gap-1 shrink-0">
          
          {/* PR WARMUP KNOP */}
          {!set.locked && (
            <button 
                type="button"
                onClick={() => setShowWarmup(!showWarmup)}
                className={`w-10 h-11 flex flex-col items-center justify-center rounded-lg transition-all active:scale-95 ${weight > 0 ? 'bg-orange-500/10 border border-orange-500/20' : 'opacity-20'}`}
            >
                <span className="text-[10px]">🚀</span>
                <span className="text-[6px] font-black text-orange-500 uppercase tracking-tighter">Warmup</span>
            </button>
          )}

          {showWarmup && weight > 0 && (
            <>
                <div className="fixed inset-0 z-40" onClick={() => setShowWarmup(false)} />
                <div className="absolute right-0 top-12 z-50 bg-zinc-950 border border-orange-500/30 shadow-2xl rounded-2xl p-4 w-56 animate-in zoom-in-95 fade-in duration-200">
                    <div className="text-center mb-3 pb-2 border-b border-white/5">
                        <h4 className="text-[9px] font-black text-orange-500 uppercase tracking-[0.2em]">PR Protocol: {weight}kg</h4>
                    </div>
                    <div className="space-y-3">
                        {warmupSteps.map((step, i) => (
                            <div key={i} className="flex justify-between items-center group">
                                <div className="flex flex-col">
                                    <span className={`text-[7px] font-black uppercase tracking-widest ${step.color}`}>{step.label}</span>
                                    <span className="text-[9px] font-mono text-zinc-600">{Math.round(step.pct * 100)}%</span>
                                </div>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-xs font-black text-white">{calculateWarmup(step.pct)}kg</span>
                                    <span className="text-[10px] font-bold text-zinc-600">x {step.reps}</span>
                                </div>
                            </div>
                        ))}
                        <div className="mt-4 pt-3 border-t border-white/5 text-center">
                            <span className="text-[9px] font-black text-orange-500 animate-pulse tracking-widest uppercase">🔥 Target: {weight}kg</span>
                        </div>
                    </div>
                </div>
            </>
          )}

          <button 
            type="button"
            onClick={onToggleLock}
            className={`h-11 w-10 rounded-lg flex items-center justify-center transition-all active:scale-90 ${
                set.locked 
                ? 'bg-zinc-800 text-zinc-500 border border-white/5 hover:text-white' 
                : 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
            }`}
          >
            {set.locked ? '✎' : '✔'}
          </button>

          {showRemove && !set.locked && (
            <button type="button" onClick={onRemove} className="h-11 w-8 flex items-center justify-center text-zinc-600 hover:text-red-500 hover:bg-red-500/10 rounded-lg">
                ✕
            </button>
          )}
      </div>
    </div>
  )
}