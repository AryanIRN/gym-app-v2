'use client'
import { useState, useEffect } from 'react'
import { THEME } from '@/lib/theme'

export function RestTimer() {
  const [seconds, setSeconds] = useState(0)
  const [totalSeconds, setTotalSeconds] = useState(0)
  const [isActive, setIsActive] = useState(false)

  useEffect(() => {
    let interval: any = null
    if (isActive && seconds > 0) {
      interval = setInterval(() => setSeconds(s => s - 1), 1000)
    } else if (seconds === 0 && isActive) {
      setIsActive(false)
    }
    return () => clearInterval(interval)
  }, [isActive, seconds])

  const start = (s: number) => {
    setSeconds(s)
    setTotalSeconds(s)
    setIsActive(true)
  }

  return (
    <div className={`${THEME.card} ${isActive ? 'bg-blue-600 border-blue-400' : THEME.surface} p-4 transition-all duration-500`}>
      <div className="flex justify-between items-center px-2">
        <div className="flex flex-col">
          <span className="text-[10px] font-black uppercase tracking-widest text-white/50">Rest Timer</span>
          <span className="text-4xl font-mono font-black text-white">
            {Math.floor(seconds / 60)}:{(seconds % 60).toString().padStart(2, '0')}
          </span>
        </div>
        <div className="flex gap-2">
          {seconds > 0 ? (
            <button type="button" onClick={() => setIsActive(!isActive)} className="bg-white/20 px-4 py-2 rounded-xl text-[10px] font-black uppercase">
              {isActive ? 'Pause' : 'Start'}
            </button>
          ) : (
            [60, 90, 120].map(t => (
              <button key={t} type="button" onClick={() => start(t)} className="bg-white/5 px-3 py-2 rounded-lg text-[10px] font-bold text-zinc-400">
                {t}s
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}