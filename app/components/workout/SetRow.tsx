import { useState } from 'react'
import { THEME } from '@/lib/theme'
import PlateCalculator from './PlateCalculator'

interface SetRowProps {
  index: number
  set: { gewicht: number; reps: number; type?: string }
  ghost: { gewicht: number; reps: number } | null
  onChange: (data: { gewicht: number; reps: number; type?: string }) => void
  onRemove: () => void
  showRemove: boolean
}

export function SetRow({ index, set, ghost, onChange, onRemove, showRemove }: SetRowProps) {
  const [showMatrix, setShowMatrix] = useState(false)
  const [showTypeMenu, setShowTypeMenu] = useState(false)

  const weight = set.gewicht || (ghost?.gewicht || 0)
  const reps = set.reps || (ghost?.reps || 0)
  
  const oneRM = weight > 0 && reps > 0 
    ? (reps === 1 ? weight : Math.round(weight * (1 + reps / 30))) 
    : 0

  const setType = (t: string | undefined) => {
    onChange({ ...set, type: t })
    setShowTypeMenu(false)
  }

  // Visuele helpers voor de knoppen
  let typeLabel = `${index + 1}`
  let typeColor = "text-zinc-500 font-mono"
  let borderColor = "border-transparent hover:border-white/10"
  
  // NIEUW: We halen rowOpacity weg bij de container en gebruiken het alleen voor de inputs
  const inputOpacity = set.type === 'warmup' ? "opacity-40" : "opacity-100"

  if (set.type === 'warmup') {
      typeLabel = 'W'
      typeColor = "text-amber-500 font-black"
      borderColor = "border-amber-500/20 bg-amber-500/5"
  } else if (set.type === 'backoff') {
      typeLabel = 'B'
      typeColor = "text-blue-400 font-black"
      borderColor = "border-blue-500/20 bg-blue-500/5"
  } else if (set.type === 'dropset') {
      typeLabel = 'D'
      typeColor = "text-purple-400 font-black"
      borderColor = "border-purple-500/20 bg-purple-500/5"
  }

  return (
    /* Z-index fix: als menu open is, moet deze rij bovenop liggen */
    <div className={`w-full flex gap-1.5 items-center animate-in slide-in-from-left-2 duration-300 relative ${showTypeMenu || showMatrix ? 'z-50' : 'z-0'}`}>
      
      {/* 1. TYPE SELECTOR - Altijd 100% zichtbaar */}
      <div className="relative shrink-0">
        <button 
            type="button"
            onClick={() => setShowTypeMenu(!showTypeMenu)}
            className={`w-8 h-11 flex items-center justify-center text-[10px] transition-all active:scale-95 cursor-pointer select-none rounded-lg border ${borderColor} ${typeColor} opacity-100`}
        >
            {typeLabel}
        </button>

        {showTypeMenu && (
            <>
                <div className="fixed inset-0 z-40" onClick={() => setShowTypeMenu(false)} />
                <div className="absolute left-0 top-12 z-50 flex flex-col gap-1 bg-zinc-900 border border-white/10 p-1.5 rounded-xl shadow-2xl min-w-[130px] animate-in zoom-in-95 duration-100">
                    <button type="button" onClick={() => setType(undefined)} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left">
                        <span className="w-5 h-5 flex items-center justify-center rounded bg-zinc-800 text-zinc-400 text-[9px] font-bold">#{index+1}</span>
                        <span className="text-[10px] font-bold text-zinc-300">Working Set</span>
                    </button>
                    <button type="button" onClick={() => setType('warmup')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left">
                        <span className="w-5 h-5 flex items-center justify-center rounded bg-amber-500/10 text-amber-500 text-[9px] font-bold border border-amber-500/20">W</span>
                        <span className="text-[10px] font-bold text-amber-500">Warm-up</span>
                    </button>
                    <button type="button" onClick={() => setType('backoff')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left">
                        <span className="w-5 h-5 flex items-center justify-center rounded bg-blue-500/10 text-blue-400 text-[9px] font-bold border border-blue-500/20">B</span>
                        <span className="text-[10px] font-bold text-blue-400">Back-off Set</span>
                    </button>
                    <button type="button" onClick={() => setType('dropset')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left">
                        <span className="w-5 h-5 flex items-center justify-center rounded bg-purple-500/10 text-purple-400 text-[9px] font-bold border border-purple-500/20">D</span>
                        <span className="text-[10px] font-bold text-purple-400">Drop Set</span>
                    </button>
                </div>
            </>
        )}
      </div>
      
      {/* 2. GEWICHT INPUT - Hier passen we de opacity toe */}
      <div className={`relative flex-1 min-w-[70px] transition-opacity ${inputOpacity}`}>
        <input 
          type="number" 
          step="any"
          inputMode="decimal"
          placeholder={ghost?.gewicht ? `${ghost.gewicht}` : "KG"} 
          value={set.gewicht || ''}
          onChange={e => {
            const val = e.target.value.replace(',', '.')
            onChange({ ...set, gewicht: parseFloat(val) })
          }}
          className={THEME.input + " h-11 py-0 text-center placeholder:text-zinc-600 font-bold pr-10 w-full"} 
        />
        
        <div className="absolute right-0 top-0 bottom-0 z-10">
          <PlateCalculator targetWeight={weight} />
        </div>
      </div>
      
      {/* 3. REPS INPUT - Ook hier de opacity */}
      <div className={`relative flex-1 min-w-[70px] transition-opacity ${inputOpacity}`}>
        <input
          type="number" 
          inputMode="numeric"
          placeholder={ghost?.reps ? `${ghost.reps}` : "Reps"} 
          value={set.reps || ''}
          onChange={e => onChange({ ...set, reps: parseInt(e.target.value) || 0 })}
          className={THEME.input + " h-11 py-0 text-center placeholder:text-zinc-600 font-bold w-full"} 
        />
      </div>
      
      {/* 4. 1RM - Altijd 100% zichtbaar */}
      <div className="relative shrink-0 opacity-100">
        <button 
          type="button"
          onClick={() => setShowMatrix(!showMatrix)}
          className="w-10 h-11 flex flex-col items-center justify-center hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
        >
          {oneRM > 0 ? (
            <>
              <span className="text-[10px] font-black text-amber-500 leading-none">{oneRM}</span>
              <span className="text-[7px] font-bold text-zinc-600 leading-none uppercase">1RM</span>
            </>
          ) : <span className="text-[10px] text-zinc-800">-</span>}
        </button>

        {showMatrix && oneRM > 0 && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowMatrix(false)} />
            <div className="absolute right-0 top-12 z-50 bg-zinc-900 border border-amber-500/20 shadow-2xl rounded-xl p-3 w-44 animate-in zoom-in-95 fade-in duration-200">
              <div className="text-center mb-2 pb-2 border-b border-white/5">
                 <h4 className="text-[9px] font-black text-amber-500 uppercase tracking-widest">Power Zones</h4>
                 <p className="text-[9px] text-zinc-500">Based on {oneRM}kg</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-white/5 rounded p-1.5 text-center"><span className="block text-[8px] text-zinc-500 font-bold">95%</span><span className="text-xs font-mono font-bold text-white">{Math.round(oneRM * 0.95)}</span></div>
                <div className="bg-white/5 rounded p-1.5 text-center"><span className="block text-[8px] text-zinc-500 font-bold">85%</span><span className="text-xs font-mono font-bold text-white">{Math.round(oneRM * 0.85)}</span></div>
                <div className="bg-blue-500/5 rounded p-1.5 text-center border border-blue-500/20"><span className="block text-[8px] text-blue-400 font-bold">80%</span><span className="text-xs font-mono font-bold text-blue-100">{Math.round(oneRM * 0.80)}</span></div>
                <div className="bg-white/5 rounded p-1.5 text-center"><span className="block text-[8px] text-zinc-500 font-bold">70%</span><span className="text-xs font-mono font-bold text-white">{Math.round(oneRM * 0.70)}</span></div>
                <div className="col-span-2 bg-white/5 rounded p-1.5 text-center mt-1"><span className="block text-[8px] text-zinc-600 font-bold uppercase">Warm-up (50%)</span><span className="text-xs font-mono font-bold text-zinc-400">{Math.round(oneRM * 0.50)}</span></div>
              </div>
            </div>
          </>
        )}
      </div>
      
      {/* 5. REMOVE - Altijd 100% zichtbaar */}
      {showRemove && (
        <button type="button" onClick={onRemove} className="h-11 w-8 flex items-center justify-center text-zinc-600 hover:text-red-500 hover:bg-red-500/10 rounded-lg shrink-0 opacity-100">
          ✕
        </button>
      )}
    </div>
  )
}