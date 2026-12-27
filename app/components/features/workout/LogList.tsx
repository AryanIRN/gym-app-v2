'use client'
import { useState, useEffect, useEffectEvent, useMemo, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { nameKey, nameMatch } from '@/lib/logs'
import { Reorder } from 'framer-motion'
import { useToast } from '@/app/components/ui/Toast'
import { SetRow, workSetNumber } from './SetRow'
import { emptyRow, isWarm, newSetId, num, type EditableSet } from '@/lib/setRows'
import { joinNote, splitNote, type Intensity } from '@/lib/intensity'
import { bestOf, mergeBest, newRecord, NO_BEST, strongerSet } from '@/lib/records'
import { logVolume } from '@/lib/stats'
import SaveSessionAsTemplate from './SaveSessionAsTemplate'
import { Icon, IconBadge, SectionHead, EmptyState } from '@/app/components/ui/titan'

import { LogEntry, SetData } from '@/app/types'
import { shortDate, todayLocal } from '@/lib/date'
import { nl } from '@/lib/format'

interface LogListProps {
  selectedDate: string;
  refreshTrigger: number;
  onEdit: (log: LogEntry) => void;
  autoEditLogs: boolean;
  onAutoEditStarted: () => void;
  currentUser: string;
  /** een log is aangepast, verwijderd of teruggezet: ververs de rest van het scherm */
  onChanged: () => void;
}

type LogPatch = Pick<LogEntry, 'oefening_naam' | 'sets_data'> & { notitie: string }

// Intensity → semantic label + token color (Dutch). Mirrors parseNote output.
const INTENSITY_META: Record<string, { label: string; color: string }> = {
  easy: { label: 'Makkelijk', color: 'var(--green)' },
  solid: { label: 'Goed', color: 'var(--gold-text)' },
  fail: { label: 'Tot falen', color: 'var(--red)' },
  failed: { label: 'Mislukt', color: 'var(--text-3)' },
  work: { label: 'Work', color: 'var(--text-3)' },
}

export default function LogList({ selectedDate, refreshTrigger, autoEditLogs, onAutoEditStarted, currentUser, onChanged }: LogListProps) {
  const { logs, fetchSessionLogs, removeLog, restoreLog } = useWorkoutData(currentUser)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editSets, setEditSets] = useState<EditableSet[]>([])
  const [editNote, setEditNote] = useState('')
  const [editNaam, setEditNaam] = useState('')
  const [editIntensity, setEditIntensity] = useState<Intensity | null>(null)
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [editStart, setEditStart] = useState('') // hoe de log was toen je hem opende
  const [prLogIds, setPrLogIds] = useState<Set<string>>(new Set())
  const [strongIds, setStrongIds] = useState<Set<string>>(new Set())
  const toast = useToast()

  const startInlineEdit = (log: LogEntry) => {
    const id = String(log.id)
    setExpandedId(id)
    setEditingId(id)
    setEditNaam(log.oefening_naam)
    const rows = (log.sets_data || []).map((s: SetData) => ({
      id: newSetId(),
      gewicht: s.gewicht,
      reps: s.reps,
      type: s.type || 'work',
      status: s.status,
    }))
    setEditSets(rows)
    const { intensity, note } = splitNote(log.notitie)
    setEditIntensity(intensity)
    setEditNote(note)
    setEditStart(JSON.stringify({
      oefening_naam: log.oefening_naam.trim(),
      sets_data: rows.map(s => ({ gewicht: num(s.gewicht), reps: num(s.reps), type: s.type, ...(s.status ? { status: s.status } : {}) })).filter(s => s.gewicht > 0 || s.reps > 0),
      notitie: joinNote(intensity, note),
    } satisfies LogPatch))
  }

  const cancelInlineEdit = () => {
    setEditingId(null)
    setEditSets([])
    setEditNote('')
    setEditNaam('')
    setEditIntensity(null)
  }

  const addEditSet = () => {
    setEditSets([...editSets, emptyRow(editSets[editSets.length - 1]?.type)])
  }

  const updateEditSet = (id: string, updated: EditableSet) => {
    setEditSets(editSets.map(s => s.id === id ? updated : s))
  }

  const removeEditSet = (id: string) => {
    setEditSets(editSets.filter(s => s.id !== id))
  }

  const editValid = editNaam.trim().length > 0 && editSets.some(s => num(s.gewicht) > 0 || num(s.reps) > 0)
  const editPatch: LogPatch = {
    oefening_naam: editNaam.trim(),
    sets_data: editSets
      .map(s => ({ gewicht: num(s.gewicht), reps: num(s.reps), type: s.type || 'work', ...(s.status ? { status: s.status } : {}) }))
      .filter(s => s.gewicht > 0 || s.reps > 0),
    notitie: joinNote(editIntensity, editNote),
  }
  const editingLog = editingId ? logs.find(l => String(l.id) === editingId) : undefined
  const isDirty = !!editingLog && JSON.stringify(editPatch) !== editStart

  /** Schrijft een wijziging weg; `log` is hoe het ervoor was. */
  const writeEdit = async (log: LogEntry, patch: LogPatch): Promise<boolean> => {
    let categorie: string | undefined
    if (nameKey(patch.oefening_naam) !== nameKey(log.oefening_naam)) {
      const { data } = await supabase.from('oefeningen').select('naam, categorie').ilike('naam', nameMatch(patch.oefening_naam)).limit(1)
      categorie = data?.[0]?.categorie ?? undefined
    }
    const { error } = await supabase.from('logs').update({ ...patch, ...(categorie ? { categorie } : {}) }).eq('id', log.id)
    if (error) {
      toast({ message: 'Opslaan mislukt. Probeer opnieuw' })
      return false
    }
    toast({
      message: `${patch.oefening_naam} aangepast`,
      onUndo: async () => {
        await supabase.from('logs').update({ oefening_naam: log.oefening_naam, sets_data: log.sets_data, notitie: log.notitie, categorie: log.categorie }).eq('id', log.id)
        onChanged()
      },
    })
    onChanged()
    return true
  }

  /** Klaar met bewerken. Wat je veranderde wordt altijd bewaard; false = nog niet compleet. */
  const finishEdit = async (): Promise<boolean> => {
    if (isSavingEdit) return false
    if (!editingLog || !isDirty) { cancelInlineEdit(); return true }
    if (!editValid) {
      toast({ message: 'Vul minstens één set in' })
      return false
    }
    setIsSavingEdit(true)
    const ok = await writeEdit(editingLog, editPatch)
    setIsSavingEdit(false)
    if (ok) cancelInlineEdit()
    return ok
  }

  // Ga je tijdens het bewerken naar een andere dag of een ander scherm, dan
  // wordt je wijziging alsnog bewaard.
  const openEdit = useRef<{ log: LogEntry; patch: LogPatch } | null>(null)
  const leave = useEffectEvent(() => {
    const e = openEdit.current
    openEdit.current = null
    if (e) void writeEdit(e.log, e.patch)
  })
  useEffect(() => () => leave(), [selectedDate])
  useEffect(() => { openEdit.current = editingLog && isDirty && editValid && !isSavingEdit ? { log: editingLog, patch: editPatch } : null })

  const toggleExpand = async (id: string | number | undefined) => {
    if (!id) return;
    const strId = String(id);
    if (!(await finishEdit())) return
    if (expandedId === strId) { setExpandedId(null); return }
    // opening a row enters inline edit (TITAN tap-to-unfold editor)
    const target = logs.find(l => String(l.id) === strId)
    if (target) startInlineEdit(target)
  }

  const parseNote = (note: string | undefined | null) => {
    if (!note) return { isWarRoom: false, cleanText: '', intensity: null, isFailed: false, phaseName: null }

    const isSuccess = note.includes('[SUCCESS]')
    const isWork = note.includes('[WORK]')
    const isFailed = note.includes('[FAILED]') || note.toLowerCase().includes('mislukt')
    const isWarRoom = isSuccess || isWork || isFailed || note.includes('[WAR_ROOM]') || note.includes('Fase ')

    const text = note
      .replace('[WAR_ROOM]', '')
      .replace('[TITAN_PROTOCOL]', '')
      .replace('[SUCCESS]', '')
      .replace('[FAILED]', '')
      .replace('[WORK]', '')
      .replace('[FAIL]', '')
      .replace('[EASY]', '')
      .replace('[SOLID]', '')
      .replace('PR Status: SOLID', '')
      .replace('PR Status: EASY', '')
      .replace('PR Status: FAIL', '')
      .split('.')[0] // Vaak staat de fase voor de punt
      .trim();

    let phaseName = null
    if (isWarRoom) {
      const match = note.match(/Fase\s+\d+:[^.]+/i)
      if (match) phaseName = match[0]
      else if (note.includes('FINAL BOSS')) phaseName = 'FINAL BOSS: 180KG'
    }

    let intensity = null;
    if (isFailed) intensity = 'failed'
    else if (isSuccess) intensity = 'solid'
    else if (isWork) intensity = 'work'
    else if (note.includes('[EASY]')) intensity = 'easy'
    else if (note.includes('[SOLID]')) intensity = 'solid'
    else if (note.includes('[FAIL]')) intensity = 'fail'

    return { isWarRoom, cleanText: text, intensity, isFailed, phaseName, isSuccess }
  }

  const getStats = (sets: SetData[]) => {
    let max = 0, reps = 0;
    sets?.forEach(s => {
      if (s.pending) return; // Suggestion from template, not actually logged
      const g = parseFloat(String(s.gewicht)) || 0;
      if (isWarm(s.type) || s.status === 'failed') return;
      if (g > max) max = g;
      reps = Math.max(reps, num(s.reps));
    });
    return { vol: logVolume({ sets_data: (sets ?? []).filter(s => !s.pending) }), max, reps };
  }

  // Short human summary of a log's sets, e.g. "100×5, 100×5, 102.5×4 kg".
  // A PR attempt shows its result instead of reps: "140kg ✓" (gelukt) / "140kg ✗" (niet).
  const setsSummary = (sets: SetData[]) => {
    if (!sets?.length) return ''
    const hasPr = sets.some(s => s.type === 'pr')
    const parts = sets.map(s =>
      s.type === 'pr'
        ? `${nl(s.gewicht)} kg ${s.status === 'failed' ? '✗' : '✓'}`
        : `${nl(s.gewicht)}×${s.reps}`
    )
    return hasPr ? parts.join(', ') : `${parts.join(', ')} kg`
  }

  const autoEditStarted = useEffectEvent(() => { onAutoEditStarted?.() })
  useEffect(() => {
    fetchSessionLogs(selectedDate)
    if (autoEditLogs) autoEditStarted()
  }, [selectedDate, refreshTrigger, autoEditLogs, fetchSessionLogs])

  // Per displayed log: was this the user's all-time max for that exercise at the moment it was created?
  useEffect(() => {
    if (!logs.length) return // niets te tonen; oude PR-ids horen bij geen enkele log meer
    let cancelled = false
    const computePRs = async () => {
      const uniqueNames = Array.from(new Set(logs.map(l => l.oefening_naam)))
      const ids = new Set<string>()
      const strong = new Set<string>()
      for (const name of uniqueNames) {
        const { data } = await supabase
          .from('logs')
          .select('id, datum, created_at, sets_data')
          .ilike('oefening_naam', nameMatch(name))
          .eq('username', currentUser)
          .order('datum', { ascending: true })
          .order('created_at', { ascending: true })
        if (!data) continue
        // Alleen een PR als er al een eerder record was om te verbeteren —
        // de allereerste log van een oefening is een startpunt, geen record.
        let best = NO_BEST
        for (const l of data) {
          const now = bestOf(l.sets_data as SetData[])
          if (newRecord(best, now)) ids.add(String(l.id))
          else if (strongerSet(best, now)) strong.add(String(l.id))
          best = mergeBest(best, now)
        }
      }
      if (!cancelled) { setPrLogIds(ids); setStrongIds(strong) }
    }
    computePRs()
    return () => { cancelled = true }
  }, [logs, currentUser])

  const handleDelete = async (id: string | number | undefined, name: string) => {
    if (!id) return
    cancelInlineEdit()
    setExpandedId(null)
    const deleted = await removeLog(String(id))
    if (deleted) {
      onChanged()
      toast({
        message: `${name} verwijderd`,
        onUndo: async () => { await restoreLog(deleted, selectedDate); onChanged() }
      })
    }
  }

  const processedLogs = useMemo(() => {
    return logs.map((log) => {
      const sets = log.sets_data || [];
      const pendingCount = sets.filter(s => s.pending).length;
      const allPending = sets.length > 0 && pendingCount === sets.length;
      return {
        ...log,
        stats: getStats(sets),
        noteData: parseNote(log.notitie),
        summary: setsSummary(sets),
        allPending,
      };
    });
  }, [logs]);

  const isToday = selectedDate === todayLocal()

  return (
    <>
      <div className="anim-up d4" style={{ paddingTop: 4 }}>
        <div style={{ paddingBottom: 'var(--s-3)' }}>
          <SectionHead icon="clock" meta={processedLogs.length > 0 ? `${processedLogs.length} ${processedLogs.length === 1 ? 'oefening' : 'oefeningen'}` : undefined}>
            {isToday ? 'Vandaag gelogd' : `Gelogd · ${shortDate(selectedDate)}`}
          </SectionHead>
        </div>

        {processedLogs.length === 0 ? (
          <div className="card" style={{ padding: 0 }}>
            <EmptyState
              icon="dumbbell"
              title={isToday ? 'Nog niks gelogd vandaag' : 'Niks gelogd op deze dag'}
              text={isToday ? 'Start een schema of log je eerste oefening.' : undefined}
            />
          </div>
        ) : (
          <div>
            {processedLogs.map((log) => {
              const { vol, max, reps } = log.stats;
              const { cleanText, phaseName, isWarRoom } = log.noteData;
              const strId = String(log.id);
              const isOpen = expandedId === strId;
              const isEditing = editingId === strId;
              const isPR = prLogIds.has(strId);
              const setCount = (log.sets_data || []).filter(s => !s.pending).length;

              return (
                <div
                  key={strId}
                  style={{
                    paddingBottom: 10,
                    position: 'relative',
                    zIndex: isOpen ? 20 : 10,
                  }}
                >
                  <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    {/* header — tap to toggle / unfold editor */}
                    <div
                      onClick={() => toggleExpand(log.id)}
                      className="row"
                      style={{ padding: '14px 15px', cursor: 'pointer' }}
                    >
                      <IconBadge icon={isPR ? 'trophy' : 'dumbbell'} tone={isPR ? 'gold' : 'neutral'} />

                      <div className="row-main">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--s-2)', minWidth: 0 }}>
                          <span className="row-title">{log.oefening_naam}</span>
                          {isPR && <span className="tag gold" title="Persoonlijk record toen gezet">PR</span>}
                          {strongIds.has(strId) && <span className="tag accent" title="Hoogste geschatte 1RM tot dan toe">Sterker</span>}
                          {isWarRoom && phaseName && <span className="tag accent">{phaseName}</span>}
                        </div>
                        {setCount > 0 && (
                          <p className="row-meta">
                            {setCount} {setCount === 1 ? 'set' : 'sets'}{max > 0 ? <> · top <span className="num">{nl(max)}</span> kg</> : reps > 0 ? <> · top <span className="num">{nl(reps)}</span> reps</> : null}
                          </p>
                        )}
                      </div>

                      <Icon name="chevD" size={17} color="var(--text-3)" style={{ flexShrink: 0, transition: 'transform .25s var(--ease)', transform: isOpen ? 'rotate(180deg)' : 'none' }} />
                    </div>

                    {/* unfolding editor */}
                    <div style={{ display: 'grid', gridTemplateRows: isOpen ? '1fr' : '0fr', transition: 'grid-template-rows .28s var(--ease)' }}>
                      <div style={{ overflow: 'hidden' }} inert={!isOpen}>
                        <div style={{ padding: '2px 15px 16px' }} onClick={e => e.stopPropagation()}>
                          <div className="hr" style={{ marginBottom: 14 }} />

                          {/* stats summary (volume + top set) */}
                          <div style={{ display: 'flex', gap: 16, marginBottom: 14, paddingLeft: 2 }}>
                            <div>
                              <p className="stat-label" style={{ marginBottom: 3 }}>Volume</p>
                              <p className="num" style={{ fontSize: 15, color: 'var(--text)' }}>{max > 0 ? `${nl(vol, 0)} kg` : 'zonder gewicht'}</p>
                            </div>
                            <div>
                              <p className="stat-label" style={{ marginBottom: 3 }}>Top set</p>
                              <p className="num" style={{ fontSize: 15, color: isPR ? 'var(--gold-text)' : 'var(--accent-text)' }}>{max > 0 ? `${nl(max)} kg` : `${nl(reps)} reps`}</p>
                            </div>
                          </div>

                          {cleanText && !isEditing && (
                            <div style={{ background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 12, padding: '11px 13px', marginBottom: 14 }}>
                              <p className="sub" style={{ color: 'var(--text-2)', fontStyle: 'italic', lineHeight: 1.45 }}>&ldquo;{cleanText}&rdquo;</p>
                            </div>
                          )}

                          {/* name */}
                          <p className="stat-label" style={{ marginBottom: 7 }}>Oefening</p>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 12, padding: '11px 13px', marginBottom: 14 }}>
                            <Icon name="dumbbell" size={16} color="var(--text-3)" />
                            <input
                              value={editNaam}
                              onChange={e => setEditNaam(e.target.value)}
                              placeholder="Naam oefening…"
                              className="input-bare"
                              style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)', fontSize: 15, fontWeight: 500, fontFamily: 'var(--font-ui)' }}
                            />
                          </div>

                          {/* sets */}
                          <p className="stat-label" style={{ marginBottom: 7 }}>Sets</p>
                          <Reorder.Group axis="y" values={editSets} onReorder={setEditSets} className="stack" style={{ '--stack': '8px' } as React.CSSProperties}>
                            {editSets.map((s, i) => (
                              <SetRow
                                key={s.id}
                                index={i}
                                number={workSetNumber(editSets, i)}
                                set={s}
                                onChange={(updated) => updateEditSet(s.id, updated)}
                                onRemove={() => removeEditSet(s.id)}
                                showRemove={editSets.length > 1}
                              />
                            ))}
                          </Reorder.Group>
                          <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 9, borderRadius: 11, fontSize: 13, padding: '10px' }} onClick={addEditSet}>
                            <Icon name="plus" size={15} /> Set toevoegen
                          </button>

                          {/* intensity (read-only chips reflecting parsed tag) */}
                          <p className="stat-label" style={{ margin: '14px 0 7px' }}>Intensiteit</p>
                          <div style={{ display: 'flex', gap: 7 }}>
                            {([...(editIntensity === 'failed' ? ['failed'] as const : []), 'easy', 'solid', 'fail'] as const).map(k => {
                              const v = INTENSITY_META[k]
                              const on = editIntensity === k
                              return (
                                <button
                                  type="button"
                                  key={k}
                                  className="chip"
                                  onClick={() => setEditIntensity(on ? null : k)}
                                  style={{
                                    flex: 1, justifyContent: 'center',
                                    background: on ? `color-mix(in oklab, ${v.color} 16%, transparent)` : 'var(--surface-2)',
                                    color: on ? v.color : 'var(--text-3)',
                                    border: '1px solid ' + (on ? `color-mix(in oklab, ${v.color} 35%, transparent)` : 'transparent'),
                                  }}
                                >
                                  {v.label}
                                </button>
                              )
                            })}
                          </div>

                          {/* note */}
                          <p className="stat-label" style={{ margin: '14px 0 7px' }}>Notitie</p>
                          <textarea
                            value={editNote}
                            onChange={e => setEditNote(e.target.value)}
                            rows={2}
                            placeholder="Bijv. vorm voelde sterk, rechterschouder licht gevoelig…"
                            style={{ width: '100%', resize: 'none', background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 12, padding: '11px 13px', color: 'var(--text)', fontSize: 14, lineHeight: 1.45, fontFamily: 'var(--font-ui)', outline: 'none' }}
                          />

                          {/* actions */}
                          <div style={{ display: 'flex', gap: 9, marginTop: 16 }}>
                            <button
                              type="button"
                              className="btn"
                              onClick={() => handleDelete(log.id, log.oefening_naam)}
                              style={{ background: 'rgba(251,94,94,0.12)', color: 'var(--red)', border: '1px solid rgba(251,94,94,0.25)', padding: '13px 16px' }}
                            >
                              <Icon name="trash" size={16} color="var(--red)" /> Verwijderen
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ flex: 1, opacity: (editValid && !isSavingEdit) ? 1 : 0.4 }}
                              disabled={!editValid || isSavingEdit}
                              onClick={async () => { if (await finishEdit()) setExpandedId(null) }}
                            >
                              <Icon name="check" size={17} stroke={2.4} color="var(--on-accent)" /> {isSavingEdit ? 'Opslaan…' : 'Opslaan'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      <SaveSessionAsTemplate currentUser={currentUser} logs={logs} />
    </>
  )
}
