'use client'
import { useState, useEffect, useRef, useMemo } from 'react'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { Reorder } from 'framer-motion'
import { celebrate } from '@/lib/celebrate'
import { haptic } from '@/lib/haptics'

import { Icon, Eyebrow } from '@/app/components/ui/titan'

import { IntensitySelector } from './IntensitySelector'
import RestTimer from './RestTimer'
import PRCard from './PRCard'
import { SetRow, workSetNumber } from './SetRow'
import WarmupWizard from './wizard/WarmupWizard'
import AdviceRow from './AdviceRow'
import PlateCalculator from './PlateCalculator'
import NewExerciseModal from './NewExerciseModal'
import MachineSetup from './MachineSetup'

import { isBarbellExercise } from '@/lib/exercises'
import { addRow, cleanSets, currentRow, emptyRow, ghostRows, isPristine, newSetId, plateTarget, rowsFromGhost, toggleDone, topGhost, withWarmup, type EditableSet, type GhostSet } from '@/lib/setRows'
import { joinNote, splitNote, type Intensity } from '@/lib/intensity'
import { bestOf, newRecord, strongerSet, type NewRecord } from '@/lib/records'
import { adviceFor, type Advice } from '@/lib/advice'
import { mostUsed, searchExercises } from '@/lib/exerciseSearch'
import { nl } from '@/lib/format'
import { useExerciseUsage } from '@/app/hooks/useExerciseUsage'
import { clearDraft, loadDraft, saveDraft } from '@/lib/drafts'
import { defaultRest, startRest } from '@/lib/restTimer'
import { shortDate } from '@/lib/date'
import { useToast } from '@/app/components/ui/Toast'
import { LogEntry } from '@/app/types'
import ChipScroll from '@/app/components/ui/ChipScroll'

interface WorkoutFormProps {
  selectedDate: string
  onSaved: () => void
  initialLog?: LogEntry | null
  onCancelEdit?: () => void
  currentUser: string
}

/** Wat je aan het invullen was, bewaard op dit toestel (tab wisselen, app gesloten). */
interface FormDraft { naam: string; sets: EditableSet[]; notitie: string; intensity: Intensity | null; selCat: string | null }
const DRAFT_MAX_AGE = 24 * 3600_000

