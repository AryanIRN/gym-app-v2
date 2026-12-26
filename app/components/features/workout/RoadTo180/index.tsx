'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { nameMatch } from '@/lib/logs'
import {
  WarRoomConfig, fetchWarRoomConfig, getPhaseIndexForDate, phaseLabel, fmtPhaseDates,
  DEFAULT_WAR_ROOM_CONFIG, starterWarRoomConfig,
} from './config'
import ConfigEditor from './ConfigEditor'
import { RestPill, StepCard, ProgressCard, TacticalHeader, ClimbCard } from './Components'
import { Icon, SubBack } from '@/app/components/ui/titan'
import { shortDate, todayLocal } from '@/lib/date'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { useToast } from '@/app/components/ui/Toast'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import PRCard from '@/app/components/features/workout/PRCard'
import { buildLogs, buildSteps, NO_WORK, planRows, roadRecord, tickAll, type RoadWork } from '@/lib/warRoom'
import { currentRow, ghostRows, isFilled, type EditableSet, type GhostSet } from '@/lib/setRows'
import { bestOf, newRecord, type NewRecord } from '@/lib/records'
import { exerciseKey } from '@/lib/exercises'
import { clearDraft, loadDraft, saveDraft } from '@/lib/drafts'
import { getRest, startRest, stopRest } from '@/lib/restTimer'
import { celebrate } from '@/lib/celebrate'
import { haptic } from '@/lib/haptics'

/** Lopende War Room-training, bewaard op dit toestel. */
interface RoadDraft { datum: string; key: string; phase: number; step: number; work: RoadWork }
const DRAFT_MAX_AGE = 7 * 86_400_000

/** Hoort bij precies deze fase: pas je het plan aan, dan begin je opnieuw. */
const phaseKey = (cfg: WarRoomConfig, i: number) => JSON.stringify([cfg.exercise, cfg.goal, cfg.phases[i]])

