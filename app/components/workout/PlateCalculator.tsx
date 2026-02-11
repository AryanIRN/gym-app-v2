'use client'
import { useState } from 'react'
import { THEME } from '@/lib/theme'

export default function PlateCalculator({ targetWeight }: { targetWeight: number }) {
  const [isOpen, setIsOpen] = useState(false)
  const [useBarbell, setUseBarbell] = useState(true)

  const BAR_WEIGHT = 20
  const PLATES = [20, 10, 5, 2.5, 1.25]
  
  const calculate = (weight: number, isBarbell: boolean) => {
    const effectiveWeight = isBarbell ? (weight - BAR_WEIGHT) : weight
    if (effectiveWeight <= 0) return []
    
    let remainder = effectiveWeight / 2
    const result: number[] = []

    PLATES.forEach(plate => {
      while (remainder >= plate - 0.01) { 
        result.push(plate)
        remainder -= plate
      }
    })
    return result
  }

  const platesNeeded = calculate(targetWeight, useBarbell)
  const weightPerSide = useBarbell ? (targetWeight - BAR_WEIGHT) / 2 : targetWeight / 2

  return (
    <>
      {/* TRIGGER KNOP: Aangepast voor RECHTS uitlijning */}
      <button 
        type="button" 
        onClick={() => setIsOpen(true)}
        // rounded-r-lg zorgt dat hij rechts mooi rond is
        // border-l zorgt voor een scheidingslijntje met de input
        className="w-10 h-full bg-blue-600/10 hover:bg-blue-600/20 text-blue-500 flex items-center justify-center border-l border-blue-500/20 transition-colors rounded-r-lg"
      >
        <span className="text-sm">🧮</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={() => setIsOpen(false)}>
          <div className={`${THEME.card} ${THEME.surface} max-w-sm w-full p-6 space-y-4 relative border border-white/10 shadow-2xl`} onClick={e => e.stopPropagation()}>
            
            <div className="flex flex-col items-center gap-4">
              <div className="text-center space-y-1">
                <h3 className="text-4xl font-black text-white tracking-tighter">{targetWeight}<span className="text-lg text-zinc-500">kg</span></h3>
                <p className="text-blue-400 text-[10px] uppercase tracking-[0.2em] font-bold">Plate Loader</p>
              </div>

              <div className="flex bg-black/40 p-1 rounded-lg border border-white/10">
                <button 
                  type="button"
                  onClick={() => setUseBarbell(true)}
                  className={`px-4 py-2 rounded-md text-[10px] font-black uppercase tracking-wider transition-all ${useBarbell ? 'bg-blue-600 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  Barbell (20kg)
                </button>
                <button 
                  type="button"
                  onClick={() => setUseBarbell(false)}
                  className={`px-4 py-2 rounded-md text-[10px] font-black uppercase tracking-wider transition-all ${!useBarbell ? 'bg-blue-600 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}
                >
                  Machine (0kg)
                </button>
              </div>
            </div>

            <div className="bg-zinc-900/50 rounded-xl p-4 border border-white/5 overflow-x-auto mt-2">
              <div className="flex items-center justify-center min-w-max h-32 relative">
                {useBarbell ? <div className="w-6 h-6 bg-zinc-500 rounded-l-sm shadow-inner" /> : <div className="w-2 h-12 bg-zinc-700 rounded-sm" />}
                <div className="h-4 w-12 bg-zinc-600" />
                
                {platesNeeded.length > 0 ? platesNeeded.map((p, i) => {
                  let h = 'h-24'; let color = 'bg-blue-600'; let textColor = 'text-white'; let width = 'w-8';
                  if (p === 20) { h = 'h-28'; color = 'bg-blue-600'; }
                  if (p === 10) { h = 'h-20'; color = 'bg-green-600'; }
                  if (p === 5)  { h = 'h-16'; color = 'bg-white'; textColor='text-black'; }
                  if (p === 2.5){ h = 'h-12'; color = 'bg-zinc-400'; textColor='text-black'; width='w-6'; }
                  if (p === 1.25){ h = 'h-10'; color = 'bg-zinc-600'; width='w-5'; }
                  return (
                    <div key={i} className={`${width} ${h} ${color} mx-[1px] rounded-[2px] border-r border-black/20 shadow-lg flex flex-col items-center justify-center relative`}>
                      <span className={`text-[9px] font-black ${textColor} -rotate-90 whitespace-nowrap`}>{p}</span>
                    </div>
                  )
                }) : (
                  <span className="text-zinc-600 text-xs italic ml-2">Geen schijven nodig</span>
                )}
                <div className="w-4 h-8 bg-zinc-300 rounded-sm ml-1 shadow-lg" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <div className="bg-blue-500/10 p-3 rounded-xl text-center border border-blue-500/20">
                    <span className="block text-[9px] text-blue-300 uppercase font-bold tracking-wider">Per Kant</span>
                    <span className="text-white font-mono font-bold text-2xl">{weightPerSide}<span className="text-sm text-blue-400">kg</span></span>
                </div>
                <div className="bg-white/5 p-3 rounded-xl text-center border border-white/5">
                    <span className="block text-[9px] text-zinc-500 uppercase font-bold tracking-wider">Totaal</span>
                    <span className="text-white font-mono font-bold text-xl">{targetWeight}<span className="text-xs">kg</span></span>
                </div>
            </div>

            <button type="button" onClick={() => setIsOpen(false)} className="w-full py-4 bg-zinc-100 text-black rounded-xl text-xs font-black uppercase tracking-widest hover:bg-white transition-colors">Sluiten</button>
          </div>
        </div>
      )}
    </>
  )
}