'use client'
import { useRef } from 'react'
import { THEME } from '@/lib/theme'
import { toPng } from 'html-to-image'

interface PRCardProps {
  exercise: string
  weight: number
  reps: number
  date: string
  onClose: () => void
}

export default function PRCard({ exercise, weight, reps, date, onClose }: PRCardProps) {
  const cardRef = useRef<HTMLDivElement>(null)

  const downloadImage = async () => {
    if (cardRef.current === null) return
    
    const dataUrl = await toPng(cardRef.current, { cacheBust: true })
    const link = document.createElement('a')
    link.download = `TITAN-PR-${exercise}.png`
    link.href = dataUrl
    link.click()
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/95 p-4 animate-in fade-in duration-300">
      <div className="max-w-sm w-full space-y-6">
        
        {/* DE KAART DIE GE-EXPORT WORDT */}
        <div 
          ref={cardRef}
          className="aspect-[4/5] bg-neutral-950 border-4 border-amber-500/50 rounded-3xl p-8 flex flex-col justify-between relative overflow-hidden shadow-[0_0_50px_rgba(245,158,11,0.2)]"
        >
          {/* Decoratie op achtergrond */}
          <div className="absolute top-[-10%] right-[-10%] w-64 h-64 bg-amber-500/10 blur-[80px] rounded-full" />
          <div className="absolute bottom-[-10%] left-[-10%] w-64 h-64 bg-blue-600/10 blur-[80px] rounded-full" />

          <div className="relative z-10 flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <div className="w-1 h-4 bg-amber-500 rounded-full" />
                <span className="text-[10px] font-black tracking-[0.3em] text-amber-500 uppercase">New Record</span>
              </div>
              <h2 className="text-3xl font-black text-white leading-tight uppercase italic">{exercise}</h2>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-mono text-neutral-500">{date}</span>
            </div>
          </div>

          <div className="relative z-10 text-center py-10">
            <span className="text-[120px] leading-none font-black text-white italic tracking-tighter drop-shadow-2xl">
              {weight}
            </span>
            <span className="text-4xl font-black text-amber-500 italic ml-2 tracking-tighter">KG</span>
            <div className="mt-2 inline-block bg-white text-black px-4 py-1 rounded-full font-black text-sm skew-x-[-10deg]">
               {reps} REPS
            </div>
          </div>

          <div className="relative z-10 flex justify-between items-end">
            <div className="flex items-center gap-2">
              <div className="w-2 h-6 bg-blue-600 rounded-full" />
              <span className="text-xl font-black tracking-tighter text-white">TITAN</span>
            </div>
            <span className="text-[10px] font-bold text-neutral-600 uppercase tracking-widest">Personal Record Breaking Data</span>
          </div>
        </div>

        {/* CONTROLS (Niet op de foto) */}
        <div className="flex gap-3">
          <button 
            onClick={onClose}
            className="flex-1 py-4 bg-neutral-900 text-neutral-400 rounded-2xl font-black text-xs uppercase tracking-widest border border-white/5"
          >
            Sluiten
          </button>
          <button 
            onClick={downloadImage}
            className="flex-[2] py-4 bg-amber-500 text-black rounded-2xl font-black text-xs uppercase tracking-widest shadow-[0_0_20px_rgba(245,158,11,0.4)] active:scale-95 transition-all"
          >
            Download & Flex 📸
          </button>
        </div>
      </div>
    </div>
  )
}