export default function RoadTo180({ currentUser, onBack }: { currentUser: string; onBack: () => void }) {
  const [config, setConfig] = useState<WarRoomConfig | null>(null)
  const [configLoaded, setConfigLoaded] = useState(false)
  const [showConfig, setShowConfig] = useState(false)
  const [record, setRecord] = useState(0)
  // Fase volgens de kalender; met de knoppen kies je er een andere.
  const [currentPhase, setCurrentPhase] = useState(0)
  const [activeStep, setActiveStep] = useState(0)
  const [work, setWork] = useState<RoadWork>(NO_WORK)
  const [datum, setDatum] = useState(todayLocal)
  const [adjusting, setAdjusting] = useState<number | null>(null)
  const [prevAcc, setPrevAcc] = useState<{ naam: string; sets: GhostSet[] } | null>(null)
  const [exercises, setExercises] = useState<{ naam: string; categorie: string }[]>([])
  const [loading, setLoading] = useState(false)
  const [closed, setClosed] = useState(false)
  const [prCard, setPrCard] = useState<(NewRecord & { exercise: string }) | null>(null)
  const { fetchGhostRecord, fetchExercises, fetchBest, saveLog } = useWorkoutData(currentUser)
  const confirm = useConfirm()
  const toast = useToast()

  const reset = (phase: number) => {
    setCurrentPhase(phase); setWork(NO_WORK); setActiveStep(0); setAdjusting(null); setDatum(todayLocal())
    clearDraft('warroom')
    stopRest()
  }
  const started = work.done.length > 0 || Object.values(work.rows).some(r => r.some(isFilled))

  const autoPhase = useMemo(() => (config ? getPhaseIndexForDate(config) : 0), [config])

  const switchPhase = async (f: number) => {
    if (!config || f === currentPhase) return
    const ok = !started || await confirm({ title: `Naar ${phaseLabel(config.phases[f], f)}?`, message: 'De sets die je nu hebt afgevinkt gaan weg.', confirmLabel: 'Wisselen', destructive: true })
    if (ok) reset(f)
  }

  // instellingen, je record op precies deze oefening, en een training die nog openstond
  useEffect(() => {
    let live = true
    const init = async () => {
      // Geen opgeslagen config: de eigenaar houdt het originele Road to
      // 180-protocol, alle andere gebruikers starten leeg (setup-scherm).
      const cfg = await fetchWarRoomConfig(currentUser)
        ?? (currentUser === 'Aryan' ? DEFAULT_WAR_ROOM_CONFIG : null)
      if (!live) return
      if (cfg) {
        const d = loadDraft<RoadDraft>('warroom', currentUser, DRAFT_MAX_AGE)?.data
        if (d && cfg.phases[d.phase] && d.key === phaseKey(cfg, d.phase)) {
          setCurrentPhase(d.phase); setWork(d.work); setActiveStep(d.step); setDatum(d.datum)
        } else setCurrentPhase(getPhaseIndexForDate(cfg))
      }
      setConfig(cfg)
      setConfigLoaded(true)
    }
    init()
    return () => { live = false }
  }, [currentUser])

  const lift = config?.exercise
  useEffect(() => {
    if (!lift) return
    let live = true
    supabase.from('logs').select('sets_data, notitie').eq('username', currentUser).ilike('oefening_naam', nameMatch(lift))
      .then(({ data }) => { if (live && data) setRecord(roadRecord(data).weight) })
    return () => { live = false }
  }, [currentUser, lift])

  useEffect(() => {
    let live = true
    fetchExercises().then(d => { if (live) setExercises(d) })
    return () => { live = false }
  }, [fetchExercises])

  const handleConfigSaved = (cfg: WarRoomConfig) => {
    const same = config && phaseKey(cfg, currentPhase) === phaseKey(config, currentPhase)
    setConfig(cfg)
    if (!same) reset(getPhaseIndexForDate(cfg))
    setShowConfig(false)
  }

  const ph = config?.phases[currentPhase] ?? null
  const isBossPhase = ph?.kind === 'boss'
  const isDeload = ph?.kind === 'deload'

  const daysLeft = useMemo(() => {
    if (!config) return 0
    const [y, m, d] = config.targetDate.split('-').map(Number)
    const target = new Date(y, (m || 1) - 1, d || 1)
    return Math.max(0, Math.ceil((target.getTime() - new Date().getTime()) / (1000 * 3600 * 24)))
  }, [config])

  // extra oefening: de naam zoals hij in de lijst staat, met je gewicht van vorige keer
  const accTyped = ph?.accessory.trim() ?? ''
  const accListed = exercises.find(e => exerciseKey(e.naam) === exerciseKey(accTyped))
  const accName = accListed?.naam ?? accTyped
  useEffect(() => {
    if (!accName) return
    let live = true
    fetchGhostRecord(accName, datum).then(g => { if (live) setPrevAcc({ naam: accName, sets: ghostRows(g?.sets_data) }) })
    return () => { live = false }
  }, [accName, datum, fetchGhostRecord])

  const goal = config?.goal ?? 0
  const steps = useMemo(
    () => (ph ? buildSteps(ph, goal, prevAcc?.naam === accName ? prevAcc.sets : []) : []),
    [ph, goal, prevAcc, accName],
  )
  const planned = useMemo(() => steps.map(planRows), [steps])
  const rowsOf = (i: number): EditableSet[] => work.rows[i] ?? planned[i]

  // wat je afvinkt direct bewaren: Android mag de app tijdens een lange rust sluiten
  useEffect(() => {
    if (!config || !started || closed) return
    saveDraft<RoadDraft>('warroom', currentUser, { datum, key: phaseKey(config, currentPhase), phase: currentPhase, step: activeStep, work })
  }, [config, started, closed, currentUser, datum, currentPhase, activeStep, work])

  const setRows = (i: number, rows: EditableSet[]) => setWork(w => ({ ...w, rows: { ...w.rows, [i]: rows } }))
  const openStep = (i: number) => { setActiveStep(i); setAdjusting(null) }

  const nextOpen = (from: number, done: number[]) => {
    for (let k = 1; k <= steps.length; k++) { const i = (from + k) % steps.length; if (!done.includes(i)) return i }
    return -1
  }

  const completeStep = (i: number) => {
    const rows = rowsOf(i)
    const allTicked = rows.length > 0 && rows.every(r => r.done)
    const done = work.done.includes(i) ? work.done : [...work.done, i]
    const first = done !== work.done
    setWork(w => ({ ...w, done, rows: { ...w.rows, [i]: tickAll(rows) } }))
    const next = nextOpen(i, done)
    openStep(next)
    haptic('success')
    // vinkte je de laatste set zelf af, dan loopt de rust al
    if (first && next >= 0 && steps[i].sets.length && !(allTicked && getRest().active)) startRest(steps[i].rest)
  }

  const openCount = steps.filter((s, i) => s.sets.length > 0 && !work.done.includes(i)).length

  const finish = async () => {
    if (!config || !ph || loading) return
    if (openCount > 0) {
      const ok = await confirm({
        title: 'Training opslaan?',
        message: `${openCount === 1 ? 'Er staat nog 1 stap open' : `Er staan nog ${openCount} stappen open`}. Alleen de sets die je hebt afgevinkt worden opgeslagen.`,
        confirmLabel: 'Opslaan',
      })
      if (!ok) return
    }
    setLoading(true)
    const logs = buildLogs(steps, work, ph.name)
    const fail = () => { setLoading(false); toast({ message: 'Niet opgeslagen. Je sets staan er nog' }) }
    let rec: NewRecord | null = null

    if (logs.main.length) {
      const best = await fetchBest(config.exercise, work.mainId)
      const { error, id } = await saveLog({
        username: currentUser, datum, oefening_naam: config.exercise, categorie: config.category || 'Overig', sets_data: logs.main, notitie: logs.note,
      }, work.mainId === undefined ? undefined : String(work.mainId))
      if (error) return fail()
      // lukt de extra oefening hierna niet, dan mag deze niet nog een keer
      setWork(w => ({ ...w, mainId: id ?? w.mainId }))
      rec = newRecord(best, bestOf(logs.main))
    }
    if (logs.acc.length) {
      const { error, id } = await saveLog({
        username: currentUser, datum, oefening_naam: accName, categorie: accListed?.categorie || 'Overig', sets_data: logs.acc, notitie: logs.accNote,
      }, work.accId === undefined ? undefined : String(work.accId))
      if (error) return fail()
      setWork(w => ({ ...w, accId: id ?? w.accId }))
    }

    setClosed(true)
    clearDraft('warroom')
    stopRest()
    if (rec) {
      void celebrate(0.7, 150)
      haptic('pr')
      setPrCard({ ...rec, exercise: config.exercise })
      return // blijft op "bezig" staan; de kaart sluit het scherm
    }
    haptic('success')
    toast({ message: 'Training opgeslagen', duration: 2500 })
    onBack()
  }

  // "De klim" — top single per fase, used purely for the bar-chart card.
  const ladder = useMemo(() => {
    if (!config) return []
    return config.phases.map((p, i) => ({
      label: phaseLabel(p, i),
      weight: p.kind === 'boss' ? config.goal : p.topSingle,
      active: i === currentPhase,
    }))
  }, [config, currentPhase])

  if (showConfig) {
    return (
      <ConfigEditor
        currentUser={currentUser}
        config={config ?? starterWarRoomConfig(todayLocal())}
        onClose={() => setShowConfig(false)}
        onSaved={handleConfigSaved}
      />
    )
  }

  if (!configLoaded) {
    return (
      <div className="page stack">
        <SubBack onBack={onBack} />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skel" style={{ height: i === 1 ? 180 : 90 }} />
        ))}
      </div>
    )
  }

  // Nog geen eigen protocol: lege start met uitleg i.p.v. andermans schema.
  if (!config || !ph) {
    return (
      <div className="page stack">
        <SubBack onBack={onBack} />
        <div className="card anim-up" style={{ textAlign: 'center', padding: '36px 24px' }}>
          <div style={{
            width: 64, height: 64, borderRadius: 20, margin: '0 auto 16px',
            background: 'var(--gold-soft)', border: '1px solid var(--gold-line)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon name="swords" size={28} color="var(--gold-text)" />
          </div>
          <p className="eyebrow" style={{ color: 'var(--gold-text)', letterSpacing: '0.2em' }}>War room</p>
          <h1 className="h1" style={{ marginTop: 8 }}>Kies je eindbaas</h1>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 10, maxWidth: 300, marginInline: 'auto' }}>
            Stel een oefening en doelgewicht in, en bouw je eigen fase-protocol richting D-day —
            of laat de Coach er een maken op basis van je echte progressie.
          </p>
          <button
            onClick={() => setShowConfig(true)}
            className="btn btn-block btn-lg"
            style={{
              marginTop: 22, background: 'var(--gold)', color: 'var(--on-gold)',
            }}
          >
            Stel je doel in
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="page stack" data-roadwar>
      <TacticalHeader
        name={ph.name}
        dates={fmtPhaseDates(ph)}
        focus={ph.focus}
        daysLeft={daysLeft}
        isBoss={isBossPhase}
        onBack={onBack}
        onConfig={() => setShowConfig(true)}
      />

      {/* phase selector */}
      <div className="seg anim-up" style={{ gap: 4 }}>
        {config.phases.map((p, f) => {
          const isCurrent = currentPhase === f
          const isAuto = autoPhase === f
          const tint = p.kind === 'boss' ? 'var(--gold)' : p.kind === 'deload' ? 'var(--green)' : 'var(--accent-fill)'
          return (
            <button
              key={f}
              onClick={() => switchPhase(f)}
              className={isCurrent ? 'on' : ''}
              style={{
                position: 'relative', fontSize: 10, letterSpacing: '0.06em', fontWeight: 800,
                textTransform: 'uppercase',
                background: isCurrent ? tint : undefined,
                color: isCurrent ? (p.kind === 'boss' ? 'var(--on-gold)' : p.kind === 'deload' ? '#06130B' : 'var(--on-accent)') : undefined,
              }}
            >
              {phaseLabel(p, f)}
              {isAuto && (
                <span
                  title="Huidige fase volgens kalender"
                  style={{
                    position: 'absolute', top: 4, right: 5, width: 6, height: 6, borderRadius: 999,
                    background: 'var(--gold)', boxShadow: '0 0 6px var(--gold-glow)',
                  }}
                />
              )}
            </button>
          )
        })}
      </div>
      {started && datum !== todayLocal() ? (
        <div className="road-note anim-up">
          <span>Je training van {shortDate(datum)} staat nog open.</span>
          <button type="button" className="chip" onClick={async () => {
            if (await confirm({ title: 'Opnieuw beginnen?', message: `De sets van ${shortDate(datum)} gaan weg.`, confirmLabel: 'Opnieuw', destructive: true })) reset(autoPhase)
          }}>Opnieuw</button>
        </div>
      ) : currentPhase !== autoPhase && (
        <div className="road-note anim-up">
          <span>Je bekijkt {phaseLabel(ph, currentPhase)}, vandaag is {phaseLabel(config.phases[autoPhase], autoPhase)}.</span>
          <button type="button" className="chip" onClick={() => switchPhase(autoPhase)}>
            Naar nu <Icon name="arrowR" size={14} color="var(--gold-text)" />
          </button>
        </div>
      )}

      <ProgressCard currentPR={record} goal={config.goal} base={config.baseWeight} isBoss={isBossPhase} isDeload={isDeload} />

      <section className="stack" style={{ '--stack': '10px' } as React.CSSProperties} aria-label="Stappen van vandaag">
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 4px 0' }}>
          <p className="eyebrow">Training van vandaag</p>
          <p className="eyebrow num">{work.done.length}/{steps.length}</p>
        </div>
        {steps.map((step, i) => (
          <StepCard
            key={`${currentPhase}-${i}`}
            index={i}
            step={step}
            isBoss={isBossPhase}
            isActive={activeStep === i}
            isDone={work.done.includes(i)}
            rows={rowsOf(i)}
            adjusting={adjusting === i}
            onAdjust={() => setAdjusting(i)}
            onRows={rows => setRows(i, rows)}
            onTicked={rows => {
              haptic('success')
              if (currentRow(rows) >= 0 || nextOpen(i, [...work.done, i]) >= 0) startRest(step.rest)
            }}
            signal={work.signals[i]}
            onSignal={sig => setWork(w => {
              const { [i]: _old, ...rest } = w.signals
              void _old
              return { ...w, signals: sig ? { ...rest, [i]: sig } : rest }
            })}
            isPR={!!work.prs[i]}
            onIsPRChange={v => setWork(w => ({ ...w, prs: { ...w.prs, [i]: v } }))}
            onOpen={() => openStep(i)}
            onComplete={() => completeStep(i)}
          />
        ))}
        {started && (
          <button type="button" onClick={finish} disabled={loading} className={`btn btn-block btn-lg${openCount > 0 ? ' btn-ghost' : ''}`} style={{
            marginTop: 16,
            ...(openCount > 0 ? {} : isBossPhase ? { background: 'var(--gold)', color: 'var(--on-gold)' } : { background: 'var(--accent-fill)', color: 'var(--on-accent)' }),
          }}>
            {loading ? 'Opslaan…' : openCount > 0 ? 'Nu al opslaan' : <>Training opslaan <Icon name="check" size={17} stroke={2.4} /></>}
          </button>
        )}
      </section>

      <ClimbCard ladder={ladder} goal={config.goal} />

      <RestPill />
      {prCard && (
        <PRCard
          exercise={prCard.exercise} value={prCard.value} unit={prCard.unit} reps={prCard.reps}
          date={new Date().toLocaleDateString('nl-NL')}
          onClose={() => { setPrCard(null); onBack() }}
        />
      )}
    </div>
  )
}
