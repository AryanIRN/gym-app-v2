'use client'
import { useState, useEffect, useRef } from 'react'

export default function RestTimer() {
  const [seconds, setSeconds] = useState(0)
  const [isActive, setIsActive] = useState(false)
  const endTimeRef = useRef<number | null>(null)

  // ... (requestNotificationPermission en playBeep functies blijven ongewijzigd) ...
  const requestNotificationPermission = () => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }

  const playBeep = () => {
    try {
      // ... (de beep logica kan hier blijven zoals hij was) ...
      // Ik kort het even in voor leesbaarheid, plak hier je oude playBeep logica in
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

      if (Notification.permission === 'granted') {
        new Notification('TITAN TIMER', {
          body: 'Rust voorbij! Tijd voor de volgende set. 🔥',
          icon: 'https://cdn-icons-png.flaticon.com/512/3652/3652191.png'
        })
      }
    } catch (e) { console.error("Beep failed", e) }
  }
  // ... (EINDE playBeep) ...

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

  // Allow other components (e.g. GuidedTemplateSession) to start the rest timer
  // by dispatching a `rest-timer:start` window event with detail = seconds.
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail
      if (typeof detail === 'number' && detail > 0) startTimer(detail)
    }
    window.addEventListener('rest-timer:start', handler)
    return () => window.removeEventListener('rest-timer:start', handler)
  }, [])

  const startTimer = (secs: number) => {
    requestNotificationPermission()
    const endTime = Date.now() + (secs * 1000)
    endTimeRef.current = endTime
    localStorage.setItem('titan_timer_end', endTime.toString())
    setSeconds(secs)
    setIsActive(true)
    // ... (MediaSession stuff kan blijven) ...
  }

  const stopTimer = () => {
    setIsActive(false)
    setSeconds(0)
    endTimeRef.current = null
    localStorage.removeItem('titan_timer_end')
    // ... (MediaSession cleanup kan blijven) ...
  }

  useEffect(() => {
    let interval: any
    if (isActive && endTimeRef.current) {
      interval = setInterval(() => {
        const now = Date.now()
        const remaining = Math.round((endTimeRef.current! - now) / 1000)

        if (remaining <= 0) {
          playBeep() // De beep moet je functie aanroepen
          stopTimer()
          clearInterval(interval)
        } else {
          setSeconds(remaining)
        }
      }, 500)
    }
    return () => clearInterval(interval)
  }, [isActive])

  // RENDERING
  if (!isActive) {
    return (
      <div className="flex gap-2 mb-4">
        {[60, 90, 120, 180].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => startTimer(t)}
            // HIER AANGEPAST: hover:text-primary en hover:border-primary
            className="flex-1 py-4 bg-neutral-900 border border-white/5 rounded-2xl text-[10px] font-black text-neutral-500 hover:text-primary hover:border-primary/50 transition-all active:scale-95"
          >
            {t < 60 ? `${t}s` : `${t / 60}m`}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div
      onClick={stopTimer}
      // HIER AANGEPAST: bg-primary en shadow-primary
      className="mb-6 p-5 bg-primary rounded-3xl flex items-center justify-between animate-pulse cursor-pointer shadow-lg shadow-primary/20 transition-colors duration-300"
    >
      <div className="flex items-center gap-3">
        <div className="w-2 h-2 bg-white rounded-full animate-ping" />
        <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Rusten...</span>
      </div>
      <span className="text-3xl font-black text-white font-mono tracking-tighter">{seconds}<span className="text-sm ml-1">s</span></span>
    </div>
  )
}