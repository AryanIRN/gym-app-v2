'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { useBackHandler } from '@/app/hooks/useBackHandler'
import { useMachineSetup } from '@/app/hooks/useMachineSetup'
import { haptic } from '@/lib/haptics'
import {
  hasMachineSetup, specificLabels, suggestLabels, stepValue, settingsSummary, cleanSettings, rowIssues,
  MAX_SETTINGS, MAX_LABEL, MAX_VALUE, type MachineSetting,
} from '@/lib/machineSetup'

type Row = MachineSetting & { id: number }
let rowSeq = 0
const toRows = (list: MachineSetting[]): Row[] => list.map(s => ({ ...s, id: ++rowSeq }))
/** lange standen ("hoog", "45°") kleiner zetten zodat ze in het vakje passen */
const sizeCls = (v: string) => (v.trim().length >= 4 ? ' xs' : v.trim().length === 3 ? ' sm' : '')

const ISSUE_TEXT = {
  naam: 'Geef elke stand een naam, bv. Stoel of Pad.',
  dubbel: 'Twee plekken met dezelfde naam — geef ze elk een eigen naam.',
}

/**
 * Jouw afstelling voor deze machine (stoel 4, pad 6…). Een strook met tegels
 * als je hem al hebt opgeslagen; anders een rustige knop om hem vast te leggen
 * (alleen bij machines, kabels, smith en rek-lifts).
 */
