'use client'
import { useState } from 'react'
import { THEME } from '@/lib/theme'
import { Reorder, useDragControls } from 'framer-motion'

interface SetRowProps {
  index: number
  set: { id: string; gewicht: number | string; reps: number | string; type?: string; locked: boolean }
  ghost: { gewicht: number; reps: number } | null
  onChange: (data: { id: string; gewicht: number | string; reps: number | string; type?: string; locked: boolean }) => void
  onRemove: () => void
  onToggleLock: () => void
  showRemove: boolean
}

export function SetRow({ index, set, ghost, onChange, onRemove, onToggleLock, showRemove }: SetRowProps) {
  const [showTypeMenu, setShowTypeMenu] = useState(false)
  const controls = useDragControls()

  const numWeight = typeof set.gewicht === 'string' ? parseFloat(set.gewicht) || 0 : set.gewicht
  const numReps = typeof set.reps === 'string' ? parseFloat(set.reps) || 0 : set.reps

  // LIVE 1RM (alleen voor working sets)
  const estimated1RM = (numWeight > 0 && numReps > 1 && set.type !== 'warmup') 
    ? Math.round(numWeight * (1 + numReps / 30)) 
    : null

  const setType = (t: string | undefined) => {
    onChange({ ...set, type: t })
    setShowTypeMenu(false)
  }

  // --- STYLING ---
  let typeLabel = `${index + 1}`
  let typeColor = "text-zinc-500 font-mono"
  let borderColor = "border-transparent hover:border-white/10"
  
  if (set.type === 'warmup') {
      typeLabel = 'W'; typeColor = "text-amber-500 font-black"; borderColor = "border-amber-500/20 bg-amber-500/5";
  } else if (set.type === 'backoff') {
      typeLabel = 'B'; typeColor = "text-blue-400 font-black"; borderColor = "border-blue-500/20 bg-blue-500/5";
  } else if (set.type === 'dropset') {
      typeLabel = 'D'; typeColor = "text-purple-400 font-black"; borderColor = "border-purple-500/20 bg-purple-500/5";
  } else if (set.type === 'pr') {
      typeLabel = 'PR'; typeColor = "text-yellow-400 font-black"; borderColor = "border-yellow-500/30 bg-yellow-500/10 shadow-[0_0_10px_rgba(250,204,21,0.2)]";
  }

  const inputStyle = set.locked 
    ? "text-green-500 border-green-500/20 bg-green-500/5" 
    : "border-white/10 text-white focus:border-blue-500 placeholder:text-zinc-700"

  const handleWeightChange = (val: string) => {
    if (val === '') onChange({ ...set, gewicht: '' })
    else { const parsed = parseFloat(val); onChange({ ...set, gewicht: isNaN(parsed) ? '' : parsed }) }
  }

  const handleRepsChange = (val: string) => {
    if (val === '') onChange({ ...set, reps: '' })
    else { const parsed = parseFloat(val); onChange({ ...set, reps: isNaN(parsed) ? '' : parsed }) }
  }

  return (
    <Reorder.Item value={set} id={set.id} dragListener={false} dragControls={controls} className="relative z-0">
        <div className={`w-full flex gap-1.5 items-center animate-in slide-in-from-left-2 duration-300 ${showTypeMenu ? 'z-50' : 'z-0'}`}>
        
        {/* GRIP */}
        <div className="text-zinc-600 cursor-grab active:cursor-grabbing p-2 touch-none" onPointerDown={(e) => controls.start(e)}>
            <svg width="6" height="10" viewBox="0 0 6 10" fill="currentColor" xmlns="http://www.w3.org/2000/svg" className="opacity-50">
                <circle cx="1" cy="1" r="1" /><circle cx="1" cy="5" r="1" /><circle cx="1" cy="9" r="1" /><circle cx="5" cy="1" r="1" /><circle cx="5" cy="5" r="1" /><circle cx="5" cy="9" r="1" />
            </svg>
        </div>

        {/* TYPE MENU */}
        <div className="relative shrink-0">
            <button type="button" disabled={set.locked} onClick={() => setShowTypeMenu(!showTypeMenu)}
                className={`w-8 h-11 flex items-center justify-center text-[10px] rounded-lg border ${borderColor} ${typeColor} ${set.locked ? 'opacity-50' : 'opacity-100'}`}
            >
                {typeLabel}
            </button>
            
            {showTypeMenu && !set.locked && (
            <>
                <div className="fixed inset-0 z-40" onClick={() => setShowTypeMenu(false)} />
                <div className="absolute left-0 top-12 z-50 flex flex-col gap-1 bg-zinc-900 border border-white/10 p-1.5 rounded-xl shadow-2xl min-w-[140px] animate-in zoom-in-95 duration-100">
                    <button type="button" onClick={() => setType(undefined)} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left"><span className="w-5 h-5 flex items-center justify-center rounded bg-zinc-800 text-zinc-400 text-[9px] font-bold">#{index+1}</span><span className="text-[10px] font-bold text-zinc-300">Working Set</span></button>
                    <button type="button" onClick={() => setType('pr')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left bg-yellow-500/5 mb-1"><span className="w-5 h-5 flex items-center justify-center rounded bg-yellow-500/10 text-yellow-500 text-[9px] font-bold border border-yellow-500/20">★</span><span className="text-[10px] font-bold text-yellow-500 uppercase tracking-wider">PR Attempt</span></button>
                    <div className="h-px bg-white/5 my-0.5" />
                    <button type="button" onClick={() => setType('warmup')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left"><span className="w-5 h-5 flex items-center justify-center rounded bg-amber-500/10 text-amber-500 text-[9px] font-bold border border-amber-500/20">W</span><span className="text-[10px] font-bold text-amber-500">Warm-up</span></button>
                    <button type="button" onClick={() => setType('backoff')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left"><span className="w-5 h-5 flex items-center justify-center rounded bg-blue-500/10 text-blue-400 text-[9px] font-bold border border-blue-500/20">B</span><span className="text-[10px] font-bold text-blue-400">Back-off</span></button>
                    <button type="button" onClick={() => setType('dropset')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left"><span className="w-5 h-5 flex items-center justify-center rounded bg-purple-500/10 text-purple-400 text-[9px] font-bold border border-purple-500/20">D</span><span className="text-[10px] font-bold text-purple-400">Drop Set</span></button>
                </div>
            </>
            )}
        </div>
        
        {/* GEWICHT INPUT */}
        <div className="relative flex-1 min-w-[70px] group/input">
            <input type="number" placeholder={ghost?.gewicht ? `${ghost.gewicht}` : "KG"} value={set.gewicht} onChange={e => handleWeightChange(e.target.value)} disabled={set.locked} className={`${THEME.input} h-11 text-center font-black pr-8 w-full ${inputStyle}`} />
            {estimated1RM && !set.locked && (
                <div className="absolute -top-2 right-1 bg-blue-600 text-white text-[7px] font-black px-1.5 py-0.5 rounded shadow-lg animate-in zoom-in-50 duration-200 pointer-events-none">
                    1RM: {estimated1RM}
                </div>
            )}
        </div>

        {/* REPS INPUT */}
        <div className="relative flex-1 min-w-[70px]">
            <input type="number" placeholder={ghost?.reps ? `${ghost.reps}` : "Reps"} value={set.reps} onChange={e => handleRepsChange(e.target.value)} disabled={set.locked} className={`${THEME.input} h-11 text-center font-black w-full ${inputStyle}`} />
        </div>
        
        {/* ACTIONS (Cleaned up: only Checkmark & Remove) */}
        <div className="flex gap-1 shrink-0">
            <button type="button" onClick={onToggleLock} className={`h-11 w-10 rounded-lg flex items-center justify-center transition-all ${set.locked ? 'bg-zinc-800 text-zinc-500 border border-white/5 hover:text-white' : 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'}`}>{set.locked ? '✎' : '✔'}</button>
            {showRemove && !set.locked && (<button type="button" onClick={onRemove} className="h-11 w-8 flex items-center justify-center text-zinc-600 hover:text-red-500 hover:bg-red-500/10 rounded-lg">✕</button>)}
        </div>
        </div>
    </Reorder.Item>
  )
}