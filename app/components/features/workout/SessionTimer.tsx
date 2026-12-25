'use client'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { Icon } from '@/app/components/ui/titan'
import { toLocalDateString } from '@/lib/date'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { useToast } from '@/app/components/ui/Toast'

interface SessionTimerProps {
  currentUser: string
  onSessionEnd?: () => void
}

interface PersistedTimer {
  startedAt: number   // epoch ms
  pausedAt: number | null
  pausedAccum: number // accumulated paused seconds
}

const STORAGE_KEY = 'titan_session_timer'

function loadTimer(): PersistedTimer | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) as PersistedTimer : null
  } catch {
    return null
  }
}

function saveTimer(t: PersistedTimer | null) {
  if (typeof window === 'undefined') return
  if (t) localStorage.setItem(STORAGE_KEY, JSON.stringify(t))
  else localStorage.removeItem(STORAGE_KEY)
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function SessionTimer({ currentUser, onSessionEnd }: SessionTimerProps) {
  // alleen in de browser gerenderd (na inloggen) → direct uit localStorage herstellen
  const [state, setState] = useState<PersistedTimer | null>(loadTimer)
  const [, setTick] = useState(0)
  const confirm = useConfirm()
  const toast = useToast()

  // Persist on every state change
  useEffect(() => { saveTimer(state) }, [state])

  // Tick once per second only when running and not paused
  useEffect(() => {
    if (!state || state.pausedAt !== null) return
    const id = setInterval(() => setTick(t => t + 1), 1000)
    return () => clearInterval(id)
  }, [state])

  const elapsed = useCallback(() => {
    if (!state) return 0
    const now = state.pausedAt ?? Date.now()
    return Math.max(0, Math.floor((now - state.startedAt) / 1000) - state.pausedAccum)
  }, [state])

  const start = () => {
    setState({ startedAt: Date.now(), pausedAt: null, pausedAccum: 0 })
  }

  const pauseResume = () => {
    if (!state) return
    if (state.pausedAt === null) {
      setState({ ...state, pausedAt: Date.now() })
    } else {
      const additionalPause = Math.floor((Date.now() - state.pausedAt) / 1000)
      setState({ ...state, pausedAt: null, pausedAccum: state.pausedAccum + additionalPause })
    }
  }

  const stop = async () => {
    if (!state) return
    const seconds = elapsed()
    const ok = await confirm({
      title: 'Sessie beëindigen?',
      message: `Duur: ${formatDuration(seconds)}. Wordt opgeslagen.`,
      confirmLabel: 'Stop'
    })
    if (!ok) return

    if (seconds < 30) {
      // Too short — likely accidental
      const reallyStop = await confirm({
        title: 'Sessie van minder dan 30 sec',
        message: 'Niet opslaan?',
        confirmLabel: 'Verwerp',
        destructive: true
      })
      if (reallyStop) {
        setState(null)
        toast({ message: 'Sessie verworpen' })
        onSessionEnd?.()
      }
      return
    }

    // De database rekent de duur uit als eind min begin. Pauze telt niet mee,
    // dus leggen we het begin zo dat er precies de getrainde tijd tussen zit.
    const end = state.pausedAt ?? Date.now()
    const startedAt = new Date(end - seconds * 1000).toISOString()
    const endedAt = new Date(end).toISOString()
    const datum = toLocalDateString(new Date(state.startedAt)) // na middernacht gestopt = nog steeds die dag

    const { error } = await supabase.from('workout_sessions').insert({
      username: currentUser,
      datum,
      started_at: startedAt,
      ended_at: endedAt
    })

    if (error) {
      console.error('Sessie opslaan mislukt:', error)
      toast({ message: 'Opslaan mislukt — sessie blijft lopen' })
      return
    }

    setState(null)
    toast({ message: `Sessie ${formatDuration(seconds)} opgeslagen` })
    onSessionEnd?.()
  }

  if (!state) {
    return (
      <button onClick={start} className="btn btn-ghost btn-block btn-sm anim-up">
        <Icon name="play" size={13} fill="var(--accent-2)" color="var(--accent-text)" /> Start sessie-timer
      </button>
    )
  }

  const isPaused = state.pausedAt !== null

  return (
    <div
      className="anim-up"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 11,
        padding: '12px 14px',
        borderRadius: 'var(--r-input)',
        background: isPaused ? 'var(--gold-soft)' : 'var(--accent-soft)',
        border: '1px solid ' + (isPaused ? 'var(--gold-line)' : 'var(--accent-line)'),
      }}
    >
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: 99,
          flexShrink: 0,
          background: isPaused ? 'var(--gold)' : 'var(--accent)',
          animation: isPaused ? 'none' : 'pulse-dot 1.2s infinite',
        }}
      />
      <span className="num" style={{ fontSize: 22 }}>{formatDuration(elapsed())}</span>
      {isPaused && <span className="eyebrow" style={{ color: 'var(--gold-text)' }}>Pauze</span>}
      <div style={{ flex: 1 }} />
      <button
        className="chip"
        onClick={pauseResume}
        style={{ background: 'var(--surface-2)', color: 'var(--text-2)' }}
        title={isPaused ? 'Hervat' : 'Pauze'}
      >
        <Icon name={isPaused ? 'play' : 'pause'} size={13} fill="currentColor" /> {isPaused ? 'Hervat' : 'Pauze'}
      </button>
      <button
        className="icon-btn btn-danger"
        onClick={stop}
        style={{ width: 34, height: 34 }}
        title="Stop & opslaan"
      >
        <Icon name="x" size={16} stroke={2.4} />
      </button>
    </div>
  )
}
