'use client'
import { useState, useEffect, useMemo } from 'react'
import { useBackHandler } from '@/app/hooks/useBackHandler'
import { Reorder } from 'framer-motion'
import { celebrate } from '@/lib/celebrate'
import { haptic } from '@/lib/haptics'
import { supabase } from '@/lib/supabase'
import { isBarbellExercise } from '@/lib/exercises'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { useToast } from '@/app/components/ui/Toast'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { Icon } from '@/app/components/ui/titan'
import { SetRow, workSetNumber } from './SetRow'
import { IntensitySelector } from './IntensitySelector'
import WarmupWizard from './wizard/WarmupWizard'
import AdviceRow from './AdviceRow'
import PlateCalculator from './PlateCalculator'
import PRCard from './PRCard'
import RestTimer, { fmtRest, useRest } from './RestTimer'
import MachineSetup from './MachineSetup'
import ExercisePicker from './ExercisePicker'
import { nl, volume } from '@/lib/format'
import { shortDate } from '@/lib/date'
import CountUp from '@/app/components/ui/CountUp'
import { addRow, cleanSets, currentRow, emptyRow, ghostRows, isFilled, isPristine, plateTarget, rowsFromGhost, padRows, toggleDone, topGhost, withWarmup, type EditableSet, type GhostSet } from '@/lib/setRows'
import { joinNote, splitNote, type Intensity } from '@/lib/intensity'
import { adviceFor, type Advice } from '@/lib/advice'
import { targetSets } from '@/lib/coachSchema'
import { newRecord, bestOf, strongerSet } from '@/lib/records'
import { defaultRest, startRest, stopRest } from '@/lib/restTimer'
import { clearDraft, saveDraft } from '@/lib/drafts'
import { addExercise, isStarted, removeExercise, sessionEnd, setTotals, swapExercise, workSig, type ActiveSession, type ExerciseWork, type SavedExercise, type SessionDraft, type SessionState } from '@/lib/session'

export type { Template, TemplateExercise } from '@/lib/session'

interface Props {
  session: ActiveSession
  currentUser: string
  /** gaat omhoog als een ander scherm de sessie wil openen */
  openSignal: number
  onExit: () => void
  onLogSaved?: () => void
}

/** Huidige tijd; buiten het component zodat de React-linter het niet als render-werk ziet. */
const nowMs = () => Date.now()

interface Previous { sets: GhostSet[]; datum: string; note: string; intensity: Intensity | null; advice: Advice | null }

const FEEL: Record<Intensity, string> = { easy: 'makkelijk', solid: 'goed', fail: 'tot falen', failed: 'mislukt' }

