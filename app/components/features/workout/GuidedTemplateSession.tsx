'use client'
import { useState, useEffect, useMemo, useRef } from 'react'
import { useBackHandler } from '@/app/hooks/useBackHandler'
import { Reorder } from 'framer-motion'
import { celebrate } from '@/lib/celebrate'
import { haptic } from '@/lib/haptics'
import { supabase } from '@/lib/supabase'
import { isBarbellExercise } from '@/lib/exercises'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { useToast } from '@/app/components/ui/Toast'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { Icon, Ring } from '@/app/components/ui/titan'
import { SetRow, workSetNumber, type EditableSet } from './SetRow'
import { IntensitySelector } from './IntensitySelector'
import WarmupWizard from './wizard/WarmupWizard'
import PlateCalculator from './PlateCalculator'
import PRCard from './PRCard'
import RestTimer from './RestTimer'
import ExerciseHistory from './ExerciseHistory'
import MachineSetup from './MachineSetup'
import { nl, volume } from '@/lib/format'
import CountUp from '@/app/components/ui/CountUp'

export interface TemplateExercise {
  id?: number
  oefening_naam: string
  categorie?: string | null
  volgorde?: number
}

export interface Template {
  id?: number
  naam: string
  template_oefeningen?: TemplateExercise[]
}

interface Props {
  template: Template
  selectedDate: string
  currentUser: string
  onExit: () => void
  onLogSaved?: () => void
}

const genId = () => Math.random().toString(36).substring(2, 11)
/** Huidige tijd; buiten het component zodat de React-linter het niet als render-werk ziet. */
const nowMs = () => Date.now()

type CleanSet = { gewicht: number; reps: number; type: string; status?: string }

// Ghost record returned by fetchGhostRecord (previous session).
interface GhostRecord {
  sets_data?: { gewicht: number; reps: number; type?: string; status?: string }[]
  notitie?: string
  datum?: string
}

function fmtClock(s: number) {
  const m = Math.floor(s / 60)
  const ss = s % 60
  return `${m}:${ss < 10 ? '0' : ''}${ss}`
}

