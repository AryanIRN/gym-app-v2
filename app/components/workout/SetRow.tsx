import { useState } from 'react'
import { THEME } from '@/lib/theme'
import PlateCalculator from './PlateCalculator'

interface SetRowProps {
  index: number
  set: { gewicht: number; reps: number }
  ghost: { gewicht: number; reps: number } | null
  onChange: (data: { gewicht: number; reps: number }) => void
  onRemove: () => void
  showRemove: boolean
}

export function SetRow({ index, set, ghost, onChange, onRemove, showRemove }: SetRowProps) {
  const [showMatrix, setShowMatrix] = useState(false)

  const weight = set.gewicht || (ghost?.gewicht || 0)
  const reps = set.reps || (ghost?.reps || 0)
  
  const oneRM = weight > 0 && reps > 0 
    ? (reps === 1 ? weight : Math.round(weight * (1 + reps / 30))) 
    : 0

  return (
    <div className="flex gap-2 items-center animate-in slide-in-from-left-2 duration-300 relative z-0">
      <span className="w-6 text-[10px] font-mono text-zinc-600 text-right shrink-0">#{index + 1}</span>
      
      {/* GEWICHT INPUT */}
      <div className="relative">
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
          // pr-10 toegevoegd zodat tekst niet onder de calculator komt
          className={THEME.input + " py-3 text-center placeholder:text-zinc-600 font-bold pr-10"} 
        />
        
        {/* CALCULATOR: Nu aan de rechterkant (achter de kilos) */}
        {set.gewicht > 20 && (
          <div className="absolute right-0 top-0 bottom-0 z-10">
            <PlateCalculator targetWeight={set.gewicht} />
          </div>
        )}
      </div>
      
      {/* REPS INPUT */}
      <input 
        type="number" 
        step="any"
        inputMode="decimal"
        placeholder={ghost?.reps ? `${ghost.reps}` : "REPS"} 
        value={set.reps || ''}
        onChange={e => onChange({ ...set, reps: parseFloat(e.target.value) })}
        className={THEME.input + " py-3 text-center placeholder:text-zinc-600 font-bold"} 
      />

      {/* 1RM WEERGAVE (Power Matrix) */}
      <div className="relative">
        <button 
          type="button"
          onClick={() => setShowMatrix(!showMatrix)}
          className="w-10 flex flex-col items-center justify-center shrink-0 hover:bg-white/5 rounded transition-colors py-1 cursor-pointer"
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
            <div className="absolute right-0 top-10 z-50 bg-zinc-900 border border-amber-500/20 shadow-2xl rounded-xl p-3 w-40 animate-in zoom-in-95 fade-in duration-200">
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
      
      {showRemove && (
        <button type="button" onClick={onRemove} className="h-10 w-8 flex items-center justify-center text-zinc-600 hover:text-red-500 hover:bg-red-500/10 rounded-lg">
          ✕
        </button>
      )}
    </div>
  )
}