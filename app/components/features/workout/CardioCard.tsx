'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '@/lib/supabase'
import { Icon, IconBadge, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { useBackHandler } from '@/app/hooks/useBackHandler'
import { haptic } from '@/lib/haptics'
import {
  CARDIO_TYPES, QUICK_MINUTES, cardioType, cardioDetails, cardioExtra, dayTotals, draftToRow, entryToDraft, fieldHint,
  lastPerType, type CardioEntry, type CardioSoort, type CardioDraft, type CardioField,
} from '@/lib/cardio'

const COLS = 'id, soort, duur_min, snelheid, incline, niveau, afstand_km'
type Recent = CardioEntry & { datum: string }

interface CardioCardProps {
  currentUser: string
  selectedDate: string
}

/** Kort label onder het icoon; de volle naam staat in de sheet. */
const SHORT: Record<CardioSoort, string> = {
  loopband: 'Loopband', stairmaster: 'Stairs', fiets: 'Fiets', crosstrainer: 'Cross', roeien: 'Roeien',
}

const dayLabel = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' })

/**
 * Cardio per dag: welke apparaten je deed (loopband, stairmaster, fiets,
 * crosstrainer, roeimachine) en per sessie de cijfers die bij dat apparaat
 * horen. Meerdere sessies per dag; een nieuwe sessie begint met je cijfers
 * van de vorige keer op dat apparaat.
 */
export default function CardioCard({ currentUser, selectedDate }: CardioCardProps) {
  const toast = useToast()
  const [list, setList] = useState<CardioEntry[] | null>(null)
  const [recent, setRecent] = useState<Recent[]>([])
  const [failed, setFailed] = useState(false)

  // sheet
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [soort, setSoort] = useState<CardioSoort>('loopband')
  const [draft, setDraft] = useState<CardioDraft>({})
  const [prefilledFrom, setPrefilledFrom] = useState<string | null>(null)
  const [errors, setErrors] = useState<CardioField[]>([])
  const [busy, setBusy] = useState(false)
  const firstField = useRef<HTMLInputElement>(null)
  const close = () => setOpen(false)
  useBackHandler(open, close)

  useEffect(() => {
    let live = true
    Promise.all([
      supabase.from('cardio_logs').select(COLS).eq('username', currentUser).eq('datum', selectedDate)
        .order('created_at', { ascending: true }),
      supabase.from('cardio_logs').select(COLS + ', datum').eq('username', currentUser)
        .order('datum', { ascending: false }).order('created_at', { ascending: false }).limit(40),
    ]).then(([day, hist]) => {
      if (!live) return
      if (day.error) {
        console.error('Cardio laden mislukt:', day.error)
        setFailed(true)
        return
      }
      setList((day.data ?? []) as unknown as CardioEntry[])
      setRecent((hist.data ?? []) as unknown as Recent[])
    })
    return () => { live = false }
  }, [currentUser, selectedDate])

  if (failed) return null
  const loaded = list !== null
  const sessions = list ?? []
  const last = lastPerType(recent.filter(r => r.datum <= selectedDate))

  // ── sheet openen ──
  const prefillFor = (s: CardioSoort, keepDuur?: string): { d: CardioDraft; from: string | null } => {
    const prev = last[s]
    const d = prev ? entryToDraft(prev) : {}
    if (keepDuur !== undefined) d.duur_min = keepDuur
    return { d, from: prev ? prev.datum : null }
  }
  const openNew = (s: CardioSoort) => {
    haptic('tap')
    const { d, from } = prefillFor(s)
    setEditId(null); setSoort(s); setDraft(d); setPrefilledFrom(from); setErrors([])
    setOpen(true)
  }
  const openEdit = (e: CardioEntry) => {
    setEditId(e.id); setSoort(cardioType(e.soort).id); setDraft(entryToDraft(e)); setPrefilledFrom(null); setErrors([])
    setOpen(true)
  }
  const switchType = (s: CardioSoort) => {
    if (s === soort) return
    haptic('tap')
    if (editId === null) {
      const { d, from } = prefillFor(s, draft.duur_min)
      setDraft(d); setPrefilledFrom(from)
    }
    setSoort(s); setErrors([])
  }
  const setField = (k: CardioField, v: string) => {
    setDraft(d => ({ ...d, [k]: v.replace('.', ',') }))
    setErrors(es => es.filter(x => x !== k))
  }

  // ── opslaan / verwijderen ──
  const save = async () => {
    if (busy) return
    const res = draftToRow(soort, draft)
    if (!res.row) { setErrors(res.errors); return }
    setBusy(true)
    if (editId === null) {
      const { data, error } = await supabase.from('cardio_logs')
        .insert({ username: currentUser, datum: selectedDate, ...res.row }).select(COLS).single()
      setBusy(false)
      if (error || !data) { console.error('Cardio opslaan mislukt:', error); toast({ message: 'Opslaan mislukt — probeer het zo opnieuw' }); return }
      setList(l => [...(l ?? []), data as unknown as CardioEntry])
    } else {
      const { error } = await supabase.from('cardio_logs').update(res.row).eq('id', editId)
      setBusy(false)
      if (error) { console.error('Cardio opslaan mislukt:', error); toast({ message: 'Opslaan mislukt — probeer het zo opnieuw' }); return }
      setList(l => (l ?? []).map(x => (x.id === editId ? { ...x, ...res.row } : x)))
    }
    haptic('success')
    setOpen(false)
  }

  const remove = async () => {
    if (busy || editId === null) return
    const gone = sessions.find(s => s.id === editId)
    setBusy(true)
    const { error } = await supabase.from('cardio_logs').delete().eq('id', editId)
    setBusy(false)
    if (error || !gone) { console.error('Cardio verwijderen mislukt:', error); toast({ message: 'Verwijderen mislukt' }); return }
    setList(l => (l ?? []).filter(x => x.id !== editId))
    setOpen(false)
    toast({
      message: `${cardioType(gone.soort).naam} verwijderd`,
      onUndo: async () => {
        const { soort, duur_min, snelheid, incline, niveau, afstand_km } = gone
        const row = { soort, duur_min, snelheid, incline, niveau, afstand_km }
        const { data } = await supabase.from('cardio_logs')
          .insert({ username: currentUser, datum: selectedDate, ...row }).select(COLS).single()
        if (data) setList(l => [...(l ?? []), data as unknown as CardioEntry])
      },
    })
  }

  const type = cardioType(soort)
  const preview = draftToRow(soort, draft).row
  const extra = preview ? cardioExtra(preview) : null
  const editing = editId !== null

  return (
    <div className="card anim-up">
      <div className="row">
        <IconBadge icon="heart" tone="red" size="sm" />
        <div className="row-main">
          <p className="row-title">Cardio</p>
          <p className="row-meta">{sessions.length ? dayTotals(sessions) : 'Wat heb je gedaan?'}</p>
        </div>
        {sessions.length > 0 && (
          <button type="button" className="btn btn-soft btn-sm" onClick={() => openNew(cardioType(sessions[sessions.length - 1].soort).id)}>
            <Icon name="plus" size={14} stroke={2.2} /> Sessie
          </button>
        )}
      </div>

      {sessions.length === 0 ? (
        <div className="cd-pick" style={{ opacity: loaded ? 1 : 0.5 }}>
          {CARDIO_TYPES.map(t => (
            <button key={t.id} type="button" className="cd-pick-b" disabled={!loaded} onClick={() => openNew(t.id)}
              aria-label={`${t.naam} toevoegen`}>
              <Icon name={t.icon} size={24} stroke={1.7} />
              <span>{SHORT[t.id]}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="cd-list">
          {sessions.map(e => {
            const t = cardioType(e.soort)
            const det = cardioDetails(e)
            return (
              <button key={e.id} type="button" className="cd-item" onClick={() => openEdit(e)}
                aria-label={`${t.naam}${e.duur_min ? `, ${e.duur_min} min` : ''}${det ? `, ${det}` : ''}. Tik om aan te passen`}>
                <span className="cd-ico" aria-hidden="true"><Icon name={t.icon} size={20} stroke={1.7} /></span>
                <span className="cd-main" aria-hidden="true">
                  <b>{t.naam}</b>
                  <span className={det ? '' : 'none'}>{det || 'Tik om cijfers toe te voegen'}</span>
                </span>
                {e.duur_min ? (
                  <span className="cd-min num" aria-hidden="true">{e.duur_min}<small>min</small></span>
                ) : null}
                <Icon name="chevR" size={15} color="var(--text-4)" />
              </button>
            )
          })}
        </div>
      )}

      {open && createPortal(
        <>
          <div className="scrim anim-in ms-scrim" onClick={close} />
          <div className="sheet anim-sheet ms-sheet cd-sheet" role="dialog" aria-modal="true"
            aria-label={`Cardio: ${type.naam}`} onClick={e => e.stopPropagation()}>
            <div className="sheet-grab" />
            <div className="ms-head">
              <div style={{ minWidth: 0 }}>
                <Eyebrow icon="heart">{editing ? 'Cardio aanpassen' : 'Cardio'} · {dayLabel(selectedDate)}</Eyebrow>
                <p className="ms-title">{type.naam}</p>
              </div>
              <button type="button" className="icon-btn" onClick={close} aria-label="Sluiten">
                <Icon name="x" size={16} />
              </button>
            </div>

            <div className="cd-types" role="radiogroup" aria-label="Apparaat">
              {CARDIO_TYPES.map(t => (
                <button key={t.id} type="button" role="radio" aria-checked={t.id === soort} aria-label={t.naam}
                  className={`cd-type${t.id === soort ? ' on' : ''}`} onClick={() => switchType(t.id)}>
                  <Icon name={t.icon} size={22} stroke={1.7} />
                  <span>{SHORT[t.id]}</span>
                </button>
              ))}
            </div>

            <div className={`cd-fields n${type.fields.length}`}>
              {type.fields.map((f, i) => (
                <label key={f.key} className={`field cd-field${errors.includes(f.key) ? ' err' : ''}`}>
                  <input ref={i === 0 ? firstField : undefined} className="set-input" inputMode={f.decimal ? 'decimal' : 'numeric'}
                    placeholder="–" value={draft[f.key] ?? ''} aria-label={f.label} aria-invalid={errors.includes(f.key) || undefined}
                    enterKeyHint="done" onChange={e => setField(f.key, e.target.value)} />
                  <span className="field-label">{f.label}</span>
                </label>
              ))}
            </div>

            <div className="cd-quick" aria-label="Snel minuten kiezen">
              {QUICK_MINUTES.map(m => (
                <button key={m} type="button" className={`chip${draft.duur_min === String(m) ? ' on' : ''}`}
                  onClick={() => { haptic('tap'); setField('duur_min', String(m)) }}>
                  {m} min
                </button>
              ))}
            </div>

            {errors.length > 0 ? (
              <p className="ms-err" role="alert">
                {errors.map(k => type.fields.find(f => f.key === k)).filter(f => f !== undefined).map(fieldHint).join(' · ')}.
              </p>
            ) : (extra || prefilledFrom) ? (
              <div className="cd-note">
                {extra && <span className="cd-extra num">{extra}</span>}
                {prefilledFrom && (
                  <span className="cd-prev">
                    Ingevuld met je vorige keer ({dayLabel(prefilledFrom)})
                    <button type="button" onClick={() => { setDraft({}); setPrefilledFrom(null); firstField.current?.focus() }}>Leegmaken</button>
                  </span>
                )}
              </div>
            ) : null}

            <div className="cd-actions">
              {editing && (
                <button type="button" className="btn btn-lg cd-del" onClick={remove} disabled={busy} aria-label="Sessie verwijderen">
                  <Icon name="trash" size={17} />
                </button>
              )}
              <button type="button" className="btn btn-primary btn-block btn-lg" onClick={save} disabled={busy}>
                <Icon name="check" size={17} stroke={2.4} />
                {busy ? 'Opslaan…' : editing ? 'Opslaan' : `${type.naam} opslaan`}
              </button>
            </div>
          </div>
        </>,
        document.body,
      )}
    </div>
  )
}
