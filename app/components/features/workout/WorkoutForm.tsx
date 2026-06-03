'use client'
import { useState, useEffect, useRef, useMemo } from 'react'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { Reorder } from 'framer-motion'
import confetti from 'canvas-confetti'

import { Icon, Eyebrow } from '@/app/components/ui/titan'

import { IntensitySelector } from './IntensitySelector'
import RestTimer from './RestTimer'
import PRCard from './PRCard'
import { SetRow, type EditableSet } from './SetRow'
import WarmupWizard from './wizard/WarmupWizard'
import PlateCalculator from './PlateCalculator'
import NewExerciseModal from './NewExerciseModal'
import ExerciseHistory from './ExerciseHistory'

import { isBarbellExercise } from '@/lib/exercises'
import { LogEntry } from '@/app/types'

interface WorkoutFormProps {
  selectedDate: string
  onSaved: () => void
  initialLog?: LogEntry | null
  onCancelEdit?: () => void
  currentUser: string
}

// A form set row — an editable set plus the form-only "locked" flag.
type FormSet = EditableSet & { locked?: boolean }

export default function WorkoutForm({ selectedDate, onSaved, initialLog, onCancelEdit, currentUser }: WorkoutFormProps) {
  const { fetchGhostRecord, saveLog, fetchTodayExerciseSets, fetchAllTimeMax, fetchExercises } = useWorkoutData(currentUser)
  const [naam, setNaam] = useState('')
  const [sets, setSets] = useState<FormSet[]>([
    { id: 'init-1', gewicht: '', reps: '', type: 'work', locked: false }
  ])
  const [notitie, setNotitie] = useState('')
  const [intensity, setIntensity] = useState<'easy' | 'solid' | 'fail' | 'failed' | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [ghostSets, setGhostSets] = useState<{gewicht: number, reps: number, type?: string}[] | null>(null)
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
      if (naam.length < 3) { setGhostSets(null); return }

      const ghostRecord = await fetchGhostRecord(naam, selectedDate)

      if (ghostRecord) {
          setGhostSets(ghostRecord.sets_data)

          const maxGhost = Math.max(...ghostRecord.sets_data.filter((s: {type?: string, gewicht: number}) => s.type !== 'warmup' && s.type !== 'opwarmset').map((s: {gewicht: number}) => s.gewicht || 0))
          if (maxGhost > 0) setWarmupTarget(maxGhost.toString())
      } else {
        setGhostSets(null);
      }
    }
    fetchGhost()
  }, [naam, selectedDate, initialLog, currentUser])

  const handleSetChange = (index: number, updatedSet: EditableSet) => {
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

    const cleanSets = sets.map((s) => {
      const cleaned: { gewicht: number; reps: number; type?: string; status?: string } = {
        gewicht: typeof s.gewicht === 'string' ? (parseFloat(s.gewicht) || 0) : s.gewicht,
        reps: typeof s.reps === 'string' ? (parseFloat(s.reps) || 0) : s.reps,
      }
      if (s.type !== undefined) cleaned.type = s.type
      if (s.status !== undefined) cleaned.status = s.status
      return cleaned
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
    todayLogs.forEach((log: { sets_data: { gewicht: number; type?: string; status?: string }[] }) => log.sets_data.forEach((s: {gewicht: number, type?: string, status?: string}) => { if (s.gewicht > maxToday && s.type !== 'warmup' && s.type !== 'opwarmset' && s.status !== 'failed') maxToday = s.gewicht }))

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

        const workSets = validSets.filter(s => s.type !== 'warmup' && s.type !== 'opwarmset' && s.status !== 'failed')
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

  // Best (all-time) kg shown in dropdown rows + "vorige keer" hint
  const ghostBest = useMemo(() => {
    if (!ghostSets) return 0
    let max = 0
    for (const s of ghostSets) {
      if (s.type === 'warmup' || s.type === 'opwarmset') continue
      if (s.gewicht > max) max = s.gewicht
    }
    return max
  }, [ghostSets])

  const ghostTop = useMemo(() => {
    if (!ghostSets) return null
    let best: { gewicht: number; reps: number } | null = null
    for (const s of ghostSets) {
      if (s.type === 'warmup' || s.type === 'opwarmset') continue
      if (!best || s.gewicht > best.gewicht) best = { gewicht: s.gewicht, reps: s.reps }
    }
    return best
  }, [ghostSets])

  const formValid = naam.trim().length > 0 && sets.some(s => {
    const w = typeof s.gewicht === 'string' ? parseFloat(s.gewicht) : s.gewicht
    const r = typeof s.reps === 'string' ? parseFloat(s.reps) : s.reps
    return (w || 0) > 0 || (r || 0) > 0
  })
  const canSave = formValid && !isSaving

  return (
    <section className="anim-up d3">
      {!initialLog && <RestTimer />}

      <form onSubmit={save} className="card" style={{ marginTop: !initialLog ? 'var(--stack)' : undefined }}>
        {/* HEADER — eyebrow + warmup toggle (or edit-mode bar) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 13 }}>
          {initialLog ? (
            <Eyebrow icon="pen" color="var(--gold)">Log bewerken</Eyebrow>
          ) : (
            <Eyebrow icon="pen">Snel loggen</Eyebrow>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {initialLog && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="chip"
                style={{ background: 'var(--surface-2)', color: 'var(--text-3)', fontSize: 11.5 }}
              >
                <Icon name="x" size={12} /> Annuleer
              </button>
            )}
            {!initialLog && naam.length > 2 && (
              <button
                type="button"
                onClick={() => setShowWarmupWizard(!showWarmupWizard)}
                className="chip"
                aria-label="Opwarm-wizard"
                style={
                  showWarmupWizard
                    ? { background: 'var(--gold-soft)', color: 'var(--gold)', border: '1px solid rgba(245,180,60,0.30)', fontSize: 13 }
                    : { background: 'var(--surface-2)', color: 'var(--text-3)', fontSize: 13 }
                }
              >🔥</button>
            )}
          </div>
        </div>

        {/* EXERCISE TYPEAHEAD */}
        <div style={{ position: 'relative' }} ref={dropdownRef}>
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            background: 'var(--surface-2)',
            border: '1px solid ' + (isDropdownOpen ? 'var(--accent-line)' : 'var(--line)'),
            borderRadius: 12, padding: '12px 14px',
            transition: 'border-color .2s',
          }}>
            <Icon name="dumbbell" size={17} color="var(--text-3)" />
            <input
              type="text"
              value={naam}
              onFocus={() => setIsDropdownOpen(true)}
              onChange={e => { setNaam(e.target.value); setIsDropdownOpen(true); }}
              placeholder="Kies of typ een oefening…"
              required
              style={{
                flex: 1, background: 'transparent', border: 'none', outline: 'none',
                color: 'var(--text)', fontSize: 15, fontWeight: 500, fontFamily: 'var(--font-ui)',
                minWidth: 0,
              }}
            />
            {!initialLog && ghostSets && (
              <span
                aria-hidden
                style={{ width: 6, height: 6, borderRadius: 99, flexShrink: 0, background: 'var(--accent)', boxShadow: '0 0 8px var(--accent-glow)', animation: 'pulse-dot 1.2s infinite' }}
              />
            )}
            {naam && (
              <button
                type="button"
                onClick={() => { setNaam(''); setIsDropdownOpen(true); }}
                className="icon-btn"
                aria-label="Wis oefening"
                style={{ width: 28, height: 28, background: 'transparent', border: 'none', color: 'var(--text-4)' }}
              >
                <Icon name="x" size={15} />
              </button>
            )}
          </div>

          {isDropdownOpen && naam.length > 0 && (
            <div
              className="anim-pop no-scrollbar"
              style={{
                position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 6, zIndex: 100,
                background: 'var(--bg-2)', border: '1px solid var(--line-strong)', borderRadius: 14,
                overflow: 'hidden', maxHeight: 210, overflowY: 'auto', overflowX: 'hidden',
                boxShadow: '0 12px 34px rgba(0,0,0,.45)',
              }}
            >
              {filteredOefeningen.map((o, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => { setNaam(o.naam); setIsDropdownOpen(false); }}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', gap: 11,
                    padding: '11px 14px', background: 'none', border: 'none',
                    borderTop: i ? '1px solid var(--line)' : 'none', cursor: 'pointer', textAlign: 'left',
                  }}
                >
                  <span style={{ flex: 1, fontWeight: 600, fontSize: 14, color: 'var(--text)' }}>{o.naam}</span>
                  <span className="sub" style={{ color: 'var(--text-3)', fontSize: 12 }}>{o.categorie}</span>
                </button>
              ))}
              {filteredOefeningen.length === 0 && (
                <button
                  type="button"
                  onClick={() => { setIsDropdownOpen(false); setShowNewExerciseModal(true); }}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', gap: 9,
                    padding: '12px 14px', background: 'none', border: 'none', cursor: 'pointer',
                    textAlign: 'left', color: 'var(--accent-2)', fontSize: 13, fontWeight: 600,
                    fontFamily: 'var(--font-ui)',
                  }}
                >
                  <Icon name="plus" size={15} color="var(--accent-2)" /> Maak nieuwe oefening: “{naam}”
                </button>
              )}
            </div>
          )}
        </div>

        {/* "Vorige keer" hint */}
        {!initialLog && ghostTop && naam && (
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 10, paddingLeft: 2 }}>
            Vorige keer · <b style={{ color: 'var(--text-2)' }} className="num">{ghostTop.gewicht}kg × {ghostTop.reps}</b>
            {ghostBest > 0 && <> · PR <b className="gold num">{ghostBest}kg</b></>}
          </p>
        )}

        {/* CATEGORY CHIPS */}
        {availableCategories.length > 0 && (
          <div className="no-scrollbar" style={{ display: 'flex', gap: 7, overflowX: 'auto', marginTop: 12 }}>
            {availableCategories.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setSelCat(selCat === c ? null : c)}
                className={'chip' + (selCat === c ? ' on' : '')}
                style={{ flexShrink: 0 }}
              >
                {c}
              </button>
            ))}
          </div>
        )}

        {/* Conditional helpers — self-contained, full width */}
        {showWarmupWizard && (
          <div
            className="anim-up"
            style={{
              background: 'var(--bg-2)', border: '1px solid var(--line)', borderRadius: 14,
              padding: 14, marginTop: 14,
            }}
          >
            <p className="stat-label" style={{ marginBottom: 8 }}>Target gewicht (kg)</p>
            <input
              type="number"
              autoFocus
              value={warmupTarget}
              onChange={e => setWarmupTarget(e.target.value)}
              placeholder="100"
              className="num"
              style={{
                width: '100%', background: 'transparent', border: 'none',
                borderBottom: '2px solid var(--gold)', color: 'var(--text)',
                fontSize: 24, padding: '0 0 6px', outline: 'none',
              }}
            />
            {parseFloat(warmupTarget) > 20 && (
              <div style={{ marginTop: 14 }}>
                <WarmupWizard targetWeight={parseFloat(warmupTarget)} onClose={() => setShowWarmupWizard(false)} />
              </div>
            )}
          </div>
        )}

        {!initialLog && naam.length >= 3 && !showWarmupWizard && (
          <div style={{ marginTop: 14 }}>
            <ExerciseHistory currentUser={currentUser} exerciseName={naam} selectedDate={selectedDate} />
          </div>
        )}

        {showPlateCalc && (
          <div className="anim-pop" style={{ marginTop: 14 }}>
            <PlateCalculator targetWeight={topSetWeight} />
          </div>
        )}

        {/* SETS */}
        <p className="stat-label" style={{ margin: '18px 0 8px' }}>Sets</p>
        <Reorder.Group axis="y" values={sets} onReorder={setSets} className="stack" style={{ ['--stack' as string]: '8px' }}>
          {sets.map((s, i) => (
            <SetRow key={s.id} index={i} set={s} ghost={ghostSets?.[i] || null} onChange={(updated) => handleSetChange(i, updated)} onRemove={() => removeSet(i)} showRemove={sets.length > 1} />
          ))}
        </Reorder.Group>
        <button
          type="button"
          onClick={addSet}
          className="btn btn-ghost btn-block"
          style={{ marginTop: 9, borderRadius: 11, fontSize: 13, padding: '10px' }}
        >
          <Icon name="plus" size={15} /> Set toevoegen
        </button>

        {/* INTENSITY */}
        <p className="stat-label" style={{ margin: '16px 0 8px' }}>Intensiteit</p>
        <IntensitySelector value={intensity} onChange={setIntensity} />

        {/* NOTE */}
        <p className="stat-label" style={{ margin: '16px 0 8px' }}>Notitie</p>
        <textarea
          value={notitie}
          onChange={(e) => setNotitie(e.target.value)}
          rows={2}
          placeholder="Notitie (optioneel)…"
          style={{
            width: '100%', resize: 'none', background: 'var(--surface-2)',
            border: '1px solid var(--line)', borderRadius: 12, padding: '11px 13px',
            color: 'var(--text)', fontSize: 14, lineHeight: 1.45, fontFamily: 'var(--font-ui)',
            outline: 'none',
          }}
        />

        <button
          type="submit"
          disabled={!canSave}
          className="btn btn-primary btn-block btn-lg"
          style={{ marginTop: 16, opacity: canSave ? 1 : 0.4 }}
        >
          <Icon name="check" size={18} stroke={2.4} color="var(--on-accent)" />
          {isSaving ? 'Opslaan…' : (initialLog ? 'Update log' : 'Opslaan')}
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
            setAvailableCategories(Array.from(new Set(fresh.map((o: {naam: string, categorie: string}) => o.categorie))).filter(Boolean) as string[])
          }
          setNaam(ex.naam)
          setSelCat(ex.categorie)
        }}
      />
    </section>
  )
}