export default function GuidedTemplateSession({ template, selectedDate, currentUser, onExit, onLogSaved }: Props) {
  const { fetchGhostRecord, saveLog, fetchTodayExerciseSets, fetchAllTimeMax } = useWorkoutData(currentUser)
  const toast = useToast()
  const confirm = useConfirm()

  const exercises = useMemo(
    () => [...(template.template_oefeningen || [])].sort((a, b) => (a.volgorde ?? 0) - (b.volgorde ?? 0)),
    [template]
  )

  const [currentIndex, setCurrentIndex] = useState(0)
  const [sets, setSets] = useState<EditableSet[]>([{ id: genId(), gewicht: '', reps: '', type: 'work' }])
  const [note, setNote] = useState('')
  const [intensity, setIntensity] = useState<'easy' | 'solid' | 'fail' | 'failed' | null>(null)
  const [ghost, setGhost] = useState<GhostRecord | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [showWarmupWizard, setShowWarmupWizard] = useState(false)
  const [warmupTarget, setWarmupTarget] = useState<string>('')
  const [showPRCard, setShowPRCard] = useState<{ exercise: string; weight: number; reps: number } | null>(null)
  const [showFinishSheet, setShowFinishSheet] = useState(false)
  useBackHandler(showFinishSheet, () => setShowFinishSheet(false))
  const [minimized, setMinimized] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  // Per oefening: wat de gebruiker al heeft ingevuld (zodat heen/terug
  // navigeren niets wist) en het log-id van een eerdere save (zodat opnieuw
  // opslaan een update is in plaats van een duplicaat).
  type Intensity = 'easy' | 'solid' | 'fail' | 'failed' | null
  const draftsRef = useRef<Record<number, { sets: EditableSet[]; note: string; intensity: Intensity }>>({})
  const savedLogIdsRef = useRef<Record<number, string | number>>({})

  // Sessiestatistieken per oefening-index, zodat een her-save de oude
  // bijdrage vervangt in plaats van dubbel telt.
  const [doneByIndex, setDoneByIndex] = useState<Record<number, {
    sets: number
    volume: number
    pr: { exercise: string; weight: number; reps: number } | null
  }>>({})
  const sessionStats = useMemo(() => {
    const entries = Object.values(doneByIndex)
    return {
      exercisesDone: entries.length,
      totalSets: entries.reduce((sum, e) => sum + e.sets, 0),
      totalVolume: entries.reduce((sum, e) => sum + e.volume, 0),
      prs: entries.flatMap(e => (e.pr ? [e.pr] : [])),
    }
  }, [doneByIndex])

  const currentExercise = exercises[currentIndex]

  // Android/browser "terug" tijdens de sessie: minimaliseren in plaats van de
  // app sluiten. Geminimaliseerd navigeert terug gewoon door de app.
  useBackHandler(!minimized, () => {
    if (completed) onExit()   // samenvatting: terug = klaar
    else setMinimized(true)
  })

  // Sessieklok: gerekend vanaf het starttijdstip, zodat hij klopt ook als de
  // telefoon de app pauzeert (scherm uit, andere app). Bij afronden opgeslagen.
  // starttijd één keer vastgelegd bij het openen van de sessie
  const [startedAt] = useState(() => Date.now())
  useEffect(() => {
    if (completed) return
    const tick = () => setElapsed(Math.floor((Date.now() - startedAt) / 1000))
    const id = setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [completed, startedAt])

  useEffect(() => {
    if (!currentExercise) return
    // Eerder ingevulde draft voor deze oefening terugzetten; anders leeg beginnen.
    const draft = draftsRef.current[currentIndex]
    if (draft) {
      setSets(draft.sets)
      setNote(draft.note)
      setIntensity(draft.intensity)
    } else {
      setSets([{ id: genId(), gewicht: '', reps: '', type: 'work' }])
      setNote('')
      setIntensity(null)
    }
    setGhost(null)
    setShowWarmupWizard(false)
    setWarmupTarget('')
    fetchGhostRecord(currentExercise.oefening_naam, selectedDate).then((g: GhostRecord | null) => {
      setGhost(g)
      if (g?.sets_data) {
        const maxGhost = Math.max(
          ...g.sets_data
            .filter((s) => s.type !== 'warmup' && s.type !== 'opwarmset')
            .map((s) => s.gewicht || 0)
        )
        if (maxGhost > 0) setWarmupTarget(String(maxGhost))
      }
    })
  }, [currentIndex, currentExercise, selectedDate, fetchGhostRecord])

  const topSetWeight = useMemo(() => {
    let max = 0
    for (const s of sets) {
      if (s.type === 'warmup' || s.type === 'opwarmset') continue
      const w = typeof s.gewicht === 'string' ? parseFloat(s.gewicht) : s.gewicht
      if (!isNaN(w as number) && (w as number) > max) max = w as number
    }
    return max
  }, [sets])

  // live "done" count for the exercise ring (work/warmup rows that have both kg & reps)
  const filledSetCount = useMemo(
    () => sets.filter(s => {
      const w = parseFloat(s.gewicht as string)
      const r = parseFloat(s.reps as string)
      return w > 0 && r > 0
    }).length,
    [sets]
  )

  const showPlateCalc = currentExercise ? isBarbellExercise(currentExercise.oefening_naam) : false

  const addSet = () => {
    setSets([...sets, { id: genId(), gewicht: '', reps: '', type: 'work' }])
    // Adding the next set = the previous set is done → start the rest timer (if configured).
    const rest = parseInt(localStorage.getItem('titan_rest_seconds') || '0', 10)
    if (rest > 0) window.dispatchEvent(new CustomEvent('rest-timer:start', { detail: rest }))
  }
  const updateSet = (id: string, updated: EditableSet) => setSets(sets.map(s => s.id === id ? updated : s))
  const removeSet = (id: string) => setSets(sets.filter(s => s.id !== id))

  const cleanSets = (raw: EditableSet[]): CleanSet[] =>
    raw
      .map(s => ({
        gewicht: parseFloat(String(s.gewicht)) || 0,
        reps: parseFloat(String(s.reps)) || 0,
        type: s.type || 'work',
        ...(s.status ? { status: s.status } : {}),
      }))
      .filter(s => s.gewicht > 0 || s.reps > 0)

  // Persist the current exercise's draft. Returns true on success (or empty), false on failed save.
  const saveCurrentExercise = async (cleaned: CleanSet[]) => {
    if (cleaned.length === 0) return true
    setIsSaving(true)
    const finalNote = intensity ? `[${intensity.toUpperCase()}] ${note}` : note

    const [todayLogs, allTimeMax] = await Promise.all([
      fetchTodayExerciseSets(currentExercise.oefening_naam, selectedDate),
      fetchAllTimeMax(currentExercise.oefening_naam),
    ])
    let maxToday = 0
    todayLogs.forEach((log: { sets_data: { gewicht: number; type?: string; status?: string }[] }) =>
      log.sets_data.forEach((s: { gewicht: number; type?: string; status?: string }) => {
        if (s.gewicht > maxToday && s.type !== 'warmup' && s.type !== 'opwarmset' && s.status !== 'failed') maxToday = s.gewicht
      })
    )

    // Al eerder opgeslagen vanuit deze sessie? Dan updaten i.p.v. dupliceren.
    const existingId = savedLogIdsRef.current[currentIndex]
    const { error, id } = await saveLog({
      oefening_naam: currentExercise.oefening_naam,
      categorie: currentExercise.categorie,
      datum: selectedDate,
      username: currentUser,
      sets_data: cleaned,
      notitie: finalNote,
    }, existingId !== undefined ? String(existingId) : undefined)
    setIsSaving(false)
    if (error) {
      toast({ message: 'Opslaan mislukt — probeer opnieuw' })
      return false
    }
    if (id !== undefined) savedLogIdsRef.current[currentIndex] = id
    onLogSaved?.()
    haptic('success')

    const workSets = cleaned.filter(s => s.type !== 'warmup' && s.type !== 'opwarmset' && s.status !== 'failed')
    const sessionVolume = workSets.reduce((sum, s) => sum + s.gewicht * s.reps, 0)
    let prJustSet: { exercise: string; weight: number; reps: number } | null = null

    if (workSets.length > 0) {
      const currentMax = Math.max(...workSets.map(s => Number(s.gewicht)))
      if (allTimeMax > 0 && currentMax > allTimeMax && currentMax > maxToday && intensity !== 'failed') {
        void celebrate(0.7, 150)
        haptic('pr')
        prJustSet = {
          exercise: currentExercise.oefening_naam,
          weight: currentMax,
          reps: workSets.find(s => s.gewicht === currentMax)?.reps || 0,
        }
        setShowPRCard(prJustSet)
      }
    }

    setDoneByIndex(prev => ({
      ...prev,
      [currentIndex]: {
        sets: cleaned.length,
        volume: sessionVolume,
        pr: prJustSet ?? prev[currentIndex]?.pr ?? null,
      },
    }))
    return true
  }

  // Huidige invulling onthouden vóór een wissel van oefening, zodat
  // terugnavigeren ("Vorige") nooit ingevulde sets wist.
  const stashDraft = () => {
    draftsRef.current[currentIndex] = { sets, note, intensity }
  }

  const goNext = async () => {
    if (!currentExercise || isSaving) return
    const cleaned = cleanSets(sets)
    const isLast = currentIndex + 1 >= exercises.length

    if (cleaned.length === 0) {
      const ok = await confirm({
        title: 'Geen sets ingevuld',
        message: isLast
          ? 'Je hebt voor deze oefening niks gelogd. Workout toch afronden?'
          : 'Je hebt voor deze oefening niks gelogd. Toch overslaan?',
        confirmLabel: isLast ? 'Afronden' : 'Overslaan',
      })
      if (!ok) return
    }

    if (cleaned.length > 0) {
      const ok = await saveCurrentExercise(cleaned)
      if (!ok) return

      const rest = parseInt(localStorage.getItem('titan_rest_seconds') || '0', 10)
      if (rest > 0 && currentIndex + 1 < exercises.length) {
        window.dispatchEvent(new CustomEvent('rest-timer:start', { detail: rest }))
      }
    }
    stashDraft()
    const next = currentIndex + 1
    if (next >= exercises.length) setCompleted(true)
    else setCurrentIndex(next)
  }

  const goPrev = () => {
    if (currentIndex === 0 || isSaving) return
    stashDraft()
    setCurrentIndex(currentIndex - 1)
  }

  // "Klaar" / FinishSheet — save the current draft (if any) then jump to the summary.
  const finishSession = async () => {
    if (!currentExercise || isSaving) return
    const cleaned = cleanSets(sets)
    const ok = await saveCurrentExercise(cleaned)
    if (!ok) return
    const endedAt = nowMs()
    setElapsed(Math.floor((endedAt - startedAt) / 1000))
    setShowFinishSheet(false)
    setCompleted(true)
    await saveSessionTime(endedAt)
  }

  /**
   * Trainingstijd opslaan (workout_sessions), zodat de minuten in de Vandaag-kaart,
   * het weekoverzicht en de badges meetellen. Niet als de losse sessie-timer op het
   * dashboard al loopt (die slaat zelf op; anders tellen minuten dubbel), en niet
   * voor sessies korter dan een minuut. Offline gaat dit via de wachtrij.
   */
  const saveSessionTime = async (endedAt: number) => {
    const seconds = Math.floor((endedAt - startedAt) / 1000)
    if (seconds < 60) return
    let manualTimerRunning = false
    try { manualTimerRunning = !!localStorage.getItem('titan_session_timer') } catch { /* ignore */ }
    if (manualTimerRunning) return
    const { error } = await supabase.from('workout_sessions').insert({
      username: currentUser,
      datum: selectedDate,
      started_at: new Date(startedAt).toISOString(),
      ended_at: new Date(endedAt).toISOString(),
    })
    if (error) {
      console.error('Trainingstijd opslaan mislukt:', error)
      toast({ message: 'Je sets zijn opgeslagen, maar de trainingstijd niet' })
      return
    }
    onLogSaved?.()
  }

  /* ─────────────────────────  COMPLETED SUMMARY  ───────────────────────── */
  if (completed) {
    const totalVolumeRounded = Math.round(sessionStats.totalVolume)
    return (
      <div className="overlay anim-in" style={{ background: 'var(--bg)' }}>
        <div className="scroll" style={{ padding: '64px 20px 40px' }}>
          <div className="anim-up" style={{ textAlign: 'center', marginBottom: 28 }}>
            <div style={{
              width: 84, height: 84, borderRadius: 26, margin: '0 auto 18px',
              background: 'var(--accent-soft)', border: '1px solid var(--accent-line)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 0 44px var(--accent-glow)',
            }}>
              <Icon name="check" size={42} color="var(--accent-text)" stroke={2.4} />
            </div>
            <p className="eyebrow">{template.naam}</p>
            <h1 className="h1" style={{ marginTop: 8 }}>Workout voltooid</h1>
            <p className="sub" style={{ color: 'var(--text-3)', marginTop: 6 }}>
              {sessionStats.exercisesDone} van {exercises.length} {exercises.length === 1 ? 'oefening' : 'oefeningen'} gedaan
            </p>
          </div>

          <div className="anim-up d1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 18 }}>
            <div className="card flat" style={{ textAlign: 'center', padding: 14 }}>
              <p className="num" style={{ fontSize: 24 }}>{fmtClock(elapsed)}</p>
              <p className="stat-label" style={{ marginTop: 5 }}>Tijd</p>
            </div>
            <div className="card flat" style={{ textAlign: 'center', padding: 14 }}>
              <p className="num" style={{ fontSize: 24 }}><CountUp value={sessionStats.totalSets} /></p>
              <p className="stat-label" style={{ marginTop: 5 }}>Sets</p>
            </div>
            <div className="card flat" style={{ textAlign: 'center', padding: 14 }}>
              <p className="num" style={{ fontSize: 24, whiteSpace: 'nowrap' }}>
                <CountUp value={totalVolumeRounded >= 1000 ? Math.round(totalVolumeRounded / 100) / 10 : totalVolumeRounded} format={n => nl(n, totalVolumeRounded >= 1000 ? 1 : 0)} />
                <span style={{ fontSize: 13, color: 'var(--text-3)', marginLeft: 2 }}>{volume(totalVolumeRounded).unit}</span>
              </p>
              <p className="stat-label" style={{ marginTop: 5 }}>Volume</p>
            </div>
          </div>

          {sessionStats.prs.length > 0 && (
            <div className="anim-up d2 pr-card" style={{ borderRadius: 'var(--r-card)', padding: 'var(--cardpad)', marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
                <Icon name="trophy" size={15} color="var(--gold-text)" />
                <p className="eyebrow" style={{ color: 'var(--gold-text)' }}>
                  {sessionStats.prs.length} {sessionStats.prs.length === 1 ? 'nieuwe PR' : 'nieuwe PRs'}
                </p>
              </div>
              <div className="stack" style={{ '--stack': '8px' } as React.CSSProperties}>
                {sessionStats.prs.map((pr, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <span className="sub" style={{ color: 'var(--text)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pr.exercise}</span>
                    <span className="num gold" style={{ fontSize: 15, flexShrink: 0 }}>{nl(pr.weight)}kg × {pr.reps}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {sessionStats.exercisesDone > 0 && (
            <div className="card list anim-up d3" style={{ marginBottom: 18 }}>
              {exercises.map((ex, i) => {
                const done = doneByIndex[i]
                return (
                  <div key={i} className="list-row" style={{ cursor: 'default' }}>
                    <span className="ex-idx num" style={done ? { background: 'var(--accent-soft)', color: 'var(--accent-text)' } : undefined}>
                      {done ? <Icon name="check" size={13} stroke={2.6} /> : i + 1}
                    </span>
                    <div className="row-main">
                      <p className="row-title" style={{ fontSize: 14.5, color: done ? 'var(--text)' : 'var(--text-3)' }}>{ex.oefening_naam}</p>
                      <p className="row-meta">
                        {done
                          ? <>{done.sets} {done.sets === 1 ? 'set' : 'sets'} · {volume(done.volume).value} {volume(done.volume).unit}</>
                          : 'Overgeslagen'}
                      </p>
                    </div>
                    {done?.pr && <Icon name="trophy" size={16} color="var(--gold-text)" />}
                  </div>
                )
              })}
            </div>
          )}

          <button className="btn btn-primary btn-block btn-lg anim-up d4" onClick={onExit}>
            Klaar
          </button>
        </div>
      </div>
    )
  }

  if (!currentExercise) return null

  /* ── MINIMISED → picture-in-picture pill (session keeps running) ── */
  if (minimized) {
    return (
      <div
        className="anim-up"
        style={{
          position: 'fixed', left: 12, right: 12, bottom: 96, zIndex: 90,
          maxWidth: 480, marginInline: 'auto',
          display: 'flex', alignItems: 'center', gap: 10,
          background: 'var(--surface)', border: '1px solid var(--accent-line)',
          borderRadius: 16, padding: '10px 10px 10px 15px',
          boxShadow: 'var(--shadow-pop)',
        }}
      >
        <div
          onClick={() => setMinimized(false)}
          style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 11, cursor: 'pointer' }}
        >
          <span style={{ width: 9, height: 9, borderRadius: 99, background: 'var(--accent)', animation: 'pulse-dot 1.2s infinite', flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <p className="eyebrow" style={{ color: 'var(--accent-text)' }}>Sessie loopt · {fmtClock(elapsed)}</p>
            <p style={{ fontWeight: 600, fontSize: 14, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {currentExercise.oefening_naam} · {currentIndex + 1}/{exercises.length}
            </p>
          </div>
        </div>
        <button
          className="icon-btn"
          onClick={() => setMinimized(false)}
          aria-label="Hervat sessie"
          style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-text)', width: 38, height: 38 }}
        >
          <Icon name="chevD" size={18} style={{ transform: 'rotate(180deg)' }} />
        </button>
        <button
          className="icon-btn"
          aria-label="Sessie afsluiten"
          onClick={async () => {
            const ok = await confirm({ title: 'Sessie afsluiten?', message: 'Niet-opgeslagen sets in de huidige oefening gaan verloren.', confirmLabel: 'Afsluiten', destructive: true })
            if (ok) onExit()
          }}
          style={{ color: 'var(--red)', width: 38, height: 38 }}
        >
          <Icon name="x" size={16} />
        </button>
      </div>
    )
  }

  const isLast = currentIndex + 1 === exercises.length
  const totalRows = sets.length
  const exPct = totalRows ? (filledSetCount / totalRows) * 100 : 0
  const overallPct = ((currentIndex + 1) / exercises.length) * 100

  /* ──────────────────────────  LIVE OVERLAY  ──────────────────────────── */
  return (
    <div className="overlay anim-up" style={{ animationDuration: '.3s' }}>
      {/* top bar */}
      <div style={{ padding: '54px 16px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <button className="icon-btn" onClick={() => setMinimized(true)} aria-label="Minimaliseren"><Icon name="chevD" size={20} /></button>
        <div style={{ textAlign: 'center' }}>
          <p className="eyebrow">{template.naam}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'center', marginTop: 2 }}>
            <Icon name="clock" size={13} color="var(--text-2)" />
            <span className="num" style={{ fontSize: 17 }}>{fmtClock(elapsed)}</span>
          </div>
        </div>
        <button className="btn btn-primary" style={{ padding: '9px 16px', fontSize: 13.5 }} onClick={() => setShowFinishSheet(true)}>Klaar</button>
      </div>

      {/* overall progress */}
      <div style={{ padding: '0 16px 12px', flexShrink: 0 }}>
        <div className="bar"><i style={{ width: overallPct + '%' }} /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 7 }}>
          <span className="sub" style={{ color: 'var(--text-3)', fontSize: 12 }}>Oefening {currentIndex + 1} / {exercises.length}</span>
          <span className="sub" style={{ color: 'var(--text-3)', fontSize: 12 }}>{filledSetCount}/{totalRows} sets</span>
        </div>
      </div>

      {/* scroll body */}
      <div className="scroll" style={{ padding: '4px 16px 200px' }}>
        {/* exercise header */}
        <div className="anim-up" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <span className="chip on" style={{ marginBottom: 9 }}>{currentExercise.categorie}</span>
              <h1 className="h1 title-xl" style={{ marginTop: 9 }}>{currentExercise.oefening_naam}</h1>
            </div>
            <Ring pct={exPct} size={50} stroke={5}>
              <span className="num" style={{ fontSize: 14 }}>{filledSetCount}/{totalRows}</span>
            </Ring>
          </div>
          <div style={{ display: 'flex', gap: 16, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setShowWarmupWizard(!showWarmupWizard)}
              className={'chip' + (showWarmupWizard ? ' on' : '')}
              style={showWarmupWizard
                ? { background: 'var(--gold-soft)', color: 'var(--gold-text)', borderColor: 'var(--gold-line)' }
                : undefined}
            >
              <Icon name="flame" size={14} /> Opwarmen
            </button>
            {topSetWeight > 0 && (
              <span className="sub gold" style={{ marginLeft: 'auto' }}><b>Top {topSetWeight}kg</b></span>
            )}
          </div>
        </div>

        <div className="ms-slot">
          <MachineSetup key={currentExercise.oefening_naam} currentUser={currentUser} naam={currentExercise.oefening_naam} />
        </div>

        {showWarmupWizard && (
          <div className="card anim-up" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
              <label className="eyebrow" style={{ color: 'var(--gold-text)' }}>Doelgewicht (kg)</label>
              <input
                type="number"
                autoFocus
                value={warmupTarget}
                onChange={e => setWarmupTarget(e.target.value)}
                placeholder="100"
                className="num input-bare"
                style={{
                  background: 'transparent', border: 'none', borderBottom: '2px solid var(--gold)',
                  fontSize: 26, color: 'var(--text)', outline: 'none', width: '100%', paddingBottom: 4,
                }}
              />
            </div>
            {parseFloat(warmupTarget) > 20 && <WarmupWizard targetWeight={parseFloat(warmupTarget)} onClose={() => setShowWarmupWizard(false)} />}
          </div>
        )}

        {!showWarmupWizard && (
          <div style={{ marginBottom: 16 }}>
            <ExerciseHistory currentUser={currentUser} exerciseName={currentExercise.oefening_naam} selectedDate={selectedDate} />
          </div>
        )}

        {showPlateCalc && (
          <div className="anim-up" style={{ marginBottom: 16 }}>
            <PlateCalculator targetWeight={topSetWeight} />
          </div>
        )}

        {/* set rows */}
        <div className="card" style={{ padding: 14, marginBottom: 16 }}>
          <p className="eyebrow" style={{ marginBottom: 12 }}>Sets</p>
          <Reorder.Group axis="y" values={sets} onReorder={setSets} className="stack" style={{ '--stack': '9px' } as React.CSSProperties}>
            {sets.map((s, i) => (
              <SetRow
                key={s.id}
                index={i}
                number={workSetNumber(sets, i)}
                set={s}
                ghost={ghost?.sets_data?.[i] ? { gewicht: ghost.sets_data[i].gewicht, reps: ghost.sets_data[i].reps } : null}
                onChange={(updated) => updateSet(s.id, updated)}
                onRemove={() => removeSet(s.id)}
                showRemove={sets.length > 1}
              />
            ))}
          </Reorder.Group>
          <button className="btn btn-ghost btn-block" style={{ marginTop: 11, borderRadius: 11, fontSize: 13.5, padding: 11 }} onClick={addSet}>
            <Icon name="plus" size={16} /> Set toevoegen
          </button>
        </div>

        {/* afronding */}
        <div className="card" style={{ padding: 14, marginBottom: 16 }}>
          <p className="eyebrow" style={{ marginBottom: 12 }}>Afronding</p>
          <IntensitySelector value={intensity} onChange={setIntensity} />
          <input
            type="text"
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Notitie (optioneel)"
            className="textarea"
            aria-label="Notitie"
            style={{ marginTop: 12 }}
          />
        </div>

        {/* exercise nav */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            className="btn btn-ghost"
            disabled={currentIndex === 0}
            style={{ flex: 1 }}
            onClick={goPrev}
          >
            <Icon name="chevL" size={16} /> Vorige
          </button>
          <button
            className="btn btn-primary"
            disabled={isSaving}
            style={{ flex: 1.4 }}
            onClick={goNext}
          >
            {isSaving
              ? 'Opslaan…'
              : isLast
                ? <>Sessie afronden <Icon name="check" size={17} stroke={2.4} /></>
                : <>Volgende <Icon name="chevR" size={16} /></>}
          </button>
        </div>
      </div>

      {/* rest timer banner (existing component — preserved integration via window event) */}
      <div className="rest-dock">
        <RestTimer />
      </div>

      {/* PR celebration — wired to the existing PR detection / confetti */}
      {showPRCard && (
        <PRCard
          exercise={showPRCard.exercise}
          weight={showPRCard.weight}
          reps={showPRCard.reps}
          date={new Date().toLocaleDateString('nl-NL')}
          onClose={() => setShowPRCard(null)}
        />
      )}

      {/* finish sheet */}
      {showFinishSheet && (
        <FinishSheet
          elapsed={elapsed}
          stats={sessionStats}
          // al opgeslagen oefening zit al in stats — niet dubbel tellen
          draftSets={doneByIndex[currentIndex] !== undefined ? [] : cleanSets(sets)}
          isSaving={isSaving}
          onCancel={() => setShowFinishSheet(false)}
          onFinish={finishSession}
        />
      )}
    </div>
  )
}

/* ─────────────────────────────  FINISH SHEET  ──────────────────────────── */
function FinishSheet({
  elapsed, stats, draftSets, isSaving, onCancel, onFinish,
}: {
  elapsed: number
  stats: { exercisesDone: number; totalSets: number; totalVolume: number }
  draftSets: CleanSet[]
  isSaving: boolean
  onCancel: () => void
  onFinish: () => void
}) {
  // include the current unsaved draft in the live summary
  const draftWork = draftSets.filter(s => s.type !== 'warmup' && s.type !== 'opwarmset')
  const draftVolume = draftWork.reduce((sum, s) => sum + s.gewicht * s.reps, 0)
  const totalSets = stats.totalSets + draftSets.length
  const totalVolume = stats.totalVolume + draftVolume

  return (
    <>
      <div className="scrim anim-in" onClick={onCancel} />
      <div className="sheet anim-sheet">
        <div className="sheet-grab" />
        <div style={{ textAlign: 'center', padding: '6px 0 18px' }}>
          <p className="eyebrow">Sessie afronden</p>
          <h2 className="h1" style={{ marginTop: 6 }}>Sterk werk 💪</h2>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 18 }}>
          {([
            ['Tijd', fmtClock(elapsed), ''],
            ['Sets', String(totalSets), ''],
            ['Volume', volume(totalVolume).value, volume(totalVolume).unit],
          ] as const).map(([label, value, unit]) => (
            <div key={label} className="card flat" style={{ textAlign: 'center', padding: 14 }}>
              <p className="num" style={{ fontSize: 26, whiteSpace: 'nowrap' }}>
                {value}{unit && <span style={{ fontSize: 13, color: 'var(--text-3)', marginLeft: 2 }}>{unit}</span>}
              </p>
              <p className="stat-label" style={{ marginTop: 4 }}>{label}</p>
            </div>
          ))}
        </div>
        <button className="btn btn-primary btn-block btn-lg" disabled={isSaving} onClick={onFinish}>
          {isSaving ? 'Opslaan…' : 'Opslaan & afronden'}
        </button>
        <button className="btn btn-ghost btn-block" style={{ marginTop: 10, background: 'transparent', color: 'var(--text-3)' }} onClick={onCancel}>
          Terug naar sessie
        </button>
      </div>
    </>
  )
}
