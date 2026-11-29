'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { nameMatch } from '@/lib/logs'
import {
  WarRoomConfig, fetchWarRoomConfig, getPhaseIndexForDate, phaseLabel, fmtPhaseDates,
  DEFAULT_WAR_ROOM_CONFIG, starterWarRoomConfig,
} from './config'
import ConfigEditor from './ConfigEditor'
import { TimerPill, StepCard, ProgressCard, TacticalHeader, ClimbCard, RoadStep } from './Components'
import { motion, AnimatePresence } from 'framer-motion'
import { Icon } from '@/app/components/ui/titan'
import { todayLocal } from '@/lib/date'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'

interface SetData {
  gewicht?: string | number
  reps?: string | number
  type?: string
  status?: string
}

export default function RoadTo180({ currentUser, onBack }: { currentUser: string; onBack: () => void }) {
  const [config, setConfig] = useState<WarRoomConfig | null>(null)
  const [configLoaded, setConfigLoaded] = useState(false)
  const [showConfig, setShowConfig] = useState(false)
  const [currentPR, setCurrentPR] = useState(0)
  // Auto-select phase based on today's date — manual switch via the phase
  // pills still overrides for the current session.
  const [currentPhase, setCurrentPhase] = useState(0)
  const [activeStep, setActiveStep] = useState(0)
  const [timer, setTimer] = useState<number | null>(null)
  const [completedSteps, setCompletedSteps] = useState<number[]>([])
  const [loading, setLoading] = useState(false)
  const confirm = useConfirm()

  const switchPhase = async (f: number) => {
    const ok = await confirm({ title: `Switch naar Fase ${f + 1}?`, message: 'Voortgang in deze fase wordt gereset.', confirmLabel: 'Switch' })
    if (ok) { setCurrentPhase(f); setCompletedSteps([]); setActiveStep(0); setTimer(null) }
  }
  const [stepNotes, setStepNotes] = useState<Record<number, string>>({})
  const [prAttempts, setPrAttempts] = useState<Record<number, boolean>>({})

  const autoPhase = useMemo(() => (config ? getPhaseIndexForDate(config) : 0), [config])

  // load config + current PR for the configured lift
  useEffect(() => {
    const init = async () => {
      // Geen opgeslagen config: de eigenaar houdt het originele Road to
      // 180-protocol, alle andere gebruikers starten leeg (setup-scherm).
      const cfg = await fetchWarRoomConfig(currentUser)
        ?? (currentUser === 'Aryan' ? DEFAULT_WAR_ROOM_CONFIG : null)
      setConfig(cfg)
      setConfigLoaded(true)
      if (!cfg) return
      setCurrentPhase(getPhaseIndexForDate(cfg))

      const { data } = await supabase
        .from('logs')
        .select('sets_data, notitie')
        .eq('username', currentUser)
        .ilike('oefening_naam', `%${nameMatch(cfg.exercise)}%`)

      if (data) {
        const allSuccessfulWeights = data.flatMap(log => {
          const noteLower = (log.notitie || '').toLowerCase();
          const isNoteFailed = noteLower.includes('[failed]') || noteLower.includes('mislukt');
          if (isNoteFailed) return [];

          return (log.sets_data || [])
            .filter((s: SetData) => {
              const weight = parseFloat(String(s.gewicht))
              const isRelevant = s.type === 'pr' || weight > cfg.baseWeight
              const isStatusSuccess = s.status !== 'fail' && s.status !== 'failed'
              return isRelevant && isStatusSuccess && !isNaN(weight)
            })
            .map((s: SetData) => parseFloat(String(s.gewicht)))
        })
        const maxWeight = allSuccessfulWeights.length > 0 ? Math.max(...allSuccessfulWeights) : cfg.baseWeight
        setCurrentPR(maxWeight)
      }
    }
    init()
  }, [currentUser])

  // after saving in the editor: re-apply config and snap back to today's phase
  const handleConfigSaved = (cfg: WarRoomConfig) => {
    setConfig(cfg)
    setCurrentPhase(getPhaseIndexForDate(cfg))
    setCompletedSteps([])
    setActiveStep(0)
    setTimer(null)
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

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (timer !== null && timer > 0) interval = setInterval(() => setTimer(t => (t ? t - 1 : null)), 1000)
    else if (timer === 0) setTimer(null)
    return () => clearInterval(interval)
  }, [timer])

  const activeSteps = useMemo<RoadStep[]>(() => {
    if (!config || !ph) return []
    const steps: RoadStep[] = []
    const goal = config.goal

    if (isDeload) {
        const pomp = Math.max(20, Math.round((ph.workWeight * 0.75) / 5) * 5)
        steps.push(
            { type: 'warmup', title: "Activatie", work: "20kg x 20", desc: "Bloedtoevoer naar de polsen.", objective: "MOBILITY" },
            { type: 'warmup', title: "Lichte Pomp", work: `${pomp}kg x 10`, desc: "Focus op techniek.", objective: "FLOW" },
            { type: 'main', title: "Deload Single", work: `${ph.topSingle}kg x 1`, desc: "Snelheid boven gewicht.", objective: "SPEED" }
        )
    } else {
        const top = isBossPhase ? goal : ph.topSingle

        // Stap 1: Barbell Only
        steps.push({ type: 'warmup', title: "Tactical Activation", work: "20kg x 20", desc: "Polsen losmaken, schouderbladen vastzetten.", objective: "READY" })

        // Stap 2: 50-60%
        const w2 = Math.round((top * 0.45) / 5) * 5
        steps.push({ type: 'warmup', title: "CNS Primer", work: `${w2}kg x 8`, desc: "Focus op explosiviteit vanaf de borst.", objective: "PRIME" })

        // Stap 3: 75%
        const w3 = Math.round((top * 0.70) / 5) * 5
        steps.push({ type: 'warmup', title: "Power Drive", work: `${w3}kg x 3`, desc: "Zet je schrap. Leg drive activeren.", objective: "DRIVE" })

        // Stap 4: 90% (The Feeler)
        const w4 = Math.round((top * 0.88) / 5) * 5
        steps.push({ type: 'warmup', title: "The Feeler", work: `${w4}kg x 1`, desc: "Eén perfecte rep. Voel het gewicht.", objective: "FEEL", warning: "🛡️ WRAPS STRAK" })

        if (isBossPhase) {
            const gatekeeper = Math.round((goal - 20) / 5) * 5
            steps.push({ type: 'warmup', title: "Final Gatekeeper", work: `${gatekeeper}kg x 1`, desc: "Laatste techniek check.", objective: "ASCEND", warning: "⚡ 5 MIN RUST" })
            steps.push({ type: 'main', title: `THE ${goal} ATTEMPT`, work: `${goal}kg x 1`, desc: "TIME TO ASCEND.", objective: "GOLIATH", badge: "D-DAY" })
        } else {
            steps.push({ type: 'main', title: "The Prime Single", work: `${ph.topSingle}kg x 1`, desc: "100% Focus. Geen twijfel.", objective: "EXECUTED" })

            if (ph.workWeight > 0) {
               steps.push({ type: 'main', title: "Volume Protocol", work: `${ph.workWeight}kg x ${ph.workReps}`, desc: `${ph.workSets} sets gepland. Consistentie is key.`, objective: "VOLUME", badge: `${ph.workSets} SETS` })
            }
        }
    }

    // Accessory altijd erbij (mits ingesteld)
    if (ph.accessory.trim()) {
      steps.push({ type: 'acc', title: "Accessory: " + ph.accessory, work: ph.accSets, desc: ph.accDesc, objective: "HYPERTROPHY" })
    }

    return steps
  }, [config, ph, isBossPhase, isDeload])

  const handleStepComplete = (idx: number) => {
    if (completedSteps.includes(idx)) return
    setCompletedSteps(prev => [...prev, idx])

    // Dynamische timers op basis van stap type
    const step = activeSteps[idx]
    let restTime = 180 // Default 3 min

    if (step.type === 'warmup') {
        const weight = parseInt(step.work)
        if (weight <= 60) restTime = 60
        else if (weight <= 100) restTime = 120
        else restTime = 180
    } else {
        restTime = isBossPhase ? 300 : 180
    }

    if (idx < activeSteps.length - 1) {
        setTimer(restTime)
        setActiveStep(idx + 1)
    }
  }

  const handleFinish = async () => {
    if (!config || !ph) return
    setLoading(true)
    const today = todayLocal()

    // Verzamel data van alle stappen
    const finalSets = activeSteps.map((step, idx) => {
        const isDone = completedSteps.includes(idx)
        const status = stepNotes[idx] || (isDone ? 'solid' : 'skipped')

        // Parse "140kg x 1" of "20kg"
        const weightStr = step.work.split('kg')[0].trim()
        const repsMatch = step.work.match(/x\s*(\d+)/)
        const reps = repsMatch ? parseInt(repsMatch[1]) : 1

        return {
            reps,
            gewicht: parseFloat(weightStr),
            type: step.type === 'warmup' ? 'warmup' : (prAttempts[idx] ? 'pr' : 'work'),
            status: status
        }
    }).filter(s => s.status !== 'skipped' && !isNaN(s.gewicht))

    const hasAnyPR = Object.values(prAttempts).some(v => v)

    // We pakken de de status van de eerste PR attempt die we vinden voor de notitie
    const firstPRIdx = activeSteps.findIndex((s, i) => prAttempts[i])
    const finalPRStatus = firstPRIdx !== -1 ? (stepNotes[firstPRIdx] || 'solid') : 'solid'

    const noteTag = finalPRStatus === 'failed' ? '[FAILED]' : (hasAnyPR ? '[SUCCESS]' : '[WORK]');
    const { error } = await supabase.from('logs').insert({
      username: currentUser, datum: today, oefening_naam: config.exercise, categorie: config.category,
      sets_data: finalSets,
      notitie: `${noteTag} ${ph.name}${hasAnyPR ? `. PR Status: ${finalPRStatus.toUpperCase()}` : ''}`,
      created_at: new Date().toISOString()
    })

    if (!error) onBack()
    setLoading(false)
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
        <div className="anim-up" style={{ padding: '4px 4px 2px' }}>
          <button className="chip" style={{ background: 'transparent', padding: '4px 4px 4px 0', color: 'var(--text-3)' }} onClick={onBack}>
            <Icon name="chevL" size={16} /> Terug
          </button>
        </div>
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
        <div className="anim-up" style={{ padding: '4px 4px 2px' }}>
          <button className="chip" style={{ background: 'transparent', padding: '4px 4px 4px 0', color: 'var(--text-3)' }} onClick={onBack}>
            <Icon name="chevL" size={16} /> Terug
          </button>
        </div>
        <div className="card anim-up" style={{ textAlign: 'center', padding: '36px 24px' }}>
          <div style={{
            width: 64, height: 64, borderRadius: 20, margin: '0 auto 16px',
            background: 'var(--gold-soft)', border: '1px solid rgba(245,180,60,0.3)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon name="swords" size={28} color="var(--gold-text)" />
          </div>
          <p className="eyebrow" style={{ color: 'var(--gold-text)', letterSpacing: '0.2em' }}>War room</p>
          <h1 className="h1" style={{ fontSize: 26, marginTop: 8 }}>Kies je eindbaas</h1>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 10, maxWidth: 300, marginInline: 'auto' }}>
            Stel een oefening en doelgewicht in, en bouw je eigen fase-protocol richting D-day —
            of laat Titan AI er een maken op basis van je echte progressie.
          </p>
          <button
            onClick={() => setShowConfig(true)}
            className="btn btn-block btn-lg"
            style={{
              marginTop: 22, background: 'var(--gold)', color: '#1A0C04',
              textTransform: 'uppercase', letterSpacing: '0.14em', fontSize: 12, fontWeight: 800,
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
          const tint = p.kind === 'boss' ? 'var(--gold)' : p.kind === 'deload' ? 'var(--green)' : 'var(--accent)'
          return (
            <button
              key={f}
              onClick={() => switchPhase(f)}
              className={isCurrent ? 'on' : ''}
              style={{
                position: 'relative', fontSize: 10, letterSpacing: '0.06em', fontWeight: 800,
                textTransform: 'uppercase',
                background: isCurrent ? tint : undefined,
                color: isCurrent ? (p.kind === 'boss' ? '#1A0C04' : 'var(--on-accent)') : undefined,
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
      {currentPhase !== autoPhase && (
        <div
          className="card anim-up"
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
            padding: '11px 14px', background: 'var(--gold-soft)', borderColor: 'rgba(245,180,60,0.25)',
          }}
        >
          <span className="sub" style={{ color: 'var(--gold-text)' }}>
            Je kijkt naar Fase {currentPhase + 1}, vandaag is Fase {autoPhase + 1}.
          </span>
          <button
            onClick={() => { setCurrentPhase(autoPhase); setCompletedSteps([]); setActiveStep(0); setTimer(null) }}
            className="chip"
            style={{ background: 'transparent', color: 'var(--gold-text)', padding: '4px 2px', flexShrink: 0 }}
          >
            Spring naar nu <Icon name="arrowR" size={14} color="var(--gold-text)" />
          </button>
        </div>
      )}

      <ProgressCard currentPR={currentPR} goal={config.goal} base={config.baseWeight} isBoss={isBossPhase} isDeload={isDeload} />

      <ClimbCard ladder={ladder} goal={config.goal} />

      <div className="stack">
        <AnimatePresence mode="popLayout">
          {activeSteps.map((step, idx) => (
            <StepCard
              key={idx}
              isActive={activeStep === idx}
              isDone={completedSteps.includes(idx)}
              step={step} isBoss={isBossPhase}
              note={stepNotes[idx]}
              isPR={prAttempts[idx] || false}
              onIsPRChange={(val: boolean) => setPrAttempts({...prAttempts, [idx]: val})}
              onNoteChange={(status: string) => setStepNotes({...stepNotes, [idx]: status})}
              onComplete={() => handleStepComplete(idx)}
            />
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {timer !== null && (
          <TimerPill
            timer={timer}
            isBoss={isBossPhase}
            formatTime={(s: number) => `${Math.floor(s/60)}:${(s%60).toString().padStart(2,'0')}`}
            onCancel={() => setTimer(null)}
          />
        )}
      </AnimatePresence>

      {/* --- ACTION BUTTON --- */}
      {completedSteps.length >= activeSteps.length - 1 && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} style={{ paddingTop: 4 }}>
          <button
            onClick={handleFinish}
            disabled={loading}
            className="btn btn-block btn-lg"
            style={{
              minHeight: 60,
              background: isBossPhase ? 'var(--gold)' : 'var(--accent)',
              color: isBossPhase ? '#1A0C04' : 'var(--on-accent)',
              textTransform: 'uppercase', letterSpacing: '0.18em', fontSize: 12, fontWeight: 800,
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? (
              <span
                style={{
                  width: 20, height: 20, borderRadius: 999,
                  border: '2.5px solid rgba(0,0,0,0.25)', borderTopColor: 'currentColor',
                  animation: 'spin 0.7s linear infinite',
                }}
              />
            ) : isBossPhase ? (
              `Confirm ${config.goal}kg ascension`
            ) : (
              'Log session complete'
            )}
          </button>
        </motion.div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
