'use client'
import { useState, useEffect, useRef, useEffectEvent } from 'react'
import { Icon } from '@/app/components/ui/titan'
import { haptic } from '@/lib/haptics'

/** 90 → "1:30" */
const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

export default function RestTimer() {
  // Lopende timer van vóór een herstart/herlaad direct overnemen (alleen in de
  // browser gerenderd, dus localStorage is er).
  const [restored] = useState(() => {
    try {
      const end = parseInt(localStorage.getItem('titan_timer_end') || '')
      if (!end) return null
      const rem = Math.round((end - Date.now()) / 1000)
      if (rem > 0) return { end, rem }
      localStorage.removeItem('titan_timer_end')
    } catch { /* ignore */ }
    return null
  })
  const [seconds, setSeconds] = useState(restored?.rem ?? 0)
  const [isActive, setIsActive] = useState(!!restored)
  // total duration of the current rest — presentation only, used to size the
  // progress bar (remaining%). Does not affect timer behavior.
  const [total, setTotal] = useState(restored?.rem ?? 0)
  const endTimeRef = useRef<number | null>(restored?.end ?? null)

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
          icon: '/logo.png'
        })
      }
    } catch (e) { console.error("Beep failed", e) }
  }
  // ... (EINDE playBeep) ...

  const startTimer = (secs: number) => {
    requestNotificationPermission()
    const endTime = Date.now() + (secs * 1000)
    endTimeRef.current = endTime
    localStorage.setItem('titan_timer_end', endTime.toString())
    setSeconds(secs)
    setTotal(secs)
    setIsActive(true)
    // ... (MediaSession stuff kan blijven) ...
  }

  // Allow other components (e.g. GuidedTemplateSession) to start the rest timer
  // by dispatching a `rest-timer:start` window event with detail = seconds.
  const onStartEvent = useEffectEvent((secs: number) => startTimer(secs))
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail
      if (typeof detail === 'number' && detail > 0) onStartEvent(detail)
    }
    window.addEventListener('rest-timer:start', handler)
    return () => window.removeEventListener('rest-timer:start', handler)
  }, [])

  const stopTimer = () => {
    setIsActive(false)
    setSeconds(0)
    setTotal(0)
    endTimeRef.current = null
    localStorage.removeItem('titan_timer_end')
    // ... (MediaSession cleanup kan blijven) ...
  }

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined
    if (isActive && endTimeRef.current) {
      interval = setInterval(() => {
        const now = Date.now()
        const remaining = Math.round((endTimeRef.current! - now) / 1000)

        if (remaining <= 0) {
          playBeep()
          haptic('alarm')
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
      <div className="rest-row">
        <span className="rest-label"><Icon name="timer" size={14} /> Rust</span>
        <div style={{ display: 'flex', gap: 6, flex: 1 }}>
          {[60, 90, 120, 180].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => startTimer(t)}
              className="chip"
              style={{ flex: 1, justifyContent: 'center' }}
              aria-label={`Start rusttimer van ${t} seconden`}
            >
              <span className="num">{fmt(t)}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const remainingPct = total > 0 ? Math.max(0, Math.min(100, (seconds / total) * 100)) : 0

  return (
    <div
      style={{
        position: 'relative',
        marginBottom: 'var(--stack)',
        overflow: 'hidden',
        background: 'var(--surface)',
        border: '1px solid var(--accent-line)',
        borderRadius: 'var(--r-card)',
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      {/* thin top progress bar — width tracks remaining% */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          height: 3,
          width: `${remainingPct}%`,
          background: 'var(--accent)',
          transition: 'width .5s linear',
        }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 999,
            flexShrink: 0,
            background: 'var(--accent)',
            animation: 'pulse-dot 1s infinite',
          }}
        />
        <div style={{ minWidth: 0 }}>
          <p className="eyebrow" style={{ color: 'var(--accent-text)', marginBottom: 2 }}>Rust</p>
          <span className="num" style={{ fontSize: 26, lineHeight: 1, color: 'var(--text)' }} aria-live="polite">
            {fmt(seconds)}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => startTimer(seconds + 15)}
          aria-label="15 seconden erbij"
        >
          <Icon name="plus" size={15} />
          <span className="num">15</span>s
        </button>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          onClick={stopTimer}
        >
          Klaar
        </button>
      </div>
    </div>
  )
}
