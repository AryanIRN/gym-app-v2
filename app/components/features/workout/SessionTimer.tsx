'use client'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { Play, Square, Pause } from 'lucide-react'
import { todayLocal, toLocalDateString } from '@/lib/date'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { useToast } from '@/app/components/ui/Toast'
import { useHealthData } from '@/app/hooks/useHealthData'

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
  const [state, setState] = useState<PersistedTimer | null>(null)
  const [, setTick] = useState(0)
  const confirm = useConfirm()
  const toast = useToast()
  const health = useHealthData()

  // Restore from storage on mount
  useEffect(() => { setState(loadTimer()) }, [])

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

    const startedAt = new Date(state.startedAt).toISOString()
    const endedAt = new Date(state.pausedAt ?? Date.now()).toISOString()
    const datum = todayLocal()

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

    // Best-effort write-back to Health Connect (Android only, silent on failure).
    // This makes the gym session show up in Samsung Health, Google Fit, etc.
    if (health.available && health.authorized) {
      health.writeSession(new Date(state.startedAt), new Date(state.pausedAt ?? Date.now())).catch(() => {})
    }
  }

  if (!state) {
    return (
      <button
        onClick={start}
        className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 transition-all active:scale-95"
      >
        <Play size={14} fill="currentColor" />
        <span className="text-xs font-bold uppercase tracking-wider">Start sessie timer</span>
      </button>
    )
  }

  const isPaused = state.pausedAt !== null

  return (
    <div className={`flex items-center gap-2 p-3 rounded-xl border transition-all ${
      isPaused
        ? 'bg-amber-500/10 border-amber-500/40 shadow-[0_0_20px_rgba(245,158,11,0.15)]'
        : 'bg-primary/10 border-primary/30 shadow-[0_0_20px_rgba(var(--primary),0.15)]'
    }`}>
      <div className={`w-2 h-2 rounded-full shrink-0 ${isPaused ? 'bg-amber-500' : 'bg-primary animate-pulse'}`} />
      <span className="font-mono text-lg font-black text-white tabular-nums tracking-tight">
        {formatDuration(elapsed())}
      </span>
      {isPaused && (
        <span className="text-[9px] font-black text-amber-400 uppercase tracking-[0.25em]">Pauze</span>
      )}
      <div className="flex-1" />
      <button
        onClick={pauseResume}
        className={`flex items-center gap-1.5 px-3 h-9 rounded-lg border transition-all active:scale-95 ${
          isPaused
            ? 'bg-amber-500/20 border-amber-500/40 text-amber-400 hover:bg-amber-500/30'
            : 'bg-white/5 border-white/10 text-neutral-300 hover:text-white hover:bg-white/10'
        }`}
        title={isPaused ? 'Hervat' : 'Pauze'}
      >
        {isPaused ? <Play size={12} fill="currentColor" /> : <Pause size={12} fill="currentColor" />}
        <span className="text-[9px] font-black uppercase tracking-widest">{isPaused ? 'Hervat' : 'Pauze'}</span>
      </button>
      <button
        onClick={stop}
        className="w-9 h-9 flex items-center justify-center rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all active:scale-95"
        title="Stop & opslaan"
      >
        <Square size={12} fill="currentColor" />
      </button>
    </div>
  )
}
