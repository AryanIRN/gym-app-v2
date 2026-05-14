'use client'
import { useState, useEffect, useMemo } from 'react'
import { Reorder } from 'framer-motion'
import confetti from 'canvas-confetti'
import { THEME } from '@/lib/theme'
import { isBarbellExercise } from '@/lib/exercises'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { useToast } from '@/app/components/ui/Toast'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { SetRow } from './SetRow'
import GhostOverlay from './GhostOverlay'
import { IntensitySelector } from './IntensitySelector'
import WarmupWizard from './wizard/WarmupWizard'
import PlateCalculator from './PlateCalculator'
import PRCard from './PRCard'
import RestTimer from './RestTimer'
import ExerciseHistory from './ExerciseHistory'
import { X, Check, Trophy } from 'lucide-react'

interface Props {
  template: any
  selectedDate: string
  currentUser: string
  onExit: () => void
  onLogSaved?: () => void
}

const genId = () => Math.random().toString(36).substring(2, 11)

export default function GuidedTemplateSession({ template, selectedDate, currentUser, onExit, onLogSaved }: Props) {
  const { fetchGhostRecord, saveLog, fetchTodayExerciseSets, fetchAllTimeMax } = useWorkoutData(currentUser)
  const toast = useToast()
  const confirm = useConfirm()

  const exercises = useMemo(
    () => [...(template.template_oefeningen || [])].sort((a: any, b: any) => a.volgorde - b.volgorde),
    [template]
  )

  const [currentIndex, setCurrentIndex] = useState(0)
  const [sets, setSets] = useState<any[]>([{ id: genId(), gewicht: '', reps: '', type: 'work' }])
  const [note, setNote] = useState('')
  const [intensity, setIntensity] = useState<'easy' | 'solid' | 'fail' | 'failed' | null>(null)
  const [ghost, setGhost] = useState<any>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [showWarmupWizard, setShowWarmupWizard] = useState(false)
  const [warmupTarget, setWarmupTarget] = useState<string>('')
  const [showPRCard, setShowPRCard] = useState<{ exercise: string; weight: number; reps: number } | null>(null)
  const [sessionStats, setSessionStats] = useState<{
    exercisesDone: number
    totalSets: number
    totalVolume: number
    prs: { exercise: string; weight: number; reps: number }[]
  }>({ exercisesDone: 0, totalSets: 0, totalVolume: 0, prs: [] })

  const currentExercise = exercises[currentIndex]

  useEffect(() => {
    if (!currentExercise) return
    setSets([{ id: genId(), gewicht: '', reps: '', type: 'work' }])
    setNote('')
    setIntensity(null)
    setGhost(null)
    setShowWarmupWizard(false)
    setWarmupTarget('')
    fetchGhostRecord(currentExercise.oefening_naam, selectedDate).then((g: any) => {
      setGhost(g)
      if (g?.sets_data) {
        const maxGhost = Math.max(
          ...g.sets_data
            .filter((s: any) => s.type !== 'warmup' && s.type !== 'opwarmset')
            .map((s: any) => s.gewicht || 0)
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

  const showPlateCalc = currentExercise ? isBarbellExercise(currentExercise.oefening_naam) : false

  const addSet = () => setSets([...sets, { id: genId(), gewicht: '', reps: '', type: 'work' }])
  const updateSet = (id: string, updated: any) => setSets(sets.map(s => s.id === id ? updated : s))
  const removeSet = (id: string) => setSets(sets.filter(s => s.id !== id))

  const cleanSets = (raw: any[]) =>
    raw
      .map(s => ({
        gewicht: parseFloat(s.gewicht as any) || 0,
        reps: parseFloat(s.reps as any) || 0,
        type: s.type || 'work',
      }))
      .filter(s => s.gewicht > 0 || s.reps > 0)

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
      setIsSaving(true)
      const finalNote = intensity ? `[${intensity.toUpperCase()}] ${note}` : note

      const [todayLogs, allTimeMax] = await Promise.all([
        fetchTodayExerciseSets(currentExercise.oefening_naam, selectedDate),
        fetchAllTimeMax(currentExercise.oefening_naam),
      ])
      let maxToday = 0
      todayLogs.forEach((log: any) =>
        log.sets_data.forEach((s: any) => {
          if (s.gewicht > maxToday && s.type !== 'warmup' && s.type !== 'opwarmset') maxToday = s.gewicht
        })
      )

      const { error } = await saveLog({
        oefening_naam: currentExercise.oefening_naam,
        categorie: currentExercise.categorie,
        datum: selectedDate,
        username: currentUser,
        sets_data: cleaned,
        notitie: finalNote,
      })
      setIsSaving(false)
      if (error) {
        toast({ message: 'Opslaan mislukt — probeer opnieuw' })
        return
      }
      onLogSaved?.()

      const workSets = cleaned.filter(s => s.type !== 'warmup' && s.type !== 'opwarmset')
      const sessionVolume = workSets.reduce((sum, s) => sum + s.gewicht * s.reps, 0)
      let prJustSet: { exercise: string; weight: number; reps: number } | null = null

      if (workSets.length > 0) {
        const currentMax = Math.max(...workSets.map(s => Number(s.gewicht)))
        if (allTimeMax > 0 && currentMax > allTimeMax && currentMax > maxToday && intensity !== 'failed') {
          confetti({ particleCount: 150, spread: 70, origin: { y: 0.7 }, colors: ['#3b82f6', '#f59e0b'] })
          prJustSet = {
            exercise: currentExercise.oefening_naam,
            weight: currentMax,
            reps: workSets.find(s => s.gewicht === currentMax)?.reps || 0,
          }
          setShowPRCard(prJustSet)
        }
      }

      setSessionStats(prev => ({
        exercisesDone: prev.exercisesDone + 1,
        totalSets: prev.totalSets + cleaned.length,
        totalVolume: prev.totalVolume + sessionVolume,
        prs: prJustSet ? [...prev.prs, prJustSet] : prev.prs,
      }))

      const rest = parseInt(localStorage.getItem('titan_rest_seconds') || '0', 10)
      if (rest > 0 && currentIndex + 1 < exercises.length) {
        window.dispatchEvent(new CustomEvent('rest-timer:start', { detail: rest }))
      }
    }
    const next = currentIndex + 1
    if (next >= exercises.length) setCompleted(true)
    else setCurrentIndex(next)
  }

  const goPrev = () => { if (currentIndex > 0) setCurrentIndex(currentIndex - 1) }

  if (completed) {
    const totalVolumeRounded = Math.round(sessionStats.totalVolume)
    return (
      <div className="space-y-5 pb-20 animate-in fade-in zoom-in-95 duration-500">
        <div className="text-center space-y-2 pt-4">
          <div className="text-primary text-6xl leading-none">✓</div>
          <h2 className="text-lg font-black text-white uppercase tracking-wider">Workout voltooid</h2>
          <p className="text-[10px] text-neutral-500 uppercase tracking-widest">{template.naam}</p>
        </div>

        <div className="grid grid-cols-3 gap-2 px-2">
          <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl text-center">
            <p className="text-2xl font-black text-white">{sessionStats.exercisesDone}</p>
            <p className="text-[8px] font-black text-neutral-600 uppercase tracking-widest mt-1">Oefeningen</p>
          </div>
          <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl text-center">
            <p className="text-2xl font-black text-white">{sessionStats.totalSets}</p>
            <p className="text-[8px] font-black text-neutral-600 uppercase tracking-widest mt-1">Sets</p>
          </div>
          <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl text-center">
            <p className="text-2xl font-black text-white">{totalVolumeRounded.toLocaleString('nl-NL')}</p>
            <p className="text-[8px] font-black text-neutral-600 uppercase tracking-widest mt-1">Volume kg</p>
          </div>
        </div>

        {sessionStats.prs.length > 0 && (
          <div className="px-2">
            <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-2xl space-y-3">
              <div className="flex items-center gap-2">
                <Trophy size={14} className="text-amber-400" />
                <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest">
                  {sessionStats.prs.length} {sessionStats.prs.length === 1 ? 'nieuwe PR' : 'nieuwe PRs'}
                </p>
              </div>
              <div className="space-y-1.5">
                {sessionStats.prs.map((pr, i) => (
                  <div key={i} className="flex justify-between items-center text-[10px]">
                    <span className="font-bold text-white uppercase tracking-tight truncate pr-2">{pr.exercise}</span>
                    <span className="font-mono font-black text-amber-400 shrink-0">{pr.weight}kg × {pr.reps}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="px-2 pt-2">
          <button
            onClick={onExit}
            className={THEME.btnPrimary + ' w-full py-4 uppercase tracking-widest font-black text-[10px]'}
          >
            Klaar
          </button>
        </div>
      </div>
    )
  }

  if (!currentExercise) return null

  const isLast = currentIndex + 1 === exercises.length

  return (
    <section className="space-y-3 animate-in fade-in duration-300 pb-20">
      <div className="flex items-center justify-between px-1">
        <button onClick={onExit} className="text-neutral-600 hover:text-white p-1" aria-label="Sluiten">
          <X size={20} />
        </button>
        <div className="text-center">
          <p className="text-[9px] font-black text-neutral-600 uppercase tracking-[0.3em]">{template.naam}</p>
          <p className="text-[10px] text-primary font-black uppercase tracking-widest mt-1">
            Oefening {currentIndex + 1} / {exercises.length}
          </p>
        </div>
        <div className="w-7" />
      </div>

      <div className="h-1 bg-white/5 rounded-full overflow-hidden">
        <div
          className="h-full bg-primary transition-all duration-500"
          style={{ width: `${((currentIndex + 1) / exercises.length) * 100}%` }}
        />
      </div>

      <RestTimer />

      {/* PANEL 1: OEFENING */}
      <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl space-y-3">
        <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest block">Oefening</label>
        <div className="flex gap-2 items-center">
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-black text-white uppercase tracking-tight truncate">{currentExercise.oefening_naam}</h2>
            <p className="text-[9px] font-bold text-neutral-600 uppercase tracking-widest mt-1">{currentExercise.categorie}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowWarmupWizard(!showWarmupWizard)}
            className={`px-3 py-3 rounded-xl border flex items-center justify-center transition-all ${showWarmupWizard ? 'bg-amber-500 text-black border-amber-500 shadow-lg shadow-amber-500/20' : 'bg-neutral-900 border-white/10 text-neutral-500 hover:text-amber-500 hover:border-amber-500/50'}`}
          >🔥</button>
        </div>
      </div>

      {showWarmupWizard && (
        <div className="bg-black/40 border border-white/10 rounded-2xl p-4 animate-in slide-in-from-top-2">
          <div className="flex flex-col gap-2 mb-4">
            <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest">Target Weight (kg)</label>
            <input type="number" autoFocus value={warmupTarget} onChange={e => setWarmupTarget(e.target.value)} placeholder="100" className="bg-transparent border-b-2 border-amber-500 text-2xl font-black text-white focus:outline-none w-full pb-1 transition-all" />
          </div>
          {parseFloat(warmupTarget) > 20 && <WarmupWizard targetWeight={parseFloat(warmupTarget)} onClose={() => setShowWarmupWizard(false)} />}
        </div>
      )}

      {!showWarmupWizard && (
        <>
          <ExerciseHistory currentUser={currentUser} exerciseName={currentExercise.oefening_naam} selectedDate={selectedDate} />
          <GhostOverlay
            currentUser={currentUser}
            ghostSets={ghost?.sets_data || null}
            ghostNote={ghost?.notitie}
            ghostDate={ghost?.datum}
          />
        </>
      )}

      {showPlateCalc && (
        <div className="animate-in fade-in slide-in-from-top-1 duration-200">
          <PlateCalculator targetWeight={topSetWeight} />
        </div>
      )}

      {/* PANEL 2: SETS */}
      <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl space-y-3">
        <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest block">Sets</label>
        <Reorder.Group axis="y" values={sets} onReorder={setSets} className="space-y-2">
          {sets.map((s, i) => (
            <SetRow
              key={s.id}
              index={i}
              set={s}
              ghost={ghost?.sets_data?.[i] ? { gewicht: ghost.sets_data[i].gewicht, reps: ghost.sets_data[i].reps } : null}
              onChange={(updated: any) => updateSet(s.id, updated)}
              onRemove={() => removeSet(s.id)}
              showRemove={sets.length > 1}
            />
          ))}
        </Reorder.Group>
        <button
          type="button"
          onClick={addSet}
          className="w-full py-3 border border-dashed border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest text-neutral-500 hover:text-primary hover:border-primary/30 transition-all"
        >
          + Set
        </button>
      </div>

      {/* PANEL 3: AFRONDING */}
      <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl space-y-3">
        <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest block">Afronding</label>
        <IntensitySelector value={intensity} onChange={setIntensity} />
        <input
          type="text"
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Notitie (optioneel)..."
          className={THEME.input + ' py-3 text-[10px] uppercase tracking-widest'}
        />
      </div>

      <div className="flex gap-2 pt-1">
        <button
          onClick={goPrev}
          disabled={currentIndex === 0}
          className="flex-1 py-4 rounded-2xl bg-white/5 text-neutral-500 disabled:opacity-30 uppercase font-black tracking-widest text-[10px] active:scale-95 transition-all"
        >
          ← Vorige
        </button>
        <button
          onClick={goNext}
          disabled={isSaving}
          className={THEME.btnPrimary + ' flex-[2] py-4 uppercase font-black tracking-widest text-[10px] flex items-center justify-center gap-2 active:scale-95'}
        >
          {isSaving ? 'Opslaan...' : isLast ? <><Check size={14} /> Voltooi workout</> : <>Volgende →</>}
        </button>
      </div>

      {showPRCard && (
        <PRCard
          exercise={showPRCard.exercise}
          weight={showPRCard.weight}
          reps={showPRCard.reps}
          date={new Date().toLocaleDateString('nl-NL')}
          onClose={() => setShowPRCard(null)}
        />
      )}
    </section>
  )
}
