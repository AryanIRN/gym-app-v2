// app/components/workout/RoadTo180/index.tsx
'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { PHASE_INFO, TARGET_GOAL, TARGET_DATE } from './constants'
import { TimerPill, StepCard } from './Components'

export default function RoadTo180({ onBack }: { onBack: () => void }) {
  const [currentPR, setCurrentPR] = useState(0)
  const [currentPhase, setCurrentPhase] = useState<1 | 2 | 3 | 4 | 5>(1)
  const [activeStep, setActiveStep] = useState(0)
  const [timer, setTimer] = useState<number | null>(null)
  const [completedSteps, setCompletedSteps] = useState<number[]>([])
  const [loading, setLoading] = useState(false)
  const [stepNotes, setStepNotes] = useState<Record<number, { status: string }>>({})

  const ph = PHASE_INFO[currentPhase];
  const isBossPhase = currentPhase === 5;
  const isDeload = currentPhase === 4;
  const progressPercentage = Math.max(0, Math.min(100, Math.round(((currentPR - 100) / (TARGET_GOAL - 100)) * 100)));

  // PR Fetch
  useEffect(() => {
    const fetchPR = async () => {
      const { data } = await supabase.from('logs').select('sets_data').eq('username', 'Aryan').ilike('oefening_naam', '%bench%')
      if (data) {
        let max = 0;
        data.forEach(log => log.sets_data?.forEach((s: any) => { if (s.type === 'pr' && parseFloat(s.gewicht) > max) max = parseFloat(s.gewicht) }))
        setCurrentPR(max)
      }
    }
    fetchPR()
  }, [])

  // Timer Logic
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (timer !== null && timer > 0) interval = setInterval(() => setTimer(p => (p ? p - 1 : null)), 1000)
    else if (timer === 0) setTimer(null)
    return () => clearInterval(interval)
  }, [timer])

  const handleStepComplete = (idx: number) => {
    if (!completedSteps.includes(idx)) {
      setCompletedSteps([...completedSteps, idx])
      if (isBossPhase) {
        const bossTimers = [180, 240, 300] 
        if (bossTimers[idx]) setTimer(bossTimers[idx])
      } else {
        if (idx === 0) setTimer(isDeload ? 60 : 180) 
        if (idx === 1) setTimer(isDeload ? 120 : 240) 
        if (idx === 2) setTimer(isDeload ? 60 : 180)
      }
      setActiveStep(idx + 1)
    }
  }

  const handleFinish = async () => {
    setLoading(true)
    const today = new Date().toISOString().split('T')[0]
    
    // EXPLICIT REPS LOGIC VOOR DATABASE
    let warmupSets = []
    if (isBossPhase) {
      warmupSets = [
        { reps: 20, gewicht: 20, type: 'warmup' },
        { reps: 10, gewicht: 60, type: 'warmup' },
        { reps: 5, gewicht: 100, type: 'warmup' },
        { reps: 2, gewicht: 140, type: 'warmup' },
        { reps: 1, gewicht: 160, type: 'warmup' }
      ]
    } else if (isDeload) {
      warmupSets = [
        { reps: 20, gewicht: 20, type: 'warmup' },
        { reps: 10, gewicht: 60, type: 'warmup' },
        { reps: 5, gewicht: 80, type: 'warmup' }
      ]
    } else {
      warmupSets = [
        { reps: 20, gewicht: 20, type: 'warmup' },
        { reps: 10, gewicht: 60, type: 'warmup' },
        { reps: 5, gewicht: 100, type: 'warmup' },
        { reps: 2, gewicht: 120, type: 'warmup' }
      ]
      if (ph.feelerWeight) warmupSets.push({ reps: 1, gewicht: ph.feelerWeight, type: 'warmup' })
    }

    const finalSets = [
      ...warmupSets,
      { reps: 1, gewicht: ph.topSingle, type: 'pr' },
      ...(ph.workSets > 0 ? Array(ph.workSets).fill(null).map(() => ({ reps: parseInt(ph.workReps), gewicht: ph.workWeight, type: 'work' })) : [])
    ]

    const { error } = await supabase.from('logs').insert({
      username: 'Aryan', datum: today, oefening_naam: 'Bench Press', categorie: 'Borst',
      sets_data: finalSets,
      notitie: `[WAR_ROOM] ${ph.name}. T-Minus: ${Math.max(0, Math.ceil((TARGET_DATE.getTime() - new Date().getTime()) / (1000 * 3600 * 24)))}D.`,
      created_at: new Date().toISOString()
    })
    if (!error) onBack()
    setLoading(false)
  }

  // EXPLICIT REPS IN UI
  const activeSteps = isBossPhase ? [
    { title: "Boss Ladder: Activatie", work: "20kg x 20 | 60kg x 10 | 100kg x 5", desc: "Rustig aan. Focus op techniek." },
    { title: "Boss Ladder: CNS Primer", work: "140 kg x 2 herhalingen", desc: "Wraps strak. Voel de spanning.", warning: "🛡️ WRAPS VERPLICHT" },
    { title: "Boss Ladder: Final Feeler", work: "160 kg x 1 herhaling", desc: "Deze moet vliegen voor de 180!", warning: "⚡ 5 MIN VOLLEDIGE RUST" },
    { title: "THE 180 ATTEMPT", work: "180 KG x 1 REP", desc: ph.focus, isPR: true }
  ] : [
    { 
        title: isDeload ? "Deload Flow" : "CNS Ladder", 
        work: isDeload 
              ? "20kg x 20 | 60kg x 10 | 80kg x 5" 
              : `20kg x 20 | 60kg x 10 | 100kg x 5 | 120kg x 2 ${ph.feelerWeight ? `| ${ph.feelerWeight}kg x 1` : ''}`, 
        desc: isDeload ? "Geen vermoeidheid. Pezen smeren." : "Zenuwstelsel activeren voor de top single."
    },
    { title: isDeload ? "Light Single" : "The Prime", work: `${ph.topSingle} kg x 1`, desc: isDeload ? "Focus op vorm." : "Rammen op 100%.", warning: !isDeload ? "🛡️ WRAPS STRAK" : undefined },
    { title: "Work Mission", work: `${ph.workWeight}kg x ${ph.workReps}r (${ph.workSets} sets)`, desc: ph.focus },
    { title: "Accessory: " + ph.accessory, work: ph.accSets, desc: ph.accDesc }
  ];

  return (
    <div className="space-y-6 pb-32">
      {timer !== null && <TimerPill timer={timer} isBoss={isBossPhase} formatTime={(s:any)=>`${Math.floor(s/60)}:${(s%60).toString().padStart(2,'0')}`} onCancel={()=>setTimer(null)} />}
      
      {/* Header, Selector, Card blijven gelijk... */}
      <div className="flex justify-between items-center border-b border-white/5 pb-4 px-1">
        <button onClick={onBack} className="w-10 h-10 flex items-center justify-center bg-white/5 rounded-xl border border-white/10 text-zinc-400">‹</button>
        <div className="text-center">
          <p className={`text-[10px] font-black uppercase tracking-widest ${isBossPhase ? 'text-orange-500 animate-pulse' : isDeload ? 'text-green-500' : 'text-primary'}`}>{ph.weeks}: {ph.dates}</p>
          <h2 className="text-xl font-black text-white italic tracking-tighter uppercase leading-none mt-1">{isBossPhase ? 'The Final Boss' : isDeload ? 'Deload Week' : 'Road to 180kg'}</h2>
        </div>
        <div className="bg-white/5 px-3 py-1 rounded-lg border border-white/10 text-[10px] font-black text-white min-w-[55px] text-center">
          {Math.max(0, Math.ceil((TARGET_DATE.getTime() - new Date().getTime()) / (1000 * 3600 * 24)))}D
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1 bg-black/40 p-1 rounded-2xl border border-white/5 mx-1">
        {[1, 2, 3, 4, 5].map((f) => (
          <button key={f} onClick={() => {if(confirm(`Switch naar Fase ${f}?`)){setCurrentPhase(f as any); setCompletedSteps([]); setActiveStep(0); setTimer(null); setStepNotes({});}}} 
            className={`py-3 text-[9px] font-black uppercase rounded-xl transition-all ${
                currentPhase === f 
                ? (f===5 ? 'bg-orange-600 shadow-[0_0_15px_rgba(234,88,12,0.4)]' : f===4 ? 'bg-green-600 shadow-[0_0_15px_rgba(22,163,74,0.4)]' : 'bg-primary shadow-lg') 
                : 'text-zinc-600'
            }`}>
            {f===5 ? 'BOSS' : f===4 ? 'DLOAD' : `F${f}`}
          </button>
        ))}
      </div>

      <div className={`border rounded-4xl p-6 relative overflow-hidden transition-all duration-1000 mx-1 ${isBossPhase ? 'bg-orange-600/10 border-orange-500/30' : isDeload ? 'bg-green-600/10 border-green-500/30' : 'bg-zinc-900 border-white/10'}`}>
        <div className="flex justify-between items-end mb-6 relative z-10">
          <div><p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest leading-none mb-2">Verified PR</p><p className="text-4xl font-black text-white italic leading-none">{currentPR}<span className="text-xs text-zinc-600 ml-1">KG</span></p></div>
          <div className="text-right"><p className={`text-[10px] font-black uppercase mb-2 leading-none ${isBossPhase ? 'text-orange-500' : isDeload ? 'text-green-500' : 'text-primary'}`}>Goal</p><p className={`text-2xl font-black italic leading-none ${isBossPhase || isDeload ? 'text-white' : 'text-zinc-700'}`}>180KG</p></div>
        </div>
        <div className="h-3 w-full bg-black/50 rounded-full overflow-hidden p-0.5 border border-white/5">
          <div className={`h-full rounded-full transition-all duration-1000 ${isBossPhase ? 'bg-orange-600 shadow-[0_0_20px_#ea580c]' : isDeload ? 'bg-green-600 shadow-[0_0_20px_#16a34a]' : 'bg-primary shadow-[0_0_15px_var(--primary)]'}`} style={{ width: `${progressPercentage}%` }} />
        </div>
      </div>

      <div className="space-y-4 px-1">
        {activeSteps.map((step, idx) => (
          <StepCard key={idx} idx={idx} isActive={activeStep === idx} isDone={completedSteps.includes(idx)} step={step} isBoss={isBossPhase} note={stepNotes[idx]} onNoteChange={(status:any) => setStepNotes({...stepNotes, [idx]: {status}})} onComplete={() => handleStepComplete(idx)} />
        ))}
      </div>

      {completedSteps.length === 4 && (
        <div className="fixed bottom-6 left-4 right-4 animate-in slide-in-from-bottom-10">
          <button onClick={handleFinish} disabled={loading} className={`w-full py-5 rounded-4xl font-black uppercase text-xs border border-white/20 active:scale-95 transition-all shadow-2xl ${isBossPhase ? 'bg-orange-600 shadow-[0_20px_50px_rgba(234,88,12,0.6)] text-white' : isDeload ? 'bg-green-600 shadow-[0_20px_50px_rgba(22,163,74,0.4)] text-white' : 'bg-primary shadow-[0_20px_50px_rgba(var(--primary),0.4)] text-white'}`}>
            {loading ? 'SYNCING GAINS...' : isBossPhase ? '🔥 ASCEND TO LEGEND' : isDeload ? '🔋 RECOVERED & READY' : '🚀 LOG WAR SESSION'}
          </button>
        </div>
      )}
    </div>
  )
}