function fmtClock(s: number) {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** "3 sets · 1,5 t", of zonder gewicht "3 sets · 24 reps". */
const totalsLabel = (t: { sets: number; volume: number; reps: number }) =>
  `${t.sets} ${t.sets === 1 ? 'set' : 'sets'} · ${t.volume > 0 ? `${volume(t.volume).value} ${volume(t.volume).unit}` : `${t.reps} reps`}`

export default function GuidedTemplateSession({ session, currentUser, openSignal, onExit, onLogSaved }: Props) {
  const { template, datum, plan } = session
  const { fetchHistory, saveLog, fetchBest } = useWorkoutData(currentUser)
  const toast = useToast()
  const confirm = useConfirm()
  const rest = useRest()

  const planned = useMemo(
    () => [...(template.template_oefeningen || [])].sort((a, b) => (a.volgorde ?? 0) - (b.volgorde ?? 0)),
    [template]
  )

  const [st, setSt] = useState<SessionState>(() => {
    if (session.restored) return session.restored
    const t = nowMs()
    return { currentIndex: 0, work: {}, saved: {}, startedAt: t, lastActive: t, minimized: false }
  })
  const { currentIndex, work, saved, startedAt, lastActive, minimized } = st
  // gewisseld of toegevoegd? Dan de lijst van vandaag; je schema zelf verandert niet
  const exercises = st.exercises ?? planned
  const [blank] = useState<EditableSet[]>(() => [emptyRow()])
  const [previous, setPrevious] = useState<Record<string, Previous | null>>({})
  const [isSaving, setIsSaving] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [warmup, setWarmup] = useState(false)
  const [showPRCard, setShowPRCard] = useState<SavedExercise['pr']>(null)
  const [sheet, setSheet] = useState<'finish' | 'list' | null>(null)
  const [picker, setPicker] = useState<'swap' | 'add' | null>(null)
  useBackHandler(sheet !== null, () => setSheet(null))
  const [now, setNow] = useState(nowMs)

  const setMinimized = (v: boolean) => setSt(s => ({ ...s, minimized: v }))
  // "Hervat" vanaf een ander scherm
  const [seenSignal, setSeenSignal] = useState(openSignal)
  if (seenSignal !== openSignal) { setSeenSignal(openSignal); if (minimized) setMinimized(false) }

  // Alles wat je invult direct op dit toestel bewaren: Android mag de app
  // tijdens een lange rust gewoon sluiten.
  useEffect(() => {
    if (completed) return
    const { key } = session
    saveDraft<SessionDraft>('session', currentUser, { key, template, datum, plan, state: st })
  }, [st, completed, currentUser, session, template, datum, plan])

  const ex = exercises[currentIndex]
  const cur: ExerciseWork = work[currentIndex] ?? { sets: blank, note: '', intensity: null }
  const sets = cur.sets
  const prev = ex && previous[ex.oefening_naam]

  const edit = (patch: Partial<ExerciseWork>) => setSt(s => ({
    ...s, lastActive: nowMs(),
    work: { ...s.work, [s.currentIndex]: { ...(s.work[s.currentIndex] ?? { sets: blank, note: '', intensity: null }), ...patch } },
  }))
  const setSets = (next: EditableSet[]) => edit({ sets: next })
  const goTo = (i: number) => {
    setSheet(null)
    setWarmup(false)
    setSt(s => ({ ...s, currentIndex: i, lastActive: nowMs() }))
  }

  const pickExercise = (o: { naam: string; categorie?: string | null }) => {
    const nieuw = { oefening_naam: o.naam, categorie: o.categorie }
    const mode = picker
    const kept = mode === 'swap' && isStarted(st, currentIndex)
    setPicker(null); setSheet(null); setWarmup(false)
    setSt(s => ({ ...(mode === 'swap' ? swapExercise(s, exercises, currentIndex, nieuw) : addExercise(s, exercises, exercises.length, nieuw)), lastActive: nowMs() }))
    if (kept) toast({ message: 'Je eerdere sets blijven staan', duration: 3000 })
  }
  const dropCurrent = () => {
    setPicker(null); setWarmup(false)
    setSt(s => ({ ...removeExercise(s, exercises, currentIndex), lastActive: nowMs() }))
  }

  // Android/browser "terug" tijdens de sessie: minimaliseren in plaats van de
  // app sluiten. Geminimaliseerd navigeert terug gewoon door de app.
  useBackHandler(!minimized, () => {
    if (completed) onExit()   // samenvatting: terug = klaar
    else setMinimized(true)
  })

  // Sessieklok: gerekend vanaf het starttijdstip, zodat hij klopt ook als de
  // telefoon de app pauzeert (scherm uit, andere app).
  useEffect(() => {
    if (completed) return
    const tick = () => setNow(Date.now())
    const id = setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [completed])
  const elapsed = Math.max(0, Math.floor((sessionEnd(now, lastActive) - startedAt) / 1000))

  // Vorige keer ophalen en de rijen klaarzetten. Heb je al iets ingevuld, dan blijft dat staan.
  const naam = ex?.oefening_naam
  const goalSets = targetSets(ex?.doel)
  useEffect(() => {
    if (!naam) return
    let live = true
    const i = currentIndex
    fetchHistory(naam, datum).then(list => {
      if (!live) return
      const g = list[0]
      const rows = ghostRows(g?.sets_data)
      setPrevious(p => ({ ...p, [naam]: g && rows.length ? {
        sets: rows, datum: g.datum, ...splitNote(g.notitie),
        advice: adviceFor(list.map(h => ({ datum: h.datum, sets_data: h.sets_data, intensity: splitNote(h.notitie).intensity })), datum),
      } : null }))
      setSt(s => {
        // intussen gewisseld of verschoven? Dan hoort dit niet meer op plek i
        if ((s.exercises ?? planned)[i]?.oefening_naam !== naam) return s
        const w = s.work[i]
        if ((!rows.length && !goalSets) || (w && (!isPristine(w.sets) || w.sets.length > 1 || w.sets.some(r => r.ghost)))) return s
        return { ...s, work: { ...s.work, [i]: { note: w?.note ?? '', intensity: w?.intensity ?? null, sets: padRows(rowsFromGhost(rows), goalSets) } } }
      })
    })
    return () => { live = false }
  }, [currentIndex, naam, goalSets, datum, planned, fetchHistory])

  const totals = useMemo(() => {
    const all = exercises.map((_, i) => {
      const clean = work[i] ? cleanSets(work[i].sets) : []
      return clean.length ? setTotals(clean) : null
    })
    const done = all.filter(t => t !== null)
    return {
      each: all,
      exercises: done.length,
      sets: done.reduce((n, t) => n + t.sets, 0),
      volume: done.reduce((n, t) => n + t.volume, 0),
      reps: done.reduce((n, t) => n + t.reps, 0),
    }
  }, [exercises, work])

  const filled = cleanSets(sets).length
  // begonnen oefeningen met sets die je nog niet hebt afgevinkt: die tellen niet mee
  const unticked = exercises.reduce((n, _, i) => (totals.each[i] ? n + work[i].sets.filter(s => s.ghost && !isFilled(s)).length : n), 0)
  const activeRow = currentRow(sets)
  const isLast = currentIndex + 1 >= exercises.length

  const tick = (row: EditableSet) => {
    const next = toggleDone(row)
    if (next === row) return
    const rows = sets.map(s => (s.id === row.id ? next : s))
    setSets(rows)
    if (!next.done) return
    haptic('success')
    // rusten heeft alleen zin als er nog iets komt
    if (defaultRest() > 0 && (currentRow(rows) >= 0 || !isLast)) startRest(defaultRest())
  }

  /** Slaat één oefening op als er iets nieuws is. Geeft false als dat niet lukte. */
  const saveExercise = async (i: number, quiet = false): Promise<SavedExercise | null | false> => {
    const w = work[i]
    const clean = w ? cleanSets(w.sets) : []
    if (!w || !clean.length) return null
    const note = joinNote(w.intensity, w.note)
    const sig = workSig(clean, note)
    const before = saved[i]
    if (before?.sig === sig) return before

    const name = exercises[i].oefening_naam
    const best = await fetchBest(name, before?.id)
    const { error, id } = await saveLog({
      oefening_naam: name, categorie: exercises[i].categorie, datum, username: currentUser, sets_data: clean, notitie: note,
    }, before?.id !== undefined ? String(before.id) : undefined)
    if (error) {
      toast({ message: 'Niet opgeslagen. Probeer opnieuw' })
      return false
    }
    const rec = w.intensity === 'failed' ? null : newRecord(best, bestOf(clean))
    const pr = rec ? { ...rec, exercise: name } : null
    const strong = w.intensity === 'failed' ? null : strongerSet(best, bestOf(clean))
    const entry: SavedExercise = { id: id ?? before?.id, sig, ...setTotals(clean), pr, strong }
    setSt(s => ({ ...s, saved: { ...s.saved, [i]: entry } }))
    onLogSaved?.()
    if (pr && pr.value !== before?.pr?.value) {
      void celebrate(0.7, 150)
      haptic('pr')
      if (!quiet) setShowPRCard(pr)
    } else if (strong && strong.e1rm !== before?.strong?.e1rm) {
      haptic('pr')
      if (!quiet) toast({ message: `Sterkste set ooit: ${nl(strong.weight)} kg × ${strong.reps}`, duration: 3500 })
    } else if (!quiet) haptic('success')
    return entry
  }

  const goNext = async () => {
    if (isSaving) return
    if (isLast) { setSheet('finish'); return }
    if (filled === 0) {
      const ok = await confirm({
        title: 'Oefening overslaan?',
        message: 'Je hebt nog geen set afgevinkt. Je kunt hier altijd naar terug.',
        confirmLabel: 'Overslaan',
      })
      if (!ok) return
    } else {
      setIsSaving(true)
      const ok = await saveExercise(currentIndex)
      setIsSaving(false)
      if (ok === false) return
    }
    goTo(currentIndex + 1)
  }

  /** De planning pas afvinken als er echt getraind is. */
  const closePlan = async () => {
    if (!plan) {
      // zelf een schema gestart: dan is je weekschema voor die dag ook klaar
      if (!template.id) return
      const { error } = await supabase.from('workout_schedule').insert({ username: currentUser, template_id: template.id, scheduled_date: datum, is_completed: true })
      if (error) console.error('Planning afvinken mislukt:', error)
      return
    }
    const { error } = plan.recurring
      ? await supabase.from('workout_schedule').insert({ username: currentUser, template_id: plan.template_id, scheduled_date: datum, is_completed: true })
      : await supabase.from('workout_schedule').update({ is_completed: true }).eq('id', plan.id)
    if (error) console.error('Planning afvinken mislukt:', error)
  }

  const finishSession = async () => {
    if (isSaving) return
    setIsSaving(true)
    // álle oefeningen, niet alleen degene die nu open staat
    let count = 0
    for (let i = 0; i < exercises.length; i++) {
      const r = await saveExercise(i, true)
      if (r === false) { setIsSaving(false); return }
      if (r) count++
    }
    const endedAt = sessionEnd(nowMs(), lastActive)
    setNow(endedAt)
    if (count > 0) await Promise.all([saveSessionTime(endedAt), closePlan()])
    clearDraft('session')
    stopRest()
    setIsSaving(false)
    setSheet(null)
    setCompleted(true)
    onLogSaved?.()
  }

  /**
   * Trainingstijd opslaan (workout_sessions), zodat de minuten in de Vandaag-kaart,
   * het weekoverzicht en de badges meetellen. Niet als de losse sessie-timer op het
   * dashboard al loopt (die slaat zelf op; anders tellen minuten dubbel), en niet
   * voor sessies korter dan een minuut. Offline gaat dit via de wachtrij.
   */
  const saveSessionTime = async (endedAt: number) => {
    if (endedAt - startedAt < 60_000) return
    let manualTimerRunning = false
    try { manualTimerRunning = JSON.parse(localStorage.getItem('titan_session_timer') || 'null') !== null } catch { /* ignore */ }
    if (manualTimerRunning) return
    const { error } = await supabase.from('workout_sessions').insert({
      username: currentUser,
      datum,
      started_at: new Date(startedAt).toISOString(),
      ended_at: new Date(endedAt).toISOString(),
    })
    if (error) {
      console.error('Trainingstijd opslaan mislukt:', error)
      toast({ message: 'Sets opgeslagen, trainingstijd niet' })
    }
  }

  const discard = async () => {
    const unsaved = exercises.some((_, i) => {
      const clean = work[i] ? cleanSets(work[i].sets) : []
      return clean.length > 0 && saved[i]?.sig !== workSig(clean, joinNote(work[i].intensity, work[i].note))
    })
    const ok = await confirm(unsaved
      ? { title: 'Sessie weggooien?', message: 'Er staan sets in die nog niet zijn opgeslagen. Open de sessie en kies Klaar om ze te bewaren.', confirmLabel: 'Weggooien', destructive: true }
      : { title: 'Sessie afsluiten?', message: totals.exercises ? 'Je opgeslagen sets blijven staan.' : 'Je hebt nog niks gelogd.', confirmLabel: 'Afsluiten' })
    if (!ok) return
    if (Object.keys(saved).length > 0) await Promise.all([saveSessionTime(sessionEnd(nowMs(), lastActive)), closePlan()])
    clearDraft('session')
    stopRest()
    onExit()
  }

  /* ─────────────────────────  COMPLETED SUMMARY  ───────────────────────── */
  if (completed) {
    const prs = Object.values(saved).flatMap(e => (e.pr ? [e.pr] : []))
    const v = volume(totals.volume)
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
              {totals.exercises} van {exercises.length} {exercises.length === 1 ? 'oefening' : 'oefeningen'} gedaan
            </p>
          </div>

          <div className="anim-up d1 gs-stats">
            <div className="card flat"><p className="num">{fmtClock(elapsed)}</p><p className="stat-label">Tijd</p></div>
            <div className="card flat"><p className="num"><CountUp value={totals.sets} /></p><p className="stat-label">Sets</p></div>
            {totals.volume > 0 ? (
              <div className="card flat">
                <p className="num">
                  <CountUp value={v.unit === 't' ? Math.round(totals.volume / 100) / 10 : Math.round(totals.volume)} format={n => nl(n, v.unit === 't' ? 1 : 0)} />
                  <small>{v.unit}</small>
                </p>
                <p className="stat-label">Volume</p>
              </div>
            ) : (
              <div className="card flat"><p className="num"><CountUp value={totals.reps} /></p><p className="stat-label">Reps</p></div>
            )}
          </div>

          {prs.length > 0 && (
            <div className="anim-up d2 pr-card" style={{ borderRadius: 'var(--r-card)', padding: 'var(--cardpad)', marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
                <Icon name="trophy" size={15} color="var(--gold-text)" />
                <p className="eyebrow" style={{ color: 'var(--gold-text)' }}>{prs.length} {prs.length === 1 ? 'nieuw record' : 'nieuwe records'}</p>
              </div>
              <div className="stack" style={{ '--stack': '8px' } as React.CSSProperties}>
                {prs.map(pr => (
                  <div key={pr.exercise} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <span className="sub" style={{ color: 'var(--text)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pr.exercise}</span>
                    <span className="num gold" style={{ fontSize: 15, flexShrink: 0 }}>{pr.unit === 'kg' ? `${nl(pr.value)} kg × ${pr.reps}` : `${pr.value} reps`}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {totals.exercises > 0 && (
            <div className="card list anim-up d3" style={{ marginBottom: 18 }}>
              {exercises.map((e, i) => {
                const done = totals.each[i]
                return (
                  <div key={i} className="list-row" style={{ cursor: 'default' }}>
                    <span className="ex-idx num" style={done ? { background: 'var(--accent-soft)', color: 'var(--accent-text)' } : undefined}>
                      {done ? <Icon name="check" size={13} stroke={2.6} /> : i + 1}
                    </span>
                    <div className="row-main">
                      <p className="row-title" style={{ fontSize: 14.5, color: done ? 'var(--text)' : 'var(--text-3)' }}>{e.oefening_naam}</p>
                      <p className="row-meta">{done ? totalsLabel(done) : 'Overgeslagen'}</p>
                    </div>
                    {saved[i]?.pr ? <Icon name="trophy" size={16} color="var(--gold-text)" /> : saved[i]?.strong && <span className="tag accent">Sterker</span>}
                  </div>
                )
              })}
            </div>
          )}

          <button className="btn btn-primary btn-block btn-lg anim-up d4" onClick={onExit}>Klaar</button>
        </div>
      </div>
    )
  }

  if (!ex) return null

  /* ── MINIMISED → picture-in-picture pill (session keeps running) ── */
  if (minimized) {
    return (
      <div className="gs-pill anim-up">
        <button type="button" className="gs-pill-main" onClick={() => setMinimized(false)} aria-label="Hervat sessie">
          <span style={{ width: 9, height: 9, borderRadius: 99, background: rest.active ? 'var(--gold)' : 'var(--accent)', animation: 'pulse-dot 1.2s infinite', flexShrink: 0 }} />
          <span style={{ minWidth: 0, flex: 1 }}>
            <span className="eyebrow" style={{ display: 'block', color: rest.active ? 'var(--gold-text)' : 'var(--accent-text)' }}>
              {rest.active ? `Rust · ${fmtRest(rest.seconds)}` : `Sessie loopt · ${fmtClock(elapsed)}`}
            </span>
            <span className="gs-pill-t">{ex.oefening_naam} · {currentIndex + 1}/{exercises.length}</span>
          </span>
          <Icon name="chevD" size={18} color="var(--accent-text)" style={{ transform: 'rotate(180deg)', flexShrink: 0 }} />
        </button>
        <button className="icon-btn" aria-label="Sessie afsluiten" onClick={discard} style={{ color: 'var(--red)', width: 40, height: 40 }}>
          <Icon name="x" size={16} />
        </button>
      </div>
    )
  }

  const prevInfo = prev && [`Vorige keer ${shortDate(prev.datum)}`, prev.intensity && FEEL[prev.intensity]].filter(Boolean).join(' · ')

  /* ──────────────────────────  LIVE OVERLAY  ──────────────────────────── */
  return (
    <div className="overlay anim-up" style={{ animationDuration: '.3s' }}>
      {/* top bar */}
      <div className="gs-top">
        <button className="icon-btn" onClick={() => setMinimized(true)} aria-label="Minimaliseren"><Icon name="chevD" size={20} /></button>
        <div style={{ textAlign: 'center', minWidth: 0 }}>
          <p className="eyebrow" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{template.naam}</p>
          <span className="num" style={{ fontSize: 17 }}>{fmtClock(elapsed)}</span>
        </div>
        <button className="btn btn-soft btn-sm" onClick={() => setSheet('finish')}>Klaar</button>
      </div>

      {/* voortgang: één streepje per oefening */}
      <button type="button" className="gs-progress" onClick={() => setSheet('list')} aria-label={`Oefening ${currentIndex + 1} van ${exercises.length}. Toon alle oefeningen`}>
        <span className="gs-segs" aria-hidden="true">
          {exercises.map((_, i) => {
            const rows = work[i]?.sets ?? []
            const n = rows.length ? Math.min(1, cleanSets(rows).length / rows.length) : 0
            return <span key={i} className={i === currentIndex ? 'on' : ''}><i style={{ width: `${n * 100}%` }} /></span>
          })}
        </span>
        <span className="gs-progress-t">Oefening {currentIndex + 1} van {exercises.length} <Icon name="chevD" size={13} /></span>
      </button>

      {/* scroll body */}
      <div className="scroll gs-body" key={currentIndex}>
        <div style={{ marginBottom: 14 }}>
          <div className="gs-title">
            <h1 className="h1 title-xl">{ex.oefening_naam}</h1>
            <button type="button" className="chip" onClick={() => setPicker('swap')} aria-label={`${ex.oefening_naam} wisselen voor een andere oefening`}>
              <Icon name="swap" size={14} /> Wissel
            </button>
          </div>
          <p className="sub" style={{ marginTop: 5, color: 'var(--text-3)', minHeight: 20 }}>
            {prev ? prevInfo : prev === null ? 'Eerste keer. Vul in wat je doet.' : ' '}
          </p>
          {ex.doel && <p className="gs-goal"><Icon name="target" size={14} /> Doel: {ex.doel}</p>}
          {prev?.note && <p className="sub gs-note">&ldquo;{prev.note}&rdquo;</p>}
        </div>

        <div className="ms-slot">
          <MachineSetup key={ex.oefening_naam} currentUser={currentUser} naam={ex.oefening_naam} />
        </div>

        {/* set rows */}
        <div className="card gs-sets">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
            <p className="eyebrow">Sets <span className="num" style={{ marginLeft: 4, color: 'var(--text)' }}>{filled}/{sets.length}</span></p>
            <button
              type="button"
              onClick={() => setWarmup(!warmup)}
              className={'chip' + (warmup ? ' on' : '')}
              aria-pressed={warmup}
            >
              <Icon name="flame" size={13} /> Opwarmen
            </button>
          </div>
          {warmup && (
            <WarmupWizard
              start={sets.find(s => s.ghost?.was)?.ghost?.gewicht ?? topGhost(prev?.sets ?? [])}
              barbell={isBarbellExercise(ex.oefening_naam)}
              onAdd={steps => setSets(withWarmup(sets, steps))}
              onClose={() => setWarmup(false)}
            />
          )}
          {prev?.advice && <AdviceRow advice={prev.advice} sets={sets} onSets={setSets} />}
          <Reorder.Group axis="y" values={sets} onReorder={setSets} className="stack" style={{ '--stack': '12px' } as React.CSSProperties}>
            {sets.map((s, i) => (
              <SetRow
                key={s.id}
                index={i}
                number={workSetNumber(sets, i)}
                set={s}
                active={i === activeRow}
                onToggle={() => tick(s)}
                onChange={u => setSets(sets.map(x => (x.id === s.id ? u : x)))}
                onRemove={() => setSets(sets.filter(x => x.id !== s.id))}
                showRemove={sets.length > 1}
              />
            ))}
          </Reorder.Group>
          <button className="btn btn-ghost btn-block" style={{ marginTop: 14, borderRadius: 11, fontSize: 13.5, padding: 11 }} onClick={() => setSets(addRow(sets))}>
            <Icon name="plus" size={16} /> Set toevoegen
          </button>
          {prev && isPristine(sets) && (
            <p className="gs-hint">Grijs is wat je vorige keer deed. Tik op het vinkje om het over te nemen, of typ iets anders.</p>
          )}
        </div>

        {isBarbellExercise(ex.oefening_naam) && <PlateCalculator targetWeight={plateTarget(sets)} />}

        {/* afronding */}
        <div className="card" style={{ padding: 14 }}>
          <p className="eyebrow" style={{ marginBottom: 12 }}>Hoe ging het?</p>
          <IntensitySelector value={cur.intensity} onChange={v => edit({ intensity: v })} />
          <input
            type="text"
            value={cur.note}
            onChange={e => edit({ note: e.target.value })}
            placeholder="Notitie (optioneel)"
            className="textarea"
            aria-label="Notitie"
            style={{ marginTop: 12 }}
          />
        </div>
      </div>

      {/* altijd onder je duim: rust en verder */}
      <div className="rest-dock">
        <RestTimer />
        <div className="gs-nav">
          <button className="btn btn-ghost" disabled={currentIndex === 0 || isSaving} onClick={() => goTo(currentIndex - 1)} aria-label="Vorige oefening">
            <Icon name="chevL" size={18} />
          </button>
          <button className="btn btn-primary" disabled={isSaving} onClick={goNext}>
            {isSaving
              ? 'Opslaan…'
              : isLast
                ? <>Sessie afronden <Icon name="check" size={17} stroke={2.4} /></>
                : <><span className="gs-next">Volgende: {exercises[currentIndex + 1].oefening_naam}</span> <Icon name="chevR" size={16} /></>}
          </button>
        </div>
      </div>

      {picker && (
        <ExercisePicker
          title={picker === 'swap' ? 'Wissel oefening' : 'Oefening toevoegen'}
          sub={picker === 'swap'
            ? isStarted(st, currentIndex) ? `Wat je al deed van ${ex.oefening_naam} blijft staan.` : `In plaats van ${ex.oefening_naam}, alleen vandaag.`
            : 'Komt achteraan, alleen vandaag.'}
          like={picker === 'swap' ? { naam: ex.oefening_naam, categorie: ex.categorie } : undefined}
          exclude={exercises.map(e => e.oefening_naam)}
          currentUser={currentUser}
          onPick={pickExercise}
          onClose={() => setPicker(null)}
          footer={picker === 'swap' && exercises.length > 1 && !isStarted(st, currentIndex) && (
            <button type="button" className="btn btn-ghost btn-block" style={{ color: 'var(--red-text, var(--red))' }} onClick={dropCurrent}>
              <Icon name="trash" size={15} /> Vandaag overslaan
            </button>
          )}
        />
      )}

      {showPRCard && (
        <PRCard
          exercise={showPRCard.exercise}
          value={showPRCard.value}
          unit={showPRCard.unit}
          reps={showPRCard.reps}
          date={new Date().toLocaleDateString('nl-NL')}
          onClose={() => setShowPRCard(null)}
        />
      )}

      {sheet && (
        <>
          <div className="scrim anim-in" onClick={() => setSheet(null)} />
          <div className="sheet anim-sheet" role="dialog" aria-label={sheet === 'list' ? 'Oefeningen' : 'Sessie afronden'}>
            <div className="sheet-grab" />
            {sheet === 'list' ? (
              <>
                <h2 className="h2" style={{ padding: '2px 0 12px' }}>Oefeningen</h2>
                <ExerciseList exercises={exercises} totals={totals.each} current={currentIndex} onPick={goTo} />
                <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 14 }} onClick={() => setPicker('add')}>
                  <Icon name="plus" size={16} /> Oefening toevoegen
                </button>
              </>
            ) : (
              <>
                <div style={{ textAlign: 'center', padding: '6px 0 18px' }}>
                  <p className="eyebrow">Sessie afronden</p>
                  <h2 className="h1" style={{ marginTop: 6 }}>
                    {totals.exercises === 0 ? 'Nog niks gelogd' : totals.exercises === exercises.length ? 'Alles gedaan' : `${totals.exercises} van ${exercises.length} gedaan`}
                  </h2>
                </div>
                <div className="gs-stats">
                  <div className="card flat"><p className="num">{fmtClock(elapsed)}</p><p className="stat-label">Tijd</p></div>
                  <div className="card flat"><p className="num">{totals.sets}</p><p className="stat-label">Sets</p></div>
                  {totals.volume > 0
                    ? <div className="card flat"><p className="num">{volume(totals.volume).value}<small>{volume(totals.volume).unit}</small></p><p className="stat-label">Volume</p></div>
                    : <div className="card flat"><p className="num">{totals.reps}</p><p className="stat-label">Reps</p></div>}
                </div>
                {unticked > 0 && (
                  <p className="gs-hint" style={{ margin: '-6px 0 16px' }}>
                    {unticked === 1 ? '1 klaargezette set is niet afgevinkt en telt niet mee.' : `${unticked} klaargezette sets zijn niet afgevinkt en tellen niet mee.`}
                  </p>
                )}
                {totals.exercises > 0 && totals.exercises < exercises.length && (
                  <div style={{ marginBottom: 16 }}>
                    <p className="stat-label" style={{ marginBottom: 6 }}>Nog open</p>
                    <ExerciseList exercises={exercises} totals={totals.each} current={-1} onPick={goTo} openOnly />
                  </div>
                )}
                <button className="btn btn-primary btn-block btn-lg" disabled={isSaving} onClick={totals.exercises ? finishSession : () => setSheet(null)}>
                  {isSaving ? 'Opslaan…' : totals.exercises ? 'Opslaan & afronden' : 'Terug naar sessie'}
                </button>
                <button className="btn btn-ghost btn-block" style={{ marginTop: 10, background: 'transparent', color: 'var(--text-3)' }} onClick={totals.exercises ? () => setSheet(null) : discard}>
                  {totals.exercises ? 'Terug naar sessie' : 'Sessie weggooien'}
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function ExerciseList({ exercises, totals, current, onPick, openOnly }: {
  exercises: { oefening_naam: string }[]
  totals: ({ sets: number; volume: number; reps: number } | null)[]
  current: number
  onPick: (i: number) => void
  openOnly?: boolean
}) {
  return (
    <div className="card list gs-list">
      {exercises.map((e, i) => {
        const done = totals[i]
        if (openOnly && done) return null
        return (
          <button key={i} type="button" className="list-row" onClick={() => onPick(i)} aria-current={i === current || undefined}>
            <span className="ex-idx num" style={done || i === current ? { background: 'var(--accent-soft)', color: 'var(--accent-text)' } : undefined}>
              {done ? <Icon name="check" size={13} stroke={2.6} /> : i + 1}
            </span>
            <span className="row-main">
              <span className="row-title" style={{ display: 'block', fontSize: 14.5 }}>{e.oefening_naam}</span>
              {!openOnly && <span className="row-meta" style={{ display: 'block' }}>{done ? totalsLabel(done) : i === current ? 'Nu bezig' : 'Nog niet gedaan'}</span>}
            </span>
            <Icon name="chevR" size={16} color="var(--text-3)" />
          </button>
        )
      })}
    </div>
  )
}