export default function WorkoutForm({ selectedDate, onSaved, initialLog, onCancelEdit, currentUser }: WorkoutFormProps) {
  const { fetchHistory, saveLog, fetchBest, fetchExercises } = useWorkoutData(currentUser)
  const toast = useToast()
  const [draft] = useState(() => (initialLog ? null : loadDraft<FormDraft>('form', currentUser, DRAFT_MAX_AGE)?.data ?? null))
  const [naam, setNaam] = useState(draft?.naam ?? '')
  const [sets, setSets] = useState<EditableSet[]>(() => draft?.sets ?? [emptyRow()])
  const [notitie, setNotitie] = useState(draft?.notitie ?? '')
  const [intensity, setIntensity] = useState<Intensity | null>(draft?.intensity ?? null)
  const [isSaving, setIsSaving] = useState(false)
  // "vorige keer": resultaat onthouden mét de vraag (naam + datum) waar het bij hoort
  const [ghostRes, setGhostRes] = useState<{ key: string; sets: GhostSet[]; datum: string; note: string; advice: Advice | null } | null>(null)
  const [alleOefeningen, setAlleOefeningen] = useState<{naam: string, categorie: string}[]>([])
  const [availableCategories, setAvailableCategories] = useState<string[]>([])
  const [selCat, setSelCat] = useState<string | null>(draft?.selCat ?? null)
  const [showPRCard, setShowPRCard] = useState<(NewRecord & { exercise: string }) | null>(null)
  const [showWarmupWizard, setShowWarmupWizard] = useState(false)
  const usage = useExerciseUsage(currentUser)

  // NEW: State voor de custom dropdown
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [showNewExerciseModal, setShowNewExerciseModal] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)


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

  // Ander log om te bewerken (of terug naar leeg): formulier vullen tijdens het
  // renderen, zodat het nooit eerst met de oude waarden verschijnt.
  const [prevInitialLog, setPrevInitialLog] = useState<LogEntry | null>(null)
  const fill = (d: FormDraft | null) => {
    setNaam(d?.naam ?? ''); setSets(d?.sets ?? [emptyRow()]); setNotitie(d?.notitie ?? ''); setIntensity(d?.intensity ?? null); setSelCat(d?.selCat ?? null)
  }
  if (prevInitialLog !== (initialLog ?? null)) {
    setPrevInitialLog(initialLog ?? null)
    if (initialLog) {
      const { intensity, note } = splitNote(initialLog.notitie)
      fill({
        naam: initialLog.oefening_naam,
        sets: initialLog.sets_data.length ? initialLog.sets_data.map(s => ({ id: newSetId(), gewicht: s.gewicht, reps: s.reps, type: s.type, status: s.status, done: true })) : [emptyRow()],
        notitie: note, intensity, selCat: initialLog.categorie || null,
      })
    } else fill(loadDraft<FormDraft>('form', currentUser, DRAFT_MAX_AGE)?.data ?? null)
  }

  // Onafgemaakte invoer bewaren; bij het bewerken van een bestaande log niet.
  useEffect(() => {
    if (initialLog) return
    if (!naam.trim() && isPristine(sets) && !notitie && !intensity) clearDraft('form')
    else saveDraft<FormDraft>('form', currentUser, { naam, sets, notitie, intensity, selCat })
  }, [initialLog, currentUser, naam, sets, notitie, intensity, selCat])

  useEffect(() => {
    let live = true
    fetchExercises().then(data => {
      if (!live || !data) return
      setAlleOefeningen(data)
      setAvailableCategories(Array.from(new Set(data.map((o: {naam: string, categorie: string}) => o.categorie))).filter(Boolean) as string[])
    })
    return () => { live = false }
  }, [fetchExercises])

  const ghostWanted = !initialLog && naam.length >= 3
  const ghostKey = `${naam}|${selectedDate}`
  const ghost = ghostWanted && ghostRes?.key === ghostKey && ghostRes.sets.length ? ghostRes : null

  useEffect(() => {
    if (!ghostWanted) return
    // live: bij doortypen telt alleen het antwoord op de laatste naam
    let live = true
    fetchHistory(naam, selectedDate).then(list => {
      if (!live) return
      const rec = list[0]
      const rows = ghostRows(rec?.sets_data)
      setGhostRes({ key: ghostKey, sets: rows, datum: rec?.datum ?? '', note: splitNote(rec?.notitie).note, advice: adviceFor(list.map(h => ({ datum: h.datum, sets_data: h.sets_data, intensity: splitNote(h.notitie).intensity })), selectedDate) })
      // niets ingevuld: rijen van vorige keer klaarzetten. Wel iets ingevuld: alleen het grijs bijwerken.
      setSets(cur => (isPristine(cur) ? (rows.length || cur.some(s => s.ghost) ? rowsFromGhost(rows) : cur) : cur.map((s, i) => ({ ...s, ghost: rows[i] }))))
    })
    return () => { live = false }
  }, [ghostWanted, ghostKey, naam, selectedDate, fetchHistory])

  const updateSet = (u: EditableSet) => setSets(sets.map(s => (s.id === u.id ? u : s)))
  const removeSet = (id: string) => setSets(sets.length > 1 ? sets.filter(s => s.id !== id) : [emptyRow()])
  const tick = (s: EditableSet) => {
    const next = toggleDone(s)
    if (next === s) return
    updateSet(next)
    if (!next.done) return
    haptic('success')
    if (!initialLog && defaultRest() > 0) startRest(defaultRest())
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSaving) return
    setIsSaving(true)
    const name = naam.trim()
    const matching = alleOefeningen.find(o => o.naam === name)
    const clean = cleanSets(sets)
    const best = await fetchBest(name, initialLog?.id)
    const { error } = await saveLog({
      oefening_naam: name,
      username: currentUser,
      datum: selectedDate,
      sets_data: clean,
      notitie: joinNote(intensity, notitie),
      categorie: matching?.categorie || selCat || 'Overig',
    }, initialLog?.id ? String(initialLog.id) : undefined)
    setIsSaving(false)

    if (error) {
      console.error('Log opslaan mislukt:', error)
      toast({ message: 'Opslaan mislukt. Je sets staan er nog' })
      return
    }
    haptic('success')
    if (initialLog) {
      onCancelEdit?.()
    } else {
      clearDraft('form')
      fill(null)
      setShowWarmupWizard(false)
      const rec = intensity === 'failed' ? null : newRecord(best, bestOf(clean))
      const strong = intensity === 'failed' ? null : strongerSet(best, bestOf(clean))
      toast({ message: strong ? `Sterkste set ooit: ${nl(strong.weight)} kg × ${strong.reps}` : `${name} opgeslagen`, duration: strong ? 3500 : 2500 })
      if (strong) haptic('pr')
      if (rec) {
        void celebrate(0.7, 150)
        haptic('pr')
        setShowPRCard({ ...rec, exercise: name })
      }
    }
    onSaved()
  }

  const showPlateCalc = isBarbellExercise(naam)

  // Filter logica voor de custom dropdown
  const filteredOefeningen = useMemo(() => {
    const inCat = selCat ? alleOefeningen.filter(o => o.categorie === selCat) : alleOefeningen
    // nog niets getypt: je vaste oefeningen; bij een nieuwe gebruiker gewoon alles
    if (!naam.trim()) { const top = mostUsed(inCat, usage); return top.length ? top : searchExercises(inCat, '', usage) }
    return searchExercises(inCat, naam, usage)
  }, [alleOefeningen, naam, selCat, usage]);

  const formValid = naam.trim().length > 0 && cleanSets(sets).length > 0
  const canSave = formValid && !isSaving

  return (
    <section className="anim-up d3">
      <form onSubmit={save} className="card">
        {/* HEADER — eyebrow + warmup toggle (or edit-mode bar) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 13 }}>
          {initialLog ? (
            <Eyebrow icon="pen" color="var(--accent-text)">Log bewerken</Eyebrow>
          ) : (
            <Eyebrow icon="pen">Snel loggen</Eyebrow>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {initialLog && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="chip"
              >
                <Icon name="x" size={12} /> Annuleer
              </button>
            )}
            {!initialLog && naam.length > 2 && (
              <button
                type="button"
                onClick={() => setShowWarmupWizard(!showWarmupWizard)}
                className={'chip' + (showWarmupWizard ? ' on' : '')}
                aria-pressed={showWarmupWizard}
              ><Icon name="flame" size={13} /> Opwarmen</button>
            )}
          </div>
        </div>

        {/* EXERCISE TYPEAHEAD */}
        <div style={{ position: 'relative' }} ref={dropdownRef}>
          <div className="search-field">
            <Icon name="dumbbell" size={17} color="var(--text-3)" />
            <input
              type="text"
              value={naam}
              onFocus={() => setIsDropdownOpen(true)}
              onChange={e => { setNaam(e.target.value); setIsDropdownOpen(true); }}
              placeholder="Kies of typ een oefening…"
              required
              aria-label="Oefening"
              style={{ fontWeight: 500 }}
            />
            {ghost && (
              <span
                aria-hidden
                style={{ width: 6, height: 6, borderRadius: 99, flexShrink: 0, background: 'var(--accent)', boxShadow: '0 0 8px var(--accent-glow)', animation: 'pulse-dot 1.2s infinite' }}
              />
            )}
            {naam && (
              <button
                type="button"
                onClick={() => { setNaam(''); setIsDropdownOpen(true); }}
                className="search-clear"
                aria-label="Wis oefening"
              >
                <Icon name="x" size={15} />
              </button>
            )}
          </div>

          {isDropdownOpen && (naam.trim().length > 0 || filteredOefeningen.length > 0) && (
            <div
              className="anim-pop no-scrollbar"
              style={{
                position: 'absolute', top: '100%', left: 0, right: 0, marginTop: 6, zIndex: 100,
                background: 'var(--surface)', border: '1px solid var(--line-strong)', borderRadius: 'var(--r-input)',
                overflow: 'hidden', maxHeight: 230, overflowY: 'auto', overflowX: 'hidden',
                boxShadow: 'var(--shadow-pop)',
              }}
            >
              {!naam.trim() && usage.size > 0 && <p className="eyebrow" style={{ padding: '12px 14px 4px' }}>Doe je vaak</p>}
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
                  <span className="row-title" style={{ flex: 1, fontSize: 14 }}>{o.naam}</span>
                  <span className="row-meta" style={{ marginTop: 0 }}>{o.categorie}</span>
                </button>
              ))}
              {filteredOefeningen.length === 0 && (
                <button
                  type="button"
                  onClick={() => { setIsDropdownOpen(false); setShowNewExerciseModal(true); }}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', gap: 9,
                    padding: '12px 14px', background: 'none', border: 'none', cursor: 'pointer',
                    textAlign: 'left', color: 'var(--accent-text)', fontSize: 13, fontWeight: 600,
                    fontFamily: 'var(--font-ui)',
                  }}
                >
                  <Icon name="plus" size={15} color="var(--accent-text)" /> Maak nieuwe oefening: “{naam}”
                </button>
              )}
            </div>
          )}
        </div>

        {/* CATEGORY CHIPS */}
        {availableCategories.length > 0 && !alleOefeningen.some(o => o.naam === naam) && (
          <ChipScroll style={{ marginTop: 'calc(var(--s-3) - 14px)' }}>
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
          </ChipScroll>
        )}

        {/* afstelling van de machine — zodra er een bestaande oefening gekozen is */}
        {naam && (initialLog || alleOefeningen.some(o => o.naam === naam)) && (
          <div className="ms-slot-top">
            <MachineSetup key={naam} currentUser={currentUser} naam={naam} />
          </div>
        )}

        {/* Conditional helpers — self-contained, full width */}
        {showWarmupWizard && (
          <div style={{ marginTop: 'var(--s-4)' }}>
            <WarmupWizard
              key={ghost?.datum ?? ''}
              start={sets.find(s => s.ghost?.was)?.ghost?.gewicht ?? topGhost(ghost?.sets ?? [])}
              barbell={isBarbellExercise(naam)}
              onAdd={steps => setSets(withWarmup(sets, steps))}
              onClose={() => setShowWarmupWizard(false)}
            />
          </div>
        )}

        {/* SETS */}
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
          <p className="form-label">Sets</p>
          {ghost && <span className="sub" style={{ fontSize: 12, color: 'var(--text-3)' }}>Vorige keer {shortDate(ghost.datum)}</span>}
        </div>
        {ghost?.note && <p className="sub gs-note" style={{ marginBottom: 10 }}>&ldquo;{ghost.note}&rdquo;</p>}
        {!initialLog && ghost?.advice && <AdviceRow advice={ghost.advice} sets={sets} onSets={setSets} />}
        <Reorder.Group axis="y" values={sets} onReorder={setSets} className="stack" style={{ ['--stack' as string]: '12px' }}>
          {sets.map((s, i) => (
            <SetRow key={s.id} index={i} number={workSetNumber(sets, i)} set={s} active={!!ghost && i === currentRow(sets)} onToggle={() => tick(s)} onChange={updateSet} onRemove={() => removeSet(s.id)} showRemove={sets.length > 1} />
          ))}
        </Reorder.Group>
        <button
          type="button"
          onClick={() => setSets(addRow(sets))}
          className="btn btn-ghost btn-sm btn-block"
          style={{ marginTop: 'var(--s-3)' }}
        >
          <Icon name="plus" size={15} /> Set toevoegen
        </button>
        {ghost && isPristine(sets) && (
          <p className="gs-hint">Grijs is wat je vorige keer deed. Tik op het vinkje om het over te nemen, of typ iets anders.</p>
        )}

        {!initialLog && <div style={{ marginTop: 'var(--s-4)' }}><RestTimer /></div>}

        {showPlateCalc && (
          <div className="anim-pop" style={{ marginTop: 14 }}>
            <PlateCalculator targetWeight={plateTarget(sets)} />
          </div>
        )}

        {/* INTENSITY */}
        <p className="form-label">Intensiteit</p>
        <IntensitySelector value={intensity} onChange={setIntensity} />

        {/* NOTE */}
        <p className="form-label">Notitie <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>· optioneel</span></p>
        <textarea
          value={notitie}
          onChange={(e) => setNotitie(e.target.value)}
          rows={2}
          placeholder="Hoe voelde het?"
          className="textarea"
          aria-label="Notitie"
        />

        <button
          type="submit"
          disabled={!canSave}
          className="btn btn-primary btn-block btn-lg"
          style={{ marginTop: 'var(--s-5)' }}
        >
          <Icon name="check" size={18} stroke={2.4} />
          {isSaving ? 'Opslaan…' : (initialLog ? 'Update log' : 'Opslaan')}
        </button>
      </form>

      {showPRCard && <PRCard exercise={showPRCard.exercise} value={showPRCard.value} unit={showPRCard.unit} reps={showPRCard.reps} date={new Date().toLocaleDateString('nl-NL')} onClose={() => setShowPRCard(null)} />}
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