export default function MachineSetup({ currentUser, naam }: { currentUser: string; naam: string }) {
  const { settings, save } = useMachineSetup(currentUser, naam)
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Row[]>([])
  const [saving, setSaving] = useState(false)
  const focusRef = useRef<string | null>(null)
  const close = () => setOpen(false)
  useBackHandler(open, close)

  // na "plek toevoegen" meteen het juiste veld in
  useEffect(() => {
    if (!focusRef.current) return
    document.getElementById(focusRef.current)?.focus()
    focusRef.current = null
  })

  if (settings === null) return null
  if (!settings.length && !hasMachineSetup(naam)) return null

  const start = () => {
    const prefill = settings.length ? settings : specificLabels(naam).map(label => ({ label, value: '' }))
    setDraft(toRows(prefill.length ? prefill : [{ label: '', value: '' }]))
    setOpen(true)
  }
  const patch = (id: number, p: Partial<MachineSetting>) =>
    setDraft(d => d.map(r => (r.id === id ? { ...r, ...p } : r)))
  const add = (label: string) => {
    const id = ++rowSeq
    setDraft(d => [...d, { id, label, value: '' }])
    focusRef.current = label ? `ms-v-${id}` : `ms-l-${id}`
  }
  const step = (r: Row, dir: 1 | -1) => {
    const v = stepValue(r.value, dir)
    if (v === null) return
    haptic('tap')
    patch(r.id, { value: v })
  }

  const issues = rowIssues(draft)
  const firstIssue = issues.find(Boolean)
  const clean = cleanSettings(draft)
  const willClear = settings.length > 0 && clean.length === 0
  const nothing = settings.length === 0 && clean.length === 0
  const canSave = !saving && !firstIssue && !nothing

  const submit = async () => {
    if (!canSave) return
    setSaving(true)
    const ok = await save(draft)
    setSaving(false)
    if (!ok) { toast({ message: 'Opslaan mislukt — probeer het zo opnieuw' }); return }
    haptic('success')
    setOpen(false)
  }

  const used = new Set(draft.map(r => r.label.trim().toLowerCase()))
  const suggestions = suggestLabels(naam).filter(l => !used.has(l.toLowerCase())).slice(0, 5)
  const hint = specificLabels(naam).slice(0, 3).join(' · ') || 'Stoel · Pad · Hendel'

  return (
    <>
      {settings.length ? (
        <button type="button" className="ms-strip" onClick={start}
          aria-label={`Afstelling: ${settingsSummary(settings)}. Tik om aan te passen`}>
          <span className="ms-strip-h" aria-hidden="true">
            <span className="ms-strip-t"><Icon name="settings" size={13} /> Afstelling</span>
            <span className="ms-strip-e"><Icon name="pen" size={12} /> Aanpassen</span>
          </span>
          <span className={`ms-tiles n${Math.min(settings.length, 4)}`} aria-hidden="true">
            {settings.map(s => (
              <span key={s.label} className="ms-tile">
                <span className="ms-tile-l">{s.label}</span>
                <span className={`ms-tile-v num${sizeCls(s.value)}`}>{s.value}</span>
              </span>
            ))}
          </span>
        </button>
      ) : (
        <button type="button" className="ms-add" onClick={start}>
          <span className="ms-ico" aria-hidden="true"><Icon name="settings" size={14} /></span>
          <span className="ms-add-t">
            <b>Afstelling opslaan</b>
            <span>{hint}</span>
          </span>
          <span className="ms-add-plus" aria-hidden="true"><Icon name="plus" size={14} stroke={2.4} /></span>
        </button>
      )}

      {open && createPortal(
        <>
          <div className="scrim anim-in ms-scrim" onClick={close} />
          <div className="sheet anim-sheet ms-sheet" role="dialog" aria-modal="true" aria-label={`Afstelling ${naam}`}
            onClick={e => e.stopPropagation()}>
            <div className="sheet-grab" />
            <div className="ms-head">
              <div style={{ minWidth: 0 }}>
                <Eyebrow icon="settings">Afstelling</Eyebrow>
                <p className="ms-title">{naam}</p>
              </div>
              <button type="button" className="icon-btn" onClick={close} aria-label="Sluiten">
                <Icon name="x" size={16} />
              </button>
            </div>
            <p className="sub ms-hint">Het gaatje of nummer dat jij gebruikt, per plek op de machine. Alleen jij ziet dit.</p>

            <div className="ms-rows">
              {draft.map((r, i) => (
                <div key={r.id} className={`ms-row${issues[i] ? ' err' : ''}`}>
                  <input id={`ms-l-${r.id}`} className="ms-in-l" value={r.label} maxLength={MAX_LABEL}
                    placeholder="Naam plek" aria-label="Plek" autoCapitalize="sentences" enterKeyHint="next"
                    aria-invalid={issues[i] ? true : undefined}
                    onChange={e => patch(r.id, { label: e.target.value })} />
                  <div className="ms-step">
                    <button type="button" onClick={() => step(r, -1)} aria-label={`${r.label || 'Stand'} lager`}
                      disabled={stepValue(r.value, -1) === null}><Icon name="minus" size={15} stroke={2.2} /></button>
                    <input id={`ms-v-${r.id}`} className={`ms-in-v num${sizeCls(r.value)}`} value={r.value} maxLength={MAX_VALUE}
                      placeholder="?" aria-label={`${r.label || 'Plek'} stand`} enterKeyHint="done"
                      autoCapitalize="characters" autoComplete="off"
                      onChange={e => patch(r.id, { value: e.target.value })} />
                    <button type="button" onClick={() => step(r, 1)} aria-label={`${r.label || 'Stand'} hoger`}
                      disabled={stepValue(r.value, 1) === null}><Icon name="plus" size={15} stroke={2.2} /></button>
                  </div>
                  <button type="button" className="ms-del" onClick={() => setDraft(d => d.filter(x => x.id !== r.id))}
                    aria-label={`${r.label || 'Plek'} weghalen`}><Icon name="x" size={14} /></button>
                </div>
              ))}
              {draft.length === 0 && <p className="ms-empty">Geen plekken. Voeg er hieronder een toe{settings.length ? ', of wis je afstelling.' : '.'}</p>}
            </div>

            {firstIssue && <p className="ms-err" role="alert">{ISSUE_TEXT[firstIssue]}</p>}

            {draft.length < MAX_SETTINGS ? (
              <div className="ms-sugg">
                <span className="ms-sugg-l">Plek toevoegen</span>
                {suggestions.map(l => (
                  <button key={l} type="button" className="chip" onClick={() => add(l)}>
                    <Icon name="plus" size={12} /> {l}
                  </button>
                ))}
                <button type="button" className="chip" onClick={() => add('')}>
                  <Icon name="pen" size={12} /> Eigen naam
                </button>
              </div>
            ) : (
              <p className="ms-max">Maximaal {MAX_SETTINGS} plekken per machine.</p>
            )}

            <button type="button" className={`btn btn-block btn-lg ms-save ${willClear ? 'btn-danger' : 'btn-primary'}`}
              onClick={submit} disabled={!canSave}>
              <Icon name={willClear ? 'trash' : 'check'} size={17} stroke={2.4} />
              {saving ? 'Opslaan…' : willClear ? 'Afstelling wissen' : 'Opslaan'}
            </button>
            {nothing && !firstIssue && <p className="ms-foot">Vul bij minstens één plek een stand in.</p>}
          </div>
        </>,
        document.body,
      )}
    </>
  )
}
