'use client'
import { useState, useEffect, useEffectEvent, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { nameMatch } from '@/lib/logs'
import { Reorder } from 'framer-motion'
import { useToast } from '@/app/components/ui/Toast'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { SetRow, workSetNumber, type EditableSet } from './SetRow'
import SaveSessionAsTemplate from './SaveSessionAsTemplate'
import { Icon, IconBadge, SectionHead, EmptyState } from '@/app/components/ui/titan'

import { LogEntry, SetData } from '@/app/types'
import { todayLocal } from '@/lib/date'
import { nl } from '@/lib/format'

const genId = () => Math.random().toString(36).substring(2, 11)

const MONTHS_NL = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
function shortDate(d: string): string {
  const p = d.split('-')
  if (p.length !== 3) return d
  return `${parseInt(p[2], 10)} ${MONTHS_NL[parseInt(p[1], 10) - 1] ?? ''}`
}

interface LogListProps {
  selectedDate: string;
  refreshTrigger: number;
  onEdit: (log: LogEntry) => void;
  autoEditLogs: boolean;
  onAutoEditStarted: () => void;
  currentUser: string;
}

// Intensity → semantic label + token color (Dutch). Mirrors parseNote output.
const INTENSITY_META: Record<string, { label: string; color: string }> = {
  easy: { label: 'Makkelijk', color: 'var(--green)' },
  solid: { label: 'Goed', color: 'var(--gold-text)' },
  fail: { label: 'Tot falen', color: 'var(--red)' },
  failed: { label: 'Mislukt', color: 'var(--text-3)' },
  work: { label: 'Work', color: 'var(--text-3)' },
}

export default function LogList({ selectedDate, refreshTrigger, autoEditLogs, onAutoEditStarted, currentUser }: LogListProps) {
  const { logs, fetchSessionLogs, removeLog, restoreLog } = useWorkoutData(currentUser)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editSets, setEditSets] = useState<EditableSet[]>([])
  const [editNote, setEditNote] = useState('')
  const [editNaam, setEditNaam] = useState('')
  const [editIntensity, setEditIntensity] = useState<'easy' | 'solid' | 'fail' | null>(null)
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [prLogIds, setPrLogIds] = useState<Set<string>>(new Set())
  const toast = useToast()
  const confirm = useConfirm()

  const startInlineEdit = (log: LogEntry) => {
    const id = String(log.id)
    setExpandedId(id)
    setEditingId(id)
    setEditNaam(log.oefening_naam)
    setEditSets((log.sets_data || []).map((s: SetData) => ({
      id: genId(),
      gewicht: s.gewicht,
      reps: s.reps,
      type: s.type || 'work',
      status: s.status,
    })))
    const note = log.notitie || ''
    const initInt: 'easy' | 'solid' | 'fail' | null =
      note.includes('[EASY]') ? 'easy'
      : note.includes('[SOLID]') ? 'solid'
      : note.includes('[FAIL]') ? 'fail'
      : null
    setEditIntensity(initInt)
    setEditNote(note.replace(/\[(EASY|SOLID|FAIL|FAILED)\]/g, '').trim())
  }

  const cancelInlineEdit = () => {
    setEditingId(null)
    setEditSets([])
    setEditNote('')
    setEditNaam('')
    setEditIntensity(null)
  }

  const addEditSet = () => {
    const last = editSets[editSets.length - 1]
    setEditSets([...editSets, { id: genId(), gewicht: '', reps: '', type: last?.type || 'work' }])
  }

  const updateEditSet = (id: string, updated: EditableSet) => {
    setEditSets(editSets.map(s => s.id === id ? updated : s))
  }

  const removeEditSet = (id: string) => {
    setEditSets(editSets.filter(s => s.id !== id))
  }

  const saveInlineEdit = async (log: LogEntry) => {
    if (isSavingEdit) return
    setIsSavingEdit(true)
    const cleaned = editSets
      .map(s => ({
        gewicht: parseFloat(String(s.gewicht)) || 0,
        reps: parseFloat(String(s.reps)) || 0,
        type: s.type || 'work',
        ...(s.status ? { status: s.status } : {}),
      }))
      .filter(s => s.gewicht > 0 || s.reps > 0)

    const tag = editIntensity ? `[${editIntensity.toUpperCase()}] ` : ''
    const finalNote = (tag + editNote).trim()

    const { error } = await supabase.from('logs').update({
      oefening_naam: editNaam.trim() || log.oefening_naam,
      sets_data: cleaned,
      notitie: finalNote,
    }).eq('id', log.id)
    setIsSavingEdit(false)

    if (error) {
      toast({ message: 'Opslaan mislukt — probeer opnieuw' })
      return
    }
    cancelInlineEdit()
    fetchSessionLogs(selectedDate)
  }

  const toggleExpand = (id: string | number | undefined) => {
    if (!id) return;
    const strId = String(id);
    if (expandedId === strId) {
      // collapsing — also drop edit mode for this row
      if (editingId === strId) cancelInlineEdit()
      setExpandedId(null)
    } else {
      // opening a row enters inline edit (TITAN tap-to-unfold editor)
      const target = logs.find(l => String(l.id) === strId)
      if (target) startInlineEdit(target)
    }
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
    let vol = 0, max = 0;
    sets?.forEach(s => {
      if (s.pending) return; // Suggestion from template, not actually logged
      const g = parseFloat(String(s.gewicht)) || 0;
      vol += g * (parseFloat(String(s.reps)) || 0);
      if (s.type !== 'warmup' && s.status !== 'failed' && g > max) max = g;
    });
    return { vol, max };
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
      for (const name of uniqueNames) {
        const { data } = await supabase
          .from('logs')
          .select('id, datum, created_at, sets_data')
          .ilike('oefening_naam', nameMatch(name))
          .eq('username', currentUser)
          .order('datum', { ascending: true })
          .order('created_at', { ascending: true })
        if (!data) continue
        let runMax = 0
        for (const l of data) {
          const top = ((l.sets_data || []) as SetData[])
            .filter((s: SetData) => s.type !== 'warmup' && s.type !== 'opwarmset' && s.status !== 'failed')
            .reduce((m: number, s: SetData) => Math.max(m, parseFloat(String(s.gewicht)) || 0), 0)
          if (top > runMax && top > 0) {
            // Alleen een PR als er al een eerder record was om te verbeteren —
            // de allereerste log van een oefening is een startpunt, geen record.
            if (runMax > 0) ids.add(String(l.id))
            runMax = top
          }
        }
      }
      if (!cancelled) setPrLogIds(ids)
    }
    computePRs()
    return () => { cancelled = true }
  }, [logs, currentUser])

  const handleDelete = async (id: string | number | undefined, name: string) => {
    if (!id) return
    const ok = await confirm({
      title: `${name} verwijderen?`,
      message: 'Je kunt dit nog ongedaan maken via de balk onderin.',
      destructive: true,
      confirmLabel: 'Verwijder'
    })
    if (!ok) return
    const deleted = await removeLog(String(id))
    if (deleted) {
      toast({
        message: `${name} verwijderd`,
        onUndo: async () => { await restoreLog(deleted, selectedDate) }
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

  const editValid = editNaam.trim().length > 0 && editSets.some(s => (parseFloat(String(s.gewicht)) || 0) > 0 || (parseFloat(String(s.reps)) || 0) > 0)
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
              const { vol, max } = log.stats;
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
                          {isWarRoom && phaseName && <span className="tag accent">{phaseName}</span>}
                        </div>
                        {setCount > 0 && (
                          <p className="row-meta">
                            {setCount} {setCount === 1 ? 'set' : 'sets'}{max > 0 ? <> · top <span className="num">{nl(max)}</span> kg</> : null}
                          </p>
                        )}
                      </div>

                      <Icon name="chevD" size={17} color="var(--text-3)" style={{ flexShrink: 0, transition: 'transform .25s var(--ease)', transform: isOpen ? 'rotate(180deg)' : 'none' }} />
                    </div>

                    {/* unfolding editor */}
                    <div style={{ display: 'grid', gridTemplateRows: isOpen ? '1fr' : '0fr', transition: 'grid-template-rows .28s var(--ease)' }}>
                      <div style={{ overflow: 'hidden' }}>
                        <div style={{ padding: '2px 15px 16px' }} onClick={e => e.stopPropagation()}>
                          <div className="hr" style={{ marginBottom: 14 }} />

                          {/* stats summary (volume + top set) */}
                          <div style={{ display: 'flex', gap: 16, marginBottom: 14, paddingLeft: 2 }}>
                            <div>
                              <p className="stat-label" style={{ marginBottom: 3 }}>Volume</p>
                              <p className="num" style={{ fontSize: 15, color: 'var(--text)' }}>{nl(vol, 0)} kg</p>
                            </div>
                            <div>
                              <p className="stat-label" style={{ marginBottom: 3 }}>Top set</p>
                              <p className="num" style={{ fontSize: 15, color: isPR ? 'var(--gold-text)' : 'var(--accent-text)' }}>{nl(max)} kg</p>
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
                                ghost={null}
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
                            {(['easy', 'solid', 'fail'] as const).map(k => {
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
                              onClick={() => saveInlineEdit(log)}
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
