'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Icon } from '@/app/components/ui/titan'
import { toLocalDateString } from '@/lib/date'
import { MAX_SESSION_SEC, timerEnd } from '@/lib/trainingTime'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { useToast } from '@/app/components/ui/Toast'

interface PersistedTimer {
  startedAt: number   // epoch ms
  pausedAt: number | null
  pausedAccum: number // accumulated paused seconds
}

const STORAGE_KEY = 'titan_session_timer'
const nowMs = () => Date.now()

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

const trained = (t: PersistedTimer, end: number) => Math.max(0, Math.floor((end - t.startedAt) / 1000) - t.pausedAccum)

/** Losse trainingstimer. Loopt door als je de app sluit. */
export function useSessionTimer() {
  // alleen in de browser gerenderd (na inloggen) → direct uit localStorage herstellen
  const [timer, setTimer] = useState<PersistedTimer | null>(loadTimer)
  useEffect(() => { saveTimer(timer) }, [timer])
  return { timer, setTimer, start: () => setTimer({ startedAt: nowMs(), pausedAt: null, pausedAccum: 0 }) }
}

interface Props {
  timer: PersistedTimer
  setTimer: (t: PersistedTimer | null) => void
  currentUser: string
  onSessionEnd?: () => void
}

/** De balk zolang de timer loopt: pauze en stop. */
export default function SessionTimer({ timer, setTimer, currentUser, onSessionEnd }: Props) {
  const [now, setNow] = useState(nowMs)
  const confirm = useConfirm()
  const toast = useToast()
  const isPaused = timer.pausedAt !== null

  useEffect(() => {
    if (isPaused) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [isPaused])

  const seconds = trained(timer, timer.pausedAt ?? now)
  const forgotten = seconds > MAX_SESSION_SEC

  const pauseResume = () => {
    if (timer.pausedAt === null) setTimer({ ...timer, pausedAt: nowMs() })
    else setTimer({ ...timer, pausedAt: null, pausedAccum: timer.pausedAccum + Math.floor((nowMs() - timer.pausedAt) / 1000) })
  }

  const drop = (message: string) => { setTimer(null); toast({ message }); onSessionEnd?.() }

  const stop = async () => {
    // Vergeten te stoppen? Dan was je klaar bij je laatste set, niet nu.
    const { data } = await supabase.from('logs').select('created_at').eq('username', currentUser)
      .gte('created_at', new Date(timer.startedAt).toISOString()).order('created_at', { ascending: true }).limit(50)
    const until = timer.pausedAt ?? nowMs()
    const result = timerEnd(timer.startedAt, until, (data ?? []).map(l => Date.parse(l.created_at)))
    if (!result) {
      const ok = await confirm({
        title: 'Timer vergeten?',
        message: 'Hij loopt al langer dan vier uur en er is geen set gelogd. Deze tijd telt niet mee.',
        confirmLabel: 'Timer wissen', destructive: true,
      })
      if (ok) drop('Timer gewist')
      return
    }
    const secs = trained(timer, result.end)
    const at = new Date(result.end).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
    const ok = await confirm({
      title: 'Training klaar?',
      message: result.forgotten ? `Je laatste set was om ${at}. Ik bewaar ${formatDuration(secs)}.` : `Duur: ${formatDuration(secs)}. Wordt opgeslagen.`,
      confirmLabel: result.forgotten ? 'Bewaar' : 'Stop',
    })
    if (!ok) return
    // Te kort: waarschijnlijk per ongeluk gestart
    if (secs < 60) { drop('Korter dan een minuut, niet opgeslagen'); return }

    // De database rekent de duur uit als eind min begin. Pauze telt niet mee,
    // dus leggen we het begin zo dat er precies de getrainde tijd tussen zit.
    const { error } = await supabase.from('workout_sessions').insert({
      username: currentUser,
      datum: toLocalDateString(new Date(timer.startedAt)), // na middernacht gestopt = nog steeds die dag
      started_at: new Date(result.end - secs * 1000).toISOString(),
      ended_at: new Date(result.end).toISOString(),
    })
    if (error) {
      console.error('Sessie opslaan mislukt:', error)
      toast({ message: 'Opslaan mislukt. De timer loopt door' })
      return
    }
    drop(`Training van ${formatDuration(secs)} opgeslagen`)
  }

  return (
    <div className={'anim-up session-timer' + (isPaused || forgotten ? ' paused' : '')}>
      <span className="session-dot" />
      <span className="num" style={{ fontSize: 22 }}>{forgotten ? 'Nog bezig?' : formatDuration(seconds)}</span>
      <div style={{ flex: 1 }} />
      {!forgotten && (
        <button className="chip" onClick={pauseResume} aria-label={isPaused ? 'Hervat timer' : 'Pauzeer timer'} style={{ background: 'var(--surface-2)', color: 'var(--text-2)' }}>
          <Icon name={isPaused ? 'play' : 'pause'} size={14} fill="currentColor" />
        </button>
      )}
      <button className="chip" onClick={stop}><Icon name="check" size={14} /> Stop</button>
    </div>
  )
}
