'use client'
import { useState, useEffect } from 'react'
import { THEME } from '@/lib/theme'

export function RestTimer() {
  const [seconds, setSeconds] = useState(0)
  const [isActive, setIsActive] = useState(false)

  useEffect(() => {
    let interval: any = null
    if (isActive && seconds > 0) {
      interval = setInterval(() => setSeconds(s => s - 1), 1000)
    } else if (seconds === 0 && isActive) {
      setIsActive(false)
      // Optioneel: voeg hier een geluidje toe als de timer afloopt
    }
    return () => clearInterval(interval)
  }, [isActive, seconds])

  const start = (s: number) => {
    setSeconds(s)
    setIsActive(true)
  }

  const stop = () => {
    setSeconds(0)
    setIsActive(false)
  }

  return (
    <div className={`${THEME.card} ${isActive ? 'bg-blue-600/20 border-blue-500/50' : THEME.surface} p-4 transition-all duration-500 border`}>
      <div className="flex justify-between items-center px-2">
        <div className="flex flex-col">
          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Rest Timer</span>
          <span className={`text-4xl font-mono font-black ${isActive ? 'text-blue-400' : 'text-white'}`}>
            {Math.floor(seconds / 60)}:{(seconds % 60).toString().padStart(2, '0')}
          </span>
        </div>

        <div className="flex flex-wrap justify-end gap-2 max-w-[200px]">
          {seconds > 0 ? (
            <>
              {/* PAUSE / START KNOP */}
              <button 
                type="button" 
                onClick={() => setIsActive(!isActive)} 
                className="bg-white/10 hover:bg-white/20 px-4 py-2 rounded-xl text-[10px] font-black uppercase text-white transition-colors"
              >
                {isActive ? 'Pause' : 'Start'}
              </button>
              
              {/* STOP (RESET) KNOP */}
              <button 
                type="button" 
                onClick={stop} 
                className="bg-red-500/20 hover:bg-red-500/40 border border-red-500/50 px-4 py-2 rounded-xl text-[10px] font-black uppercase text-red-500 transition-colors"
              >
                Stop
              </button>
            </>
          ) : (
            /* PRESETS */
            [120, 150, 180, 300].map(t => (
              <button 
                key={t} 
                type="button" 
                onClick={() => start(t)} 
                className="bg-white/5 hover:bg-blue-600/20 hover:text-blue-400 border border-white/5 px-3 py-2 rounded-lg text-[10px] font-bold text-zinc-400 transition-all"
              >
                {t >= 60 ? `${t / 60}m` : `${t}s`}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}