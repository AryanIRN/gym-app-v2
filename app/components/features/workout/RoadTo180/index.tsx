'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { PHASE_INFO, TARGET_GOAL, TARGET_DATE, getPhaseForDate, PhaseId } from './constants'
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

export default function RoadTo180({ onBack }: { onBack: () => void }) {
  const [currentPR, setCurrentPR] = useState(0)
  // Auto-select phase based on today's date — manual switch via the F1-BOSS
  // pills still overrides for the current session.
  const [currentPhase, setCurrentPhase] = useState<PhaseId>(() => getPhaseForDate())
  const autoPhase = useMemo(() => getPhaseForDate(), [])
  const [activeStep, setActiveStep] = useState(0)
  const [timer, setTimer] = useState<number | null>(null)
  const [completedSteps, setCompletedSteps] = useState<number[]>([])
  const [loading, setLoading] = useState(false)
  const confirm = useConfirm()

  const switchPhase = async (f: number) => {
    const ok = await confirm({ title: `Switch naar Fase ${f}?`, message: 'Voortgang in deze fase wordt gereset.', confirmLabel: 'Switch' })
    if (ok) { setCurrentPhase(f as PhaseId); setCompletedSteps([]); setActiveStep(0); setTimer(null) }
  }
  const [stepNotes, setStepNotes] = useState<Record<number, string>>({})
  const [prAttempts, setPrAttempts] = useState<Record<number, boolean>>({})

  const ph = PHASE_INFO[currentPhase]
  const isBossPhase = currentPhase === 5
  const isDeload = currentPhase === 4

  const daysLeft = useMemo(() => 
    Math.max(0, Math.ceil((TARGET_DATE.getTime() - new Date().getTime()) / (1000 * 3600 * 24))), 
  [])

  useEffect(() => {
    const fetchPR = async () => {
      const { data } = await supabase
        .from('logs')
        .select('sets_data, notitie')
        .eq('username', 'Aryan')
        .ilike('oefening_naam', '%bench%')

      if (data) {
        const allSuccessfulWeights = data.flatMap(log => {
          const noteLower = (log.notitie || '').toLowerCase();
          const isNoteFailed = noteLower.includes('[failed]') || noteLower.includes('mislukt');
          if (isNoteFailed) return [];

          return (log.sets_data || [])
            .filter((s: SetData) => {
              const weight = parseFloat(String(s.gewicht))
              const isRelevant = s.type === 'pr' || weight > 140
              const isStatusSuccess = s.status !== 'fail' && s.status !== 'failed'
              return isRelevant && isStatusSuccess && !isNaN(weight)
            })
            .map((s: SetData) => parseFloat(String(s.gewicht)))
        })
        const maxWeight = allSuccessfulWeights.length > 0 ? Math.max(...allSuccessfulWeights) : 100
        setCurrentPR(maxWeight)
      }
    }
    fetchPR()
  }, [])

  useEffect(() => {
    let interval: NodeJS.Timeout
    if (timer !== null && timer > 0) interval = setInterval(() => setTimer(t => (t ? t - 1 : null)), 1000)
    else if (timer === 0) setTimer(null)
    return () => clearInterval(interval)
  }, [timer])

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
    }).filter(s => s.status !== 'skipped')

    const hasAnyPR = Object.values(prAttempts).some(v => v)

    // We pakken de de status van de eerste PR attempt die we vinden voor de notitie
    const firstPRIdx = activeSteps.findIndex((s, i) => prAttempts[i])
    const finalPRStatus = firstPRIdx !== -1 ? (stepNotes[firstPRIdx] || 'solid') : 'solid'

    const noteTag = finalPRStatus === 'failed' ? '[FAILED]' : (hasAnyPR ? '[SUCCESS]' : '[WORK]');
    const { error } = await supabase.from('logs').insert({
      username: 'Aryan', datum: today, oefening_naam: 'Bench Press', categorie: 'Borst',
      sets_data: finalSets,
      notitie: `${noteTag} ${ph.name}${hasAnyPR ? `. PR Status: ${finalPRStatus.toUpperCase()}` : ''}`,
      created_at: new Date().toISOString()
    })

    if (!error) onBack()
    setLoading(false)
  }

  const activeSteps = useMemo<RoadStep[]>(() => {
    const steps: RoadStep[] = []

    if (isDeload) {
        steps.push(
            { type: 'warmup', title: "Activatie", work: "20kg x 20", desc: "Bloedtoevoer naar de polsen.", objective: "MOBILITY" },
            { type: 'warmup', title: "Lichte Pomp", work: "60kg x 10", desc: "Focus op techniek.", objective: "FLOW" },
            { type: 'main', title: "Deload Single", work: "100kg x 1", desc: "Snelheid boven gewicht.", objective: "SPEED" }
        )
    } else {
        // Stap 1: Barbell Only
        steps.push({ type: 'warmup', title: "Tactical Activation", work: "20kg x 20", desc: "Polsen losmaken, schouderbladen vastzetten.", objective: "READY" })
        
        // Stap 2: 50-60%
        const w2 = Math.round((ph.topSingle * 0.45) / 5) * 5
        steps.push({ type: 'warmup', title: "CNS Primer", work: `${w2}kg x 8`, desc: "Focus op explosiviteit vanaf de borst.", objective: "PRIME" })
        
        // Stap 3: 75%
        const w3 = Math.round((ph.topSingle * 0.70) / 5) * 5
        steps.push({ type: 'warmup', title: "Power Drive", work: `${w3}kg x 3`, desc: "Zet je schrap. Leg drive activeren.", objective: "DRIVE" })
        
        // Stap 4: 90% (The Feeler)
        const w4 = Math.round((ph.topSingle * 0.88) / 5) * 5
        steps.push({ type: 'warmup', title: "The Feeler", work: `${w4}kg x 1`, desc: "Eén perfecte rep. Voel het gewicht.", objective: "FEEL", warning: "🛡️ WRAPS STRAK" })

        if (isBossPhase) {
            steps.push({ type: 'warmup', title: "Final Gatekeeper", work: "160kg x 1", desc: "Laatste techniek check.", objective: "ASCEND", warning: "⚡ 5 MIN RUST" })
            steps.push({ type: 'main', title: "THE 180 ATTEMPT", work: "180kg x 1", desc: "TIME TO ASCEND.", objective: "GOLIATH", badge: "D-DAY" })
        } else {
            steps.push({ type: 'main', title: "The Prime Single", work: `${ph.topSingle}kg x 1`, desc: "100% Focus. Geen twijfel.", objective: "EXECUTED" })
            
            if (ph.workWeight > 0) {
               steps.push({ type: 'main', title: "Volume Protocol", work: `${ph.workWeight}kg x ${ph.workReps}`, desc: `${ph.workSets} sets gepland. Consistentie is key.`, objective: "VOLUME", badge: `${ph.workSets} SETS` })
            }
        }
    }

    // Accessory altijd erbij
    steps.push({ type: 'acc', title: "Accessory: " + ph.accessory, work: ph.accSets, desc: ph.accDesc, objective: "HYPERTROPHY" })

    return steps
  }, [isBossPhase, isDeload, ph])

  // "De klim" — top single per fase, used purely for the bar-chart card.
  const ladder = useMemo(() =>
    ([1, 2, 3, 4, 5] as PhaseId[]).map(id => ({
      label: id === 5 ? 'BOSS' : id === 4 ? 'DLOAD' : `F${id}`,
      weight: PHASE_INFO[id].topSingle,
      active: id === currentPhase,
    })),
  [currentPhase])

  return (
    <div className="page stack" data-roadwar>
      <TacticalHeader 
        name={ph.name}
        weeks={ph.weeks}
        dates={ph.dates}
        daysLeft={daysLeft}
        isBoss={isBossPhase}
        onBack={onBack}
      />

      {/* phase selector */}
      <div className="seg anim-up" style={{ gap: 4 }}>
        {[1, 2, 3, 4, 5].map((f) => {
          const isCurrent = currentPhase === f
          const isAuto = autoPhase === f
          const tint = f === 5 ? 'var(--gold)' : f === 4 ? 'var(--green)' : 'var(--accent)'
          return (
            <button
              key={f}
              onClick={() => switchPhase(f)}
              className={isCurrent ? 'on' : ''}
              style={{
                position: 'relative', fontSize: 10, letterSpacing: '0.06em', fontWeight: 800,
                textTransform: 'uppercase',
                background: isCurrent ? tint : undefined,
                color: isCurrent ? (f === 5 ? '#1A0C04' : 'var(--on-accent)') : undefined,
              }}
            >
              {f === 5 ? 'BOSS' : f === 4 ? 'DLOAD' : `F${f}`}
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
          <span className="sub" style={{ color: 'var(--gold)' }}>
            Je kijkt naar Fase {currentPhase}, vandaag is Fase {autoPhase}.
          </span>
          <button
            onClick={() => { setCurrentPhase(autoPhase); setCompletedSteps([]); setActiveStep(0); setTimer(null) }}
            className="chip"
            style={{ background: 'transparent', color: 'var(--gold)', padding: '4px 2px', flexShrink: 0 }}
          >
            Spring naar nu <Icon name="arrowR" size={14} color="var(--gold)" />
          </button>
        </div>
      )}

      <ProgressCard currentPR={currentPR} goal={TARGET_GOAL} isBoss={isBossPhase} isDeload={isDeload} />

      <ClimbCard ladder={ladder} goal={TARGET_GOAL} />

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
              'Confirm 180kg ascension'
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