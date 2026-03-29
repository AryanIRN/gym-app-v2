'use client'
import { useState, useEffect } from 'react'
import { THEME } from '@/lib/theme'

interface Props {
  initialWeight?: number
  onClose: () => void
}

export default function OneRepMaxCalculator({ initialWeight = 0, onClose }: Props) {
  // We gebruiken state voor gewicht, fallback naar 60 als er niks is
  const [weight, setWeight] = useState(initialWeight || 60)
  const [reps, setReps] = useState(5)
  const [orm, setOrm] = useState(0)

  // Epley Formule: w * (1 + r/30)
  useEffect(() => {
    // Voorkom NaN als gewicht leeg is
    const w = weight || 0
    
    if (reps === 1) {
      setOrm(w)
    } else {
      const result = w * (1 + reps / 30)
      setOrm(Math.round(result * 2) / 2) // Afronden op 0.5
    }
  }, [weight, reps])

  const percentages = [95, 90, 85, 80, 75, 70, 65, 60]

  return (
    // Border is nu Theme Aware
    <div className="bg-neutral-950 border border-primary/30 p-4 rounded-2xl shadow-2xl animate-in zoom-in-95 duration-200 relative">
      
      <div className="flex justify-between items-center mb-6 border-b border-white/5 pb-4">
        <h3 className="text-sm font-black text-white uppercase tracking-widest flex items-center gap-2">
          <span>🔮</span> Titan Orakel
        </h3>
        <button onClick={onClose} className="text-neutral-500 hover:text-white text-xs font-bold">✕ SLUITEN</button>
      </div>

      {/* INPUTS */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div>
          <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">Gewicht (kg)</label>
          <input 
            type="number" 
            value={weight || ''} 
            onFocus={(e) => e.target.select()} // Selecteer alles bij klik
            onChange={(e) => setWeight(parseFloat(e.target.value) || 0)}
            placeholder="0"
            // Focus Border is nu Theme Aware
            className={`${THEME.input} text-center font-black text-lg h-12 border-primary/20 focus:border-primary`}
          />
        </div>
        <div>
          <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">Reps</label>
          <div className="flex items-center h-12 bg-neutral-900 border border-white/10 rounded-xl px-2">
            <button onClick={() => setReps(Math.max(1, reps - 1))} className="w-8 h-8 flex items-center justify-center text-neutral-400 hover:text-white font-bold text-xl">-</button>
            <span className="flex-1 text-center font-black text-lg text-white">{reps}</span>
            <button onClick={() => setReps(Math.min(12, reps + 1))} className="w-8 h-8 flex items-center justify-center text-neutral-400 hover:text-white font-bold text-xl">+</button>
          </div>
        </div>
      </div>

      {/* BIG RESULT (THEME AWARE) */}
      <div className="text-center mb-8 bg-gradient-to-b from-primary/10 to-transparent p-4 rounded-2xl border border-primary/20">
        <p className="text-[9px] text-primary font-bold uppercase tracking-[0.2em] mb-1">Theoretische 1RM</p>
        <div className="text-5xl font-black text-white tracking-tighter drop-shadow-[0_0_15px_rgba(var(--primary),0.5)]">
          {orm}<span className="text-2xl text-neutral-500 ml-1">kg</span>
        </div>
      </div>

      {/* PERCENTAGES GRID */}
      <div className="space-y-2">
        <p className="text-[9px] text-neutral-600 font-bold uppercase tracking-widest pl-1">Trainingszones</p>
        <div className="grid grid-cols-4 gap-2">
          {percentages.map(pct => (
            <div key={pct} className="bg-neutral-900/50 border border-white/5 p-2 rounded-lg text-center">
              <span className="block text-[8px] text-neutral-500 font-bold">{pct}%</span>
              <span className="block text-xs font-black text-neutral-200">{Math.round((orm * (pct/100)) * 2) / 2}</span>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}