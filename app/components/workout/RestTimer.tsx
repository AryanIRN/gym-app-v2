'use client'
import { useState, useEffect, useRef } from 'react'

export default function RestTimer() {
  const [seconds, setSeconds] = useState(0)
  const [isActive, setIsActive] = useState(false)
  const endTimeRef = useRef<number | null>(null)

  // Vraag toestemming voor notificaties zodra de gebruiker voor het eerst klikt
  const requestNotificationPermission = () => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }

  const playBeep = () => {
    try {
      const context = new AudioContext()
      const osc = context.createOscillator()
      const gain = context.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(880, context.currentTime)
      gain.gain.setValueAtTime(0.5, context.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.5)
      osc.connect(gain)
      gain.connect(context.destination)
      osc.start()
      osc.stop(context.currentTime + 0.5)

      // STUUR SYSTEEM NOTIFICATIE
      if (Notification.permission === 'granted') {
        new Notification('TITAN RECOVERY', {
          body: 'Rust voorbij! Tijd voor de volgende set. 🔥',
          icon: 'https://cdn-icons-png.flaticon.com/512/3652/3652191.png'
        })
      }
    } catch (e) { console.error("Beep failed", e) }
  }

  useEffect(() => {
    const savedEndTime = localStorage.getItem('titan_timer_end')
    if (savedEndTime) {
      const remaining = Math.round((parseInt(savedEndTime) - Date.now()) / 1000)
      if (remaining > 0) {
        endTimeRef.current = parseInt(savedEndTime)
        setSeconds(remaining)
        setIsActive(true)
      } else {
        localStorage.removeItem('titan_timer_end')
      }
    }
  }, [])

  const startTimer = (secs: number) => {
    requestNotificationPermission() // Vraag permissie
    const endTime = Date.now() + (secs * 1000)
    endTimeRef.current = endTime
    localStorage.setItem('titan_timer_end', endTime.toString())
    setSeconds(secs)
    setIsActive(true)

    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `RUST: ${secs}s`,
        artist: 'TITAN CORE - Recovery Protocol',
        artwork: [{ src: 'https://cdn-icons-png.flaticon.com/512/3652/3652191.png', sizes: '512x512', type: 'image/png' }]
      })
    }
  }

  const stopTimer = () => {
    setIsActive(false)
    setSeconds(0)
    endTimeRef.current = null
    localStorage.removeItem('titan_timer_end')
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = null
  }

  useEffect(() => {
    let interval: any
    if (isActive && endTimeRef.current) {
      interval = setInterval(() => {
        const now = Date.now()
        const remaining = Math.round((endTimeRef.current! - now) / 1000)

        if (remaining <= 0) {
          playBeep()
          stopTimer()
          clearInterval(interval)
        } else {
          setSeconds(remaining)
          if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
              title: `NOG ${remaining}s TOT VOLGENDE SET`,
              artist: 'TITAN CORE'
            })
          }
        }
      }, 500)
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && endTimeRef.current) {
        const now = Date.now()
        const remaining = Math.round((endTimeRef.current - now) / 1000)
        if (remaining <= 0) stopTimer()
        else setSeconds(remaining)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isActive])

  if (!isActive && seconds === 0) {
    return (
      <div className="flex gap-2 mb-6">
        {[60, 90, 120, 180].map((t) => (
          <button 
            key={t}
            type="button"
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
      onClick={stopTimer}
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