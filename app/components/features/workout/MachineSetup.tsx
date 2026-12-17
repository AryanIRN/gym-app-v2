'use client'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { useBackHandler } from '@/app/hooks/useBackHandler'
import { useMachineSetup } from '@/app/hooks/useMachineSetup'
import { haptic } from '@/lib/haptics'
import {
  hasMachineSetup, specificLabels, suggestLabels, stepValue, settingsSummary, cleanSettings,
  MAX_SETTINGS, MAX_LABEL, MAX_VALUE, type MachineSetting,
} from '@/lib/machineSetup'

type Row = MachineSetting & { id: number }
let rowSeq = 0
const toRows = (list: MachineSetting[]): Row[] => list.map(s => ({ ...s, id: ++rowSeq }))

/**
 * Jouw afstelling voor deze machine (stoel 4, pad 6…). Toont een strook met
 * tegels als je hem al hebt opgeslagen, anders een knop om hem vast te leggen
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
  const submit = async () => {
    setSaving(true)
    const ok = await save(draft)
    setSaving(false)
    if (!ok) { toast({ message: 'Opslaan mislukt — probeer opnieuw' }); return }
    haptic('success')
    setOpen(false)
  }

  const used = new Set(draft.map(r => r.label.trim().toLowerCase()))
  const suggestions = suggestLabels(naam).filter(l => !used.has(l.toLowerCase())).slice(0, 5)
  const willClear = settings.length > 0 && cleanSettings(draft).length === 0
  const hint = specificLabels(naam).slice(0, 3).join(', ') || 'Stoel, pad, hendel'

  return (
    <>
      {settings.length ? (
        <button type="button" className="ms-strip" onClick={start}
          aria-label={`Afstelling: ${settingsSummary(settings)}. Tik om aan te passen`}>
          <span className="ms-ico" aria-hidden="true"><Icon name="settings" size={15} /></span>
          <span className="ms-tiles">
            {settings.map(s => (
              <span key={s.label} className="ms-tile">
                <span className="ms-tile-l">{s.label}</span>
                <span className="ms-tile-v num">{s.value}</span>
              </span>
            ))}
          </span>
          <Icon name="pen" size={14} color="var(--text-3)" />
        </button>
      ) : (
        <button type="button" className="ms-add" onClick={start}>
          <span className="ms-ico" aria-hidden="true"><Icon name="settings" size={15} /></span>
          <span className="ms-add-t">
            <b>Afstelling opslaan</b>
            <span>{hint}… dan staat je stand hier de volgende keer</span>
          </span>
          <Icon name="plus" size={15} color="var(--accent-text)" />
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
            <p className="sub ms-hint">Per plek het gaatje of nummer dat jij gebruikt. Alleen jij ziet dit.</p>

            <div className="ms-rows">
              {draft.map(r => (
                <div key={r.id} className="ms-row">
                  <input id={`ms-l-${r.id}`} className="ms-in-l" value={r.label} maxLength={MAX_LABEL}
                    placeholder="Plek" aria-label="Plek" autoCapitalize="sentences"
                    onChange={e => patch(r.id, { label: e.target.value })} />
                  <div className="ms-step">
                    <button type="button" onClick={() => step(r, -1)} aria-label={`${r.label || 'Waarde'} lager`}
                      disabled={stepValue(r.value, -1) === null}><Icon name="minus" size={14} /></button>
                    <input id={`ms-v-${r.id}`} className="ms-in-v num" value={r.value} maxLength={MAX_VALUE}
                      placeholder="?" aria-label={`${r.label || 'Plek'} stand`}
                      onChange={e => patch(r.id, { value: e.target.value })} />
                    <button type="button" onClick={() => step(r, 1)} aria-label={`${r.label || 'Waarde'} hoger`}
                      disabled={stepValue(r.value, 1) === null}><Icon name="plus" size={14} /></button>
                  </div>
                  <button type="button" className="ms-del" onClick={() => setDraft(d => d.filter(x => x.id !== r.id))}
                    aria-label={`${r.label || 'Plek'} weghalen`}><Icon name="x" size={14} /></button>
                </div>
              ))}
            </div>

            {draft.length < MAX_SETTINGS && (
              <div className="ms-sugg">
                <span className="ms-sugg-l">Plek toevoegen</span>
                {suggestions.map(l => (
                  <button key={l} type="button" className="chip" onClick={() => add(l)}>
                    <Icon name="plus" size={12} /> {l}
                  </button>
                ))}
                <button type="button" className="chip" onClick={() => add('')}>Anders…</button>
              </div>
            )}

            <button type="button" className={`btn btn-block btn-lg ${willClear ? 'btn-ghost' : 'btn-primary'}`}
              onClick={submit} disabled={saving} style={{ marginTop: 18 }}>
              <Icon name={willClear ? 'trash' : 'check'} size={17} stroke={2.4} />
              {saving ? 'Opslaan…' : willClear ? 'Afstelling wissen' : 'Opslaan'}
            </button>
          </div>
        </>,
        document.body,
      )}
    </>
  )
}
