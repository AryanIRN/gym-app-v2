'use client'
import { useState, useEffect, useRef, useMemo } from 'react'
import { THEME } from '@/lib/theme'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { Reorder } from 'framer-motion'
import confetti from 'canvas-confetti'

import { IntensitySelector } from './IntensitySelector'
import RestTimer from './RestTimer' 
import PRCard from './PRCard'
import { SetRow } from './SetRow'
import WarmupWizard from './wizard/WarmupWizard'
import GhostOverlay from './GhostOverlay'
import PlateCalculator from './PlateCalculator'
import NewExerciseModal from './NewExerciseModal'
import ExerciseHistory from './ExerciseHistory'

import { isBarbellExercise } from '@/lib/exercises'
import { LogEntry, SetData } from '@/app/types'

interface WorkoutFormProps {
  selectedDate: string
  onSaved: () => void
  initialLog?: LogEntry | null
  onCancelEdit?: () => void
  currentUser: string
}

export default function WorkoutForm({ selectedDate, onSaved, initialLog, onCancelEdit, currentUser }: WorkoutFormProps) {
  const { fetchGhostRecord, saveLog, fetchTodayExerciseSets, fetchAllTimeMax, fetchExercises } = useWorkoutData(currentUser)
  const [naam, setNaam] = useState('')
  const [sets, setSets] = useState<{ id: string; gewicht: number | string; reps: number | string; type?: string; locked: boolean }[]>([
    { id: 'init-1', gewicht: '', reps: '', type: 'work', locked: false }
  ])
  const [notitie, setNotitie] = useState('')
  const [intensity, setIntensity] = useState<'easy' | 'solid' | 'fail' | 'failed' | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [ghostSets, setGhostSets] = useState<{gewicht: number, reps: number, type?: string}[] | null>(null)
  const [ghostNote, setGhostNote] = useState<string>('')
  const [ghostDate, setGhostDate] = useState<string>('') 
  const [alleOefeningen, setAlleOefeningen] = useState<{naam: string, categorie: string}[]>([])
  const [availableCategories, setAvailableCategories] = useState<string[]>([])
  const [selCat, setSelCat] = useState<string | null>(null)
  const [showPRCard, setShowPRCard] = useState<{exercise: string, weight: number, reps: number} | null>(null)
  const [showWarmupWizard, setShowWarmupWizard] = useState(false)
  const [warmupTarget, setWarmupTarget] = useState<string>('')
  
  // NEW: State voor de custom dropdown
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [showNewExerciseModal, setShowNewExerciseModal] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const generateId = () => Math.random().toString(36).substring(2, 11)

  // Sluit dropdown als je buiten klikt
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (initialLog) {
      setNaam(initialLog.oefening_naam)
      setSets(initialLog.sets_data.map(s => ({ ...s, id: generateId(), locked: true })) || [{ id: generateId(), gewicht: '', reps: '', locked: false }])
      setSelCat(initialLog.categorie || null)
      let noteText = initialLog.notitie || ''
      if (noteText.includes('[EASY]')) { setIntensity('easy'); noteText = noteText.replace('[EASY]', '').trim(); }
      else if (noteText.includes('[SOLID]')) { setIntensity('solid'); noteText = noteText.replace('[SOLID]', '').trim(); }
      else if (noteText.includes('[FAIL]')) { setIntensity('fail'); noteText = noteText.replace('[FAIL]', '').trim(); }
      else if (noteText.includes('[FAILED]')) { setIntensity('failed'); noteText = noteText.replace('[FAILED]', '').trim(); }
      else { setIntensity(null); }
      setNotitie(noteText)
      setGhostSets(null)
      setGhostNote('')
    } else {
      setNaam(''); setSets([{ id: generateId(), gewicht: '', reps: '', type: 'work', locked: false }]); setNotitie(''); setIntensity(null); setSelCat(null);
    }
  }, [initialLog])

  useEffect(() => {
    const loadData = async () => {
      const data = await fetchExercises()
      if (data) {
        setAlleOefeningen(data)
        setAvailableCategories(Array.from(new Set(data.map((o: {naam: string, categorie: string}) => o.categorie))).filter(Boolean) as string[])
      }
    }
    loadData()
  }, [])

  useEffect(() => {
    if (initialLog) return
    const fetchGhost = async () => {
      if (naam.length < 3) { setGhostSets(null); setGhostNote(''); setGhostDate(''); return }
      
      const ghostRecord = await fetchGhostRecord(naam, selectedDate)

      if (ghostRecord) {
          setGhostSets(ghostRecord.sets_data)
          setGhostNote(ghostRecord.notitie || '')
          setGhostDate(ghostRecord.datum)
          
          const maxGhost = Math.max(...ghostRecord.sets_data.filter((s: {type?: string, gewicht: number}) => s.type !== 'warmup' && s.type !== 'opwarmset').map((s: {gewicht: number}) => s.gewicht || 0))
          if (maxGhost > 0) setWarmupTarget(maxGhost.toString())
      } else { 
        setGhostSets(null); 
        setGhostNote('');
        setGhostDate('');
      }
    }
    fetchGhost()
  }, [naam, selectedDate, initialLog, currentUser])

  const handleSetChange = (index: number, updatedSet: { id: string; gewicht: number | string; reps: number | string; type?: string; locked: boolean }) => {
    const newSets = [...sets]
    newSets[index] = updatedSet
    setSets(newSets)
  }

  const addSet = () => {
    const lastSet = sets[sets.length - 1]
    setSets([...sets, { id: generateId(), gewicht: '', reps: '', type: lastSet?.type || 'work', locked: false }])
  }

  const removeSet = (index: number) => {
      const newSets = sets.filter((_, i) => i !== index)
      setSets(newSets.length ? newSets : [{ id: generateId(), gewicht: '', reps: '', locked: false }])
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const matching = alleOefeningen.find(o => o.naam === naam)
    const finalNote = intensity ? `[${intensity.toUpperCase()}] ${notitie}` : notitie
    
    const cleanSets = sets.map(({ id, locked, gewicht, reps, ...rest }: any) => {
      const { pending, ...keep } = rest
      return {
        ...keep,
        gewicht: typeof gewicht === 'string' ? (parseFloat(gewicht) || 0) : gewicht,
        reps: typeof reps === 'string' ? (parseFloat(reps) || 0) : reps,
      }
    })
    const validSets = cleanSets.filter(s => s.reps > 0 || s.gewicht > 0)

    const payload = { 
        oefening_naam: naam, 
        username: currentUser, 
        datum: selectedDate, 
        sets_data: validSets, 
        notitie: finalNote, 
        categorie: selCat || matching?.categorie || 'Overig' 
    }

    // --- SERVER UPDATE ---
    const [todayLogs, allTimeMax] = await Promise.all([
      fetchTodayExerciseSets(payload.oefening_naam, selectedDate),
      fetchAllTimeMax(payload.oefening_naam)
    ])

    let maxToday = 0
    todayLogs.forEach((log: any) => log.sets_data.forEach((s: {gewicht: number, type?: string}) => { if (s.gewicht > maxToday && s.type !== 'warmup' && s.type !== 'opwarmset') maxToday = s.gewicht }))

    const { error } = await saveLog(payload, initialLog?.id ? String(initialLog.id) : undefined)
    setIsSaving(false)

    if (!error) {
      // Clear form after confirmed save
      if (!initialLog) {
        setNaam('')
        setSets([{ id: generateId(), gewicht: '', reps: '', type: 'work', locked: false }])
        setNotitie('')
        setIntensity(null)
        setSelCat(null)
        setWarmupTarget('')
        setShowWarmupWizard(false)
        setGhostNote('')

        const workSets = validSets.filter(s => s.type !== 'warmup' && s.type !== 'opwarmset')
        if (workSets.length > 0) {
          const currentMax = Math.max(...workSets.map(s => Number(s.gewicht)))
          if (allTimeMax > 0 && currentMax > allTimeMax && currentMax > maxToday && intensity !== 'failed') {
            confetti({ particleCount: 150, spread: 70, origin: { y: 0.7 }, colors: ['#3b82f6', '#f59e0b'] })
            setShowPRCard({ exercise: payload.oefening_naam, weight: currentMax, reps: workSets.find(s => s.gewicht === currentMax)?.reps || 0 })
          }
        }
      } else {
        if (onCancelEdit) onCancelEdit()
      }
      onSaved()
    }
  }

  // Top weight across non-warmup sets — drives plate calculator
  const topSetWeight = useMemo(() => {
    let max = 0
    for (const s of sets) {
      if (s.type === 'warmup' || s.type === 'opwarmset') continue
      const w = typeof s.gewicht === 'string' ? parseFloat(s.gewicht) : s.gewicht
      if (!isNaN(w as number) && (w as number) > max) max = w as number
    }
    return max
  }, [sets])

  const showPlateCalc = isBarbellExercise(naam)

  // Filter logica voor de custom dropdown
  const filteredOefeningen = useMemo(() => alleOefeningen.filter(o => {
    const matchesSearch = o.naam.toLowerCase().includes(naam.toLowerCase());
    const matchesCat = selCat ? o.categorie === selCat : true;
    return matchesSearch && matchesCat;
  }), [alleOefeningen, naam, selCat]);

  return (
    <section className="space-y-3 animate-in fade-in duration-300">
      {!initialLog && <RestTimer />}
      <form onSubmit={save} className="space-y-3">
        {initialLog && (
          <div className="flex justify-between items-center px-1">
            <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">Log bewerken</span>
            <button type="button" onClick={onCancelEdit} className="text-[10px] font-bold text-neutral-500 hover:text-white uppercase tracking-widest transition-colors">Annuleer</button>
          </div>
        )}

        {/* PANEL 1: OEFENING */}
        <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl space-y-3" ref={dropdownRef}>
          <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest block">Oefening</label>
          <div className="flex gap-2 relative">
            <div className="relative flex-1">
              <input
                type="text"
                value={naam}
                onFocus={() => setIsDropdownOpen(true)}
                onChange={e => { setNaam(e.target.value); setIsDropdownOpen(true); }}
                placeholder="OEFENING NAAM"
                className={THEME.input + " font-black pr-10 uppercase tracking-widest"}
                required
              />
              {isDropdownOpen && naam.length > 0 && (
                <div className={`absolute top-full left-0 w-full mt-1 z-[100] max-h-48 overflow-y-auto overflow-x-hidden no-scrollbar rounded-xl ${THEME.surface}`}>
                  {filteredOefeningen.map((o, i) => (
                    <div
                      key={i}
                      onClick={() => { setNaam(o.naam); setIsDropdownOpen(false); }}
                      className="p-3 border-b border-white/5 hover:bg-primary/20 text-xs font-bold text-white uppercase tracking-wider active:bg-primary transition-colors"
                    >
                      {o.naam}
                    </div>
                  ))}
                  {filteredOefeningen.length === 0 && (
                    <button
                      type="button"
                      onClick={() => { setIsDropdownOpen(false); setShowNewExerciseModal(true); }}
                      className="w-full p-3 text-left text-[10px] font-black text-primary uppercase tracking-widest hover:bg-primary/20 transition-colors"
                    >
                      + Maak nieuwe oefening: "{naam}"
                    </button>
                  )}
                </div>
              )}
              {!initialLog && ghostSets && <div className="absolute right-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-primary rounded-full animate-pulse shadow-[0_0_8px_var(--primary)]" />}
            </div>
            {!initialLog && naam.length > 2 && (
              <button
                type="button"
                onClick={() => setShowWarmupWizard(!showWarmupWizard)}
                className={`px-3 rounded-xl border flex items-center justify-center transition-all ${showWarmupWizard ? 'bg-amber-500 text-black border-amber-500 shadow-lg shadow-amber-500/20' : 'bg-neutral-900 border-white/10 text-neutral-500 hover:text-amber-500 hover:border-amber-500/50'}`}
              >🔥</button>
            )}
          </div>

          {availableCategories.length > 0 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {availableCategories.map(c => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setSelCat(selCat === c ? null : c)}
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all ${selCat === c ? 'bg-primary text-white' : 'bg-white/5 text-neutral-500 hover:text-neutral-300'}`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Conditional helpers — full width, no panel wrap (they're already self-contained) */}
        {showWarmupWizard && (
          <div className="bg-black/40 border border-white/10 rounded-2xl p-4 animate-in slide-in-from-top-2">
            <div className="flex flex-col gap-2 mb-4">
              <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest">Target Weight (kg)</label>
              <input type="number" autoFocus value={warmupTarget} onChange={e => setWarmupTarget(e.target.value)} placeholder="100" className="bg-transparent border-b-2 border-amber-500 text-2xl font-black text-white focus:outline-none w-full pb-1 transition-all" />
            </div>
            {parseFloat(warmupTarget) > 20 && <WarmupWizard targetWeight={parseFloat(warmupTarget)} onClose={() => setShowWarmupWizard(false)} />}
          </div>
        )}

        {!initialLog && naam.length >= 3 && !showWarmupWizard && (
          <>
            <ExerciseHistory currentUser={currentUser} exerciseName={naam} selectedDate={selectedDate} />
            <GhostOverlay currentUser={currentUser} ghostSets={ghostSets} ghostNote={ghostNote} ghostDate={ghostDate} />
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
              <SetRow key={s.id} index={i} set={s} ghost={ghostSets?.[i] || null} onChange={(updated) => handleSetChange(i, updated)} onRemove={() => removeSet(i)} showRemove={sets.length > 1} />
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
            value={notitie}
            onChange={(e) => setNotitie(e.target.value)}
            placeholder="Notitie (optioneel)..."
            className={THEME.input + " py-3 text-[10px] uppercase tracking-widest"}
          />
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className={THEME.btnPrimary + " w-full py-4 uppercase font-black tracking-widest text-[10px] active:scale-95"}
        >
          {isSaving ? 'Opslaan...' : (initialLog ? 'Update log' : 'Sla log op')}
        </button>
      </form>
      {showPRCard && <PRCard exercise={showPRCard.exercise} weight={showPRCard.weight} reps={showPRCard.reps} date={new Date().toLocaleDateString('nl-NL')} onClose={() => setShowPRCard(null)} />}
      <NewExerciseModal
        isOpen={showNewExerciseModal}
        initialName={naam}
        existingCategories={availableCategories}
        currentUser={currentUser}
        onCancel={() => setShowNewExerciseModal(false)}
        onCreated={async (ex) => {
          setShowNewExerciseModal(false)
          const fresh = await fetchExercises()
          if (fresh) {
            setAlleOefeningen(fresh)
            setAvailableCategories(Array.from(new Set(fresh.map((o: any) => o.categorie))).filter(Boolean) as string[])
          }
          setNaam(ex.naam)
          setSelCat(ex.categorie)
        }}
      />
    </section>
  )
}