'use client'
import { useState, useEffect, useRef } from 'react'

export default function RestTimer() {
  const [seconds, setSeconds] = useState(0)
  const [isActive, setIsActive] = useState(false)
  const endTimeRef = useRef<number | null>(null)

  // Geluidje voor als de timer afgaat
  const playBeep = () => {
    const context = new AudioContext()
    const osc = context.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, context.currentTime)
    osc.connect(context.destination)
    osc.start()
    osc.stop(context.currentTime + 0.5)
  }

  const startTimer = (secs: number) => {
    const now = Date.now()
    const endTime = now + (secs * 1000)
    endTimeRef.current = endTime
    setSeconds(secs)
    setIsActive(true)

    // LOCKSCREEN HACK: Zorgt dat timer zichtbaar is op lockscreen
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `RUST: ${secs}s`,
        artist: 'TITAN CORE',
        album: 'Recovery Protocol',
        artwork: [{ src: 'https://cdn-icons-png.flaticon.com/512/3652/3652191.png', sizes: '512x512', type: 'image/png' }]
      })
    }
  }

  useEffect(() => {
    let interval: any

    if (isActive && endTimeRef.current) {
      interval = setInterval(() => {
        const now = Date.now()
        const remaining = Math.round((endTimeRef.current! - now) / 1000)

        if (remaining <= 0) {
          setSeconds(0)
          setIsActive(false)
          playBeep()
          if ('mediaSession' in navigator) navigator.mediaSession.metadata = null
          clearInterval(interval)
        } else {
          setSeconds(remaining)
          // Update lockscreen tekst
          if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
              title: `NOG ${remaining}s TOT VOLGENDE SET`,
              artist: 'TITAN CORE'
            })
          }
        }
      }, 500)
    }

    return () => clearInterval(interval)
  }, [isActive])

  if (!isActive && seconds === 0) {
    return (
      <div className="flex gap-2 mb-6">
        {[60, 90, 120, 180].map((t) => (
          <button 
            key={t}
            type="button" // Belangrijk: voorkomt dat hij het formulier submit
            onClick={() => startTimer(t)}
            className="flex-1 py-4 bg-zinc-900 border border-white/5 rounded-2xl text-[10px] font-black text-zinc-500 hover:text-blue-500 hover:border-blue-500/20 transition-all active:scale-95"
          >
            {t < 60 ? `${t}s` : `${t/60}m`}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div 
      onClick={() => { setIsActive(false); setSeconds(0); }}
      className="mb-6 p-5 bg-blue-600 rounded-3xl flex items-center justify-between animate-pulse cursor-pointer shadow-lg shadow-blue-500/20"
    >
      <div className="flex items-center gap-3">
        <div className="w-2 h-2 bg-white rounded-full animate-ping" />
        <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Resting...</span>
      </div>
      <span className="text-3xl font-black text-white font-mono tracking-tighter">{seconds}<span className="text-sm ml-1">s</span></span>
    </div>
  )
}