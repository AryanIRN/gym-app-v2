'use client'
import { useState } from 'react'
import { THEME } from '@/lib/theme'
import PlateCalculator from './PlateCalculator'
import { Reorder, useDragControls } from 'framer-motion'

interface SetRowProps {
  index: number
  // HIER: We staan nu ook strings toe (voor lege velden)
  set: { id: string; gewicht: number | string; reps: number | string; type?: string; locked: boolean }
  ghost: { gewicht: number; reps: number } | null
  onChange: (data: { id: string; gewicht: number | string; reps: number | string; type?: string; locked: boolean }) => void
  onRemove: () => void
  onToggleLock: () => void
  showRemove: boolean
}

export function SetRow({ index, set, ghost, onChange, onRemove, onToggleLock, showRemove }: SetRowProps) {
  const [showWarmup, setShowWarmup] = useState(false)
  const [showTypeMenu, setShowTypeMenu] = useState(false)
  const controls = useDragControls()

  // Helper om er altijd een getal van te maken voor berekeningen
  const numWeight = typeof set.gewicht === 'string' ? parseFloat(set.gewicht) || 0 : set.gewicht
  
  const calculateWarmup = (pct: number) => Math.round((numWeight * pct) / 2.5) * 2.5
  
  const warmupSteps = [
    { label: 'Flow',    pct: 0.40,  reps: 10, color: 'text-zinc-500' },
    { label: 'Prep',    pct: 0.60,  reps: 5,  color: 'text-blue-400' },
    { label: 'Ramp',    pct: 0.75,  reps: 3,  color: 'text-indigo-400' },
    { label: 'Heavy',   pct: 0.85,  reps: 1,  color: 'text-amber-500' },
    { label: 'Acclimat', pct: 0.925, reps: 1,  color: 'text-orange-500' },
  ]

  const setType = (t: string | undefined) => {
    onChange({ ...set, type: t })
    setShowTypeMenu(false)
  }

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

  // Nieuwe handlers: sta toe dat het veld leeg is (string), of een getal
  const handleWeightChange = (val: string) => {
    if (val === '') {
        onChange({ ...set, gewicht: '' })
    } else {
        const parsed = parseFloat(val)
        onChange({ ...set, gewicht: isNaN(parsed) ? '' : parsed })
    }
  }

  const handleRepsChange = (val: string) => {
    if (val === '') {
        onChange({ ...set, reps: '' })
    } else {
        const parsed = parseFloat(val)
        onChange({ ...set, reps: isNaN(parsed) ? '' : parsed })
    }
  }

  return (
    <Reorder.Item 
        value={set} 
        id={set.id}
        dragListener={false} 
        dragControls={controls}
        className="relative z-0"
    >
        <div className={`w-full flex gap-1.5 items-center animate-in slide-in-from-left-2 duration-300 ${showTypeMenu || showWarmup ? 'z-50' : 'z-0'}`}>
        
        {/* GRIP */}
        <div 
            className="text-zinc-600 cursor-grab active:cursor-grabbing p-2 touch-none"
            onPointerDown={(e) => controls.start(e)} 
        >
            <svg width="6" height="10" viewBox="0 0 6 10" fill="currentColor" xmlns="http://www.w3.org/2000/svg" className="opacity-50">
                <circle cx="1" cy="1" r="1" />
                <circle cx="1" cy="5" r="1" />
                <circle cx="1" cy="9" r="1" />
                <circle cx="5" cy="1" r="1" />
                <circle cx="5" cy="5" r="1" />
                <circle cx="5" cy="9" r="1" />
            </svg>
        </div>

        {/* TYPE */}
        <div className="relative shrink-0">
            <button 
                type="button"
                disabled={set.locked}
                onClick={() => setShowTypeMenu(!showTypeMenu)}
                className={`w-8 h-11 flex items-center justify-center text-[10px] rounded-lg border ${borderColor} ${typeColor} ${set.locked ? 'opacity-50' : 'opacity-100'}`}
            >
                {typeLabel}
            </button>
            {/* ... Menu ... */}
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
        
        {/* GEWICHT INPUT */}
        <div className="relative flex-1 min-w-[70px]">
            <input 
            type="number" 
            placeholder={ghost?.gewicht ? `${ghost.gewicht}` : "KG"} 
            // FIX: We geven de waarde direct door (kan 0 of '' zijn)
            value={set.gewicht}
            onChange={e => handleWeightChange(e.target.value)}
            disabled={set.locked}
            className={`${THEME.input} h-11 text-center font-black pr-8 w-full ${inputStyle}`} 
            />
            {/* Toon calculator alleen als er een geldig getal > 20 is */}
            {!set.locked && typeof set.gewicht === 'number' && set.gewicht >= 20 && (
                <div className="absolute right-0 top-0 bottom-0 z-10">
                    <PlateCalculator targetWeight={set.gewicht} />
                </div>
            )}
        </div>
        
        {/* REPS INPUT */}
        <div className="relative flex-1 min-w-[70px]">
            <input
            type="number" 
            placeholder={ghost?.reps ? `${ghost.reps}` : "Reps"} 
            value={set.reps}
            onChange={e => handleRepsChange(e.target.value)}
            disabled={set.locked}
            className={`${THEME.input} h-11 text-center font-black w-full ${inputStyle}`} 
            />
        </div>
        
        {/* ACTIONS */}
        <div className="flex gap-1 shrink-0">
            {!set.locked && (
                <button 
                    type="button"
                    onClick={() => setShowWarmup(!showWarmup)}
                    className={`w-10 h-11 flex flex-col items-center justify-center rounded-lg transition-all active:scale-95 ${numWeight > 0 ? 'bg-orange-500/10 border border-orange-500/20' : 'opacity-20'}`}
                >
                    <span className="text-[10px]">🚀</span>
                    <span className="text-[6px] font-black text-orange-500 uppercase">Warmup</span>
                </button>
            )}

            {showWarmup && numWeight > 0 && (
            <>
                {/* POPUP LOGICA (Ongewijzigd) */}
                <div className="fixed inset-0 z-40" onClick={() => setShowWarmup(false)} />
                <div className="absolute right-0 top-12 z-50 bg-zinc-950 border border-orange-500/30 shadow-2xl rounded-2xl p-4 w-60 animate-in zoom-in-95">
                    <div className="text-center mb-3 pb-2 border-b border-white/5">
                        <h4 className="text-[9px] font-black text-orange-500 uppercase tracking-widest">Titan CNS Protocol</h4>
                    </div>
                    <div className="space-y-3">
                        {warmupSteps.map((step, i) => (
                            <div key={i} className="flex justify-between items-center group">
                                <div className="flex flex-col">
                                    <span className={`text-[7px] font-black uppercase ${step.color}`}>{step.label}</span>
                                    <span className="text-[9px] font-mono text-zinc-600">{Math.round(step.pct * 100)}%</span>
                                </div>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-xs font-black text-white">{calculateWarmup(step.pct)}kg</span>
                                    <span className="text-[10px] font-bold text-zinc-600">x {step.reps}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </>
            )}

            <button 
                type="button"
                onClick={onToggleLock}
                className={`h-11 w-10 rounded-lg flex items-center justify-center transition-all ${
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
    </Reorder.Item>
  )
}