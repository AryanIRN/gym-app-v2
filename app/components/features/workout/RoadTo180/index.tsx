'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { PHASE_INFO, TARGET_GOAL, TARGET_DATE } from './constants'
import { TimerPill, StepCard, ProgressCard } from './Components'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronLeft, Calendar, Loader2 } from 'lucide-react'

export default function RoadTo180({ onBack }: { onBack: () => void }) {
  const [currentPR, setCurrentPR] = useState(0)
  const [currentPhase, setCurrentPhase] = useState<1 | 2 | 3 | 4 | 5>(1)
  const [activeStep, setActiveStep] = useState(0)
  const [timer, setTimer] = useState<number | null>(null)
  const [completedSteps, setCompletedSteps] = useState<number[]>([])
  const [loading, setLoading] = useState(false)
  const [stepNotes, setStepNotes] = useState<Record<number, string>>({})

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
            .filter((s: any) => {
              const weight = parseFloat(s.gewicht)
              const isRelevant = s.type === 'pr' || weight > 140
              const isStatusSuccess = s.status !== 'fail' && s.status !== 'failed'
              return isRelevant && isStatusSuccess && !isNaN(weight)
            })
            .map((s: any) => parseFloat(s.gewicht))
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
    const timers = isBossPhase ? [180, 240, 300, 0] : (isDeload ? [60, 120, 60, 0] : [180, 240, 180, 0])
    if (timers[idx] > 0) setTimer(timers[idx])
    setActiveStep(idx + 1)
  }

  const handleFinish = async () => {
    setLoading(true)
    const today = new Date().toISOString().split('T')[0]
    const prStepIdx = isBossPhase ? 3 : 1
    const prStatus = stepNotes[prStepIdx] || 'solid'
    const warmupWeights = isBossPhase ? [20, 60, 100, 115, 130, 140, 150, 160] : [20, 60, 100, 115, 130]
    
    const warmupSets = warmupWeights.map((w, i) => ({
      reps: i < 3 ? [20,10,5][i] : 1,
      gewicht: w,
      type: 'warmup',
      status: 'solid'
    }))

    const finalSets = [
      ...warmupSets,
      { reps: 1, gewicht: ph.topSingle, type: 'pr', status: prStatus },
      ...(ph.workSets > 0 ? Array(ph.workSets).fill(null).map((_, i) => ({ 
        reps: parseInt(ph.workReps), 
        gewicht: ph.workWeight, 
        type: 'work',
        status: stepNotes[isBossPhase ? 4 : 2] || 'solid'
      })) : [])
    ]

    const noteTag = prStatus === 'failed' ? '[FAILED]' : '[SUCCESS]';
    const { error } = await supabase.from('logs').insert({
      username: 'Aryan', datum: today, oefening_naam: 'Bench Press', categorie: 'Borst',
      sets_data: finalSets,
      notitie: `${noteTag} ${ph.name}. PR Status: ${prStatus.toUpperCase()}`,
      created_at: new Date().toISOString()
    })

    if (!error) onBack()
    setLoading(false)
  }

  const activeSteps = useMemo(() => isBossPhase ? [
    { title: "Basis Activatie", work: "100kg x 5 | 115kg x 3", desc: "Explosief vlammen." },
    { title: "CNS Primer", work: "130kg x 2 | 140kg x 1", desc: "Zet je schrap.", warning: "🛡️ WRAPS STRAK" },
    { title: "Final Feelers", work: "150kg x 1 | 160kg x 1", desc: "Laatste techniek check.", warning: "⚡ 5 MIN RUST" },
    { title: "THE 180 ATTEMPT", work: "180 KG x 1 REP", desc: "TIME TO ASCEND.", isPR: true }
  ] : [
    { title: isDeload ? "Deload Ladder" : "CNS Ladder", work: isDeload ? "80kg max" : `Tot ${ph.feelerWeight || 130}kg`, desc: ph.focus },
    { title: "The Prime Single", work: `${ph.topSingle}kg x 1`, desc: "100% Focus.", warning: !isDeload ? "🛡️ WRAPS STRAK" : undefined },
    { title: "Volume Work", work: `${ph.workWeight}kg x ${ph.workReps}r`, desc: `${ph.workSets} sets gepland.` },
    { title: "Accessory: " + ph.accessory, work: ph.accSets, desc: ph.accDesc }
  ], [isBossPhase, isDeload, ph])

  return (
    // pb-52 toegevoegd om genoeg ruimte te maken voor de zwevende knop
    <div className="space-y-6 pb-52 relative min-h-screen">
      <div className="flex justify-between items-center px-2">
        <button onClick={onBack} className="w-10 h-10 flex items-center justify-center bg-neutral-900 border border-white/5 rounded-xl text-neutral-400 active:scale-90 transition-all shadow-lg">
          <ChevronLeft size={20} />
        </button>
        <div className="text-center">
          <p className={`text-[8px] font-black uppercase tracking-[0.3em] ${isBossPhase ? 'text-orange-500 animate-pulse' : 'text-neutral-500'}`}>
            {ph.weeks} // {ph.dates}
          </p>
          <h2 className="text-lg font-black text-white italic uppercase tracking-tighter mt-0.5">
            {isBossPhase ? 'The Final Boss' : 'Road to 180kg'}
          </h2>
        </div>
        <div className="bg-neutral-900 px-3 py-1.5 rounded-xl border border-white/5 flex items-center gap-2 shadow-lg">
          <Calendar size={12} className="text-neutral-500" />
          <span className="text-[10px] font-black text-white">{daysLeft}D</span>
        </div>
      </div>

      <div className="flex p-1 bg-neutral-900/50 rounded-2xl border border-white/5 mx-1">
        {[1, 2, 3, 4, 5].map((f) => (
          <button 
            key={f} 
            onClick={() => {if(confirm(`Switch naar Fase ${f}?`)){setCurrentPhase(f as any); setCompletedSteps([]); setActiveStep(0); setTimer(null);}}}
            className={`flex-1 py-3 text-[9px] font-black rounded-xl transition-all ${
              currentPhase === f 
              ? (f === 5 ? 'bg-orange-600 text-white shadow-lg' : f === 4 ? 'bg-green-600 text-white' : 'bg-primary text-white shadow-lg shadow-primary/20') 
              : 'text-neutral-600 hover:text-neutral-400'
            }`}
          >
            {f === 5 ? 'BOSS' : f === 4 ? 'DLOAD' : `F${f}`}
          </button>
        ))}
      </div>

      <ProgressCard currentPR={currentPR} goal={TARGET_GOAL} isBoss={isBossPhase} isDeload={isDeload} />

      <div className="space-y-4 px-1">
        <AnimatePresence mode="popLayout">
          {activeSteps.map((step, idx) => (
            <StepCard 
              key={idx} idx={idx}
              isActive={activeStep === idx}
              isDone={completedSteps.includes(idx)}
              step={step} isBoss={isBossPhase}
              note={stepNotes[idx]}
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

{/* --- GEFIXTE BUTTON: GEEN OVERLAP MEER --- */}
      {completedSteps.length >= 3 && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          className="px-1 pt-4 pb-12" // Padding toegevoegd voor ademruimte boven de nav
        >
          <button 
            onClick={handleFinish} 
            disabled={loading}
            className={`w-full py-5 rounded-[2rem] font-black uppercase text-[11px] tracking-[0.3em] shadow-2xl transition-all active:scale-95 border border-white/10 flex items-center justify-center min-h-[64px] ${
              isBossPhase 
                ? 'bg-orange-600 text-white shadow-orange-900/40' 
                : 'bg-primary text-white shadow-primary/20'
            }`}
          >
            {loading ? (
              <Loader2 className="animate-spin" size={20} />
            ) : isBossPhase ? (
              'CONFIRM 180KG ASCENSION'
            ) : (
              'LOG SESSION COMPLETE'
            )}
          </button>
        </motion.div>
      )}
    </div>
  )
}