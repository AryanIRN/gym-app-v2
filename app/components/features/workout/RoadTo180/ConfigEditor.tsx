'use client'
import { useState } from 'react'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import {
  WarRoomConfig, WarRoomPhase, PhaseKind,
  DEFAULT_WAR_ROOM_CONFIG, saveWarRoomConfig, phaseLabel, fmtPhaseDates,
} from './config'

const inputStyle: React.CSSProperties = {
  width: '100%', background: 'var(--surface-2)', border: '1px solid var(--line)',
  borderRadius: 10, padding: '10px 12px', color: 'var(--text)', fontSize: 14,
  fontFamily: 'var(--font-ui)', outline: 'none',
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <p className="stat-label" style={{ marginBottom: 5 }}>{label}</p>
      {children}
    </div>
  )
}

const KINDS: [PhaseKind, string][] = [['normal', 'Normaal'], ['deload', 'Deload'], ['boss', 'Boss']]

function PhaseEditor({
  phase, index, open, onToggle, onChange, onRemove, canRemove,
}: {
  phase: WarRoomPhase; index: number; open: boolean; onToggle: () => void
  onChange: (p: WarRoomPhase) => void; onRemove: () => void; canRemove: boolean
}) {
  const set = <K extends keyof WarRoomPhase>(key: K, value: WarRoomPhase[K]) =>
    onChange({ ...phase, [key]: value })
  const num = (v: string) => Number(v) || 0

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div onClick={onToggle} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '13px 15px', cursor: 'pointer' }}>
        <span className="chip on" style={{ flexShrink: 0, fontSize: 10, padding: '5px 10px' }}>{phaseLabel(phase, index)}</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontWeight: 600, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{phase.name}</p>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>{fmtPhaseDates(phase)} · top {phase.topSingle}kg</p>
        </div>
        <Icon name="chevD" size={16} color="var(--text-4)" style={{ flexShrink: 0, transition: 'transform .25s var(--ease)', transform: open ? 'rotate(180deg)' : 'none' }} />
      </div>

      <div style={{ display: 'grid', gridTemplateRows: open ? '1fr' : '0fr', transition: 'grid-template-rows .28s var(--ease)' }}>
        <div style={{ overflow: 'hidden' }}>
          <div style={{ padding: '0 15px 15px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="hr" />

            <Field label="Naam">
              <input style={inputStyle} value={phase.name} onChange={e => set('name', e.target.value)} />
            </Field>

            <Field label="Type fase">
              <div className="seg">
                {KINDS.map(([kind, label]) => (
                  <button key={kind} className={phase.kind === kind ? 'on' : ''} onClick={() => set('kind', kind)}>
                    {label}
                  </button>
                ))}
              </div>
            </Field>

            <div style={{ display: 'flex', gap: 10 }}>
              <Field label="Start">
                <input style={inputStyle} type="date" value={phase.startDate} onChange={e => set('startDate', e.target.value)} />
              </Field>
              <Field label="Einde">
                <input style={inputStyle} type="date" value={phase.endDate} onChange={e => set('endDate', e.target.value)} />
              </Field>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <Field label="Top single (kg)">
                <input style={inputStyle} type="number" inputMode="decimal" value={String(phase.topSingle)} onChange={e => set('topSingle', num(e.target.value))} />
              </Field>
              <Field label="Werkgewicht (kg)">
                <input style={inputStyle} type="number" inputMode="decimal" value={String(phase.workWeight)} onChange={e => set('workWeight', num(e.target.value))} />
              </Field>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <Field label="Werksets">
                <input style={inputStyle} type="number" inputMode="numeric" value={String(phase.workSets)} onChange={e => set('workSets', num(e.target.value))} />
              </Field>
              <Field label="Reps (bv. 5-8)">
                <input style={inputStyle} value={phase.workReps} onChange={e => set('workReps', e.target.value)} />
              </Field>
            </div>

            <Field label="Focus">
              <textarea style={{ ...inputStyle, resize: 'vertical', minHeight: 54 }} value={phase.focus} onChange={e => set('focus', e.target.value)} />
            </Field>

            <div style={{ display: 'flex', gap: 10 }}>
              <Field label="Accessory oefening">
                <input style={inputStyle} value={phase.accessory} onChange={e => set('accessory', e.target.value)} />
              </Field>
              <Field label="Accessory sets">
                <input style={inputStyle} value={phase.accSets} onChange={e => set('accSets', e.target.value)} />
              </Field>
            </div>

            <Field label="Accessory omschrijving">
              <textarea style={{ ...inputStyle, resize: 'vertical', minHeight: 44 }} value={phase.accDesc} onChange={e => set('accDesc', e.target.value)} />
            </Field>

            {canRemove && (
              <button
                onClick={onRemove}
                className="chip"
                style={{ alignSelf: 'flex-start', background: 'rgba(251,94,94,0.12)', border: '1px solid rgba(251,94,94,0.25)', color: 'var(--red)' }}
              >
                <Icon name="trash" size={13} /> Fase verwijderen
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ConfigEditor({
  currentUser, config, onClose, onSaved,
}: {
  currentUser: string
  config: WarRoomConfig
  onClose: () => void
  onSaved: (cfg: WarRoomConfig) => void
}) {
  const [draft, setDraft] = useState<WarRoomConfig>(() => JSON.parse(JSON.stringify(config)))
  const [openPhase, setOpenPhase] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const toast = useToast()
  const confirm = useConfirm()

  const set = <K extends keyof WarRoomConfig>(key: K, value: WarRoomConfig[K]) =>
    setDraft(d => ({ ...d, [key]: value }))

  const setPhase = (index: number, phase: WarRoomPhase) =>
    setDraft(d => ({ ...d, phases: d.phases.map((p, i) => (i === index ? phase : p)) }))

  const addPhase = () => {
    setDraft(d => {
      const last = d.phases[d.phases.length - 1] ?? DEFAULT_WAR_ROOM_CONFIG.phases[0]
      const copy: WarRoomPhase = { ...last, name: `Fase ${d.phases.length + 1}` }
      return { ...d, phases: [...d.phases, copy] }
    })
    setOpenPhase(draft.phases.length)
  }

  const removePhase = async (index: number) => {
    const ok = await confirm({
      title: 'Fase verwijderen?',
      message: `"${draft.phases[index].name}" wordt uit het protocol gehaald.`,
      confirmLabel: 'Verwijder',
      destructive: true,
    })
    if (!ok) return
    setDraft(d => ({ ...d, phases: d.phases.filter((_, i) => i !== index) }))
    setOpenPhase(null)
  }

  const resetDefaults = async () => {
    const ok = await confirm({
      title: 'Standaard herstellen?',
      message: 'Alle velden gaan terug naar het originele Road to 180-protocol. Pas definitief na opslaan.',
      confirmLabel: 'Herstel',
    })
    if (ok) setDraft(JSON.parse(JSON.stringify(DEFAULT_WAR_ROOM_CONFIG)))
  }

  const save = async () => {
    if (!draft.exercise.trim()) { toast({ message: 'Vul een oefening in' }); return }
    if (draft.goal <= 0) { toast({ message: 'Doelgewicht moet groter dan 0 zijn' }); return }
    if (draft.phases.length === 0) { toast({ message: 'Minstens één fase nodig' }); return }
    setSaving(true)
    const ok = await saveWarRoomConfig(currentUser, draft)
    setSaving(false)
    if (!ok) { toast({ message: 'Opslaan mislukt' }); return }
    toast({ message: 'War Room opgeslagen' })
    onSaved(draft)
  }

  return (
    <div className="page stack">
      <div className="anim-up" style={{ padding: '4px 4px 6px' }}>
        <button className="chip" style={{ background: 'transparent', padding: '4px 4px 4px 0', color: 'var(--text-3)' }} onClick={onClose}>
          <Icon name="chevL" size={16} /> War room
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
          <Icon name="settings" size={20} color="var(--gold)" />
          <p className="eyebrow" style={{ color: 'var(--gold)', letterSpacing: '0.2em' }}>Configuratie</p>
        </div>
        <h1 className="h1" style={{ fontSize: 30, marginTop: 8 }}>Stel je protocol in</h1>
      </div>

      {/* ── doel ── */}
      <div className="card anim-up d1" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Eyebrow icon="target" color="var(--gold)">Doel</Eyebrow>
        <div style={{ display: 'flex', gap: 10 }}>
          <Field label="Oefening">
            <input style={inputStyle} value={draft.exercise} onChange={e => set('exercise', e.target.value)} />
          </Field>
          <Field label="Categorie">
            <input style={inputStyle} value={draft.category} onChange={e => set('category', e.target.value)} />
          </Field>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Field label="Doelgewicht (kg)">
            <input style={inputStyle} type="number" inputMode="decimal" value={String(draft.goal)} onChange={e => set('goal', Number(e.target.value) || 0)} />
          </Field>
          <Field label="Basisgewicht (kg)">
            <input style={inputStyle} type="number" inputMode="decimal" value={String(draft.baseWeight)} onChange={e => set('baseWeight', Number(e.target.value) || 0)} />
          </Field>
        </div>
        <Field label="Doeldatum (D-day)">
          <input style={inputStyle} type="date" value={draft.targetDate} onChange={e => set('targetDate', e.target.value)} />
        </Field>
      </div>

      {/* ── fases ── */}
      <div className="anim-up d2" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 4px 0' }}>
        <Eyebrow icon="layers">Fases</Eyebrow>
        <span className="sub" style={{ color: 'var(--text-3)' }}>{draft.phases.length} {draft.phases.length === 1 ? 'fase' : 'fases'}</span>
      </div>
      <div className="stack anim-up d2" style={{ ['--stack' as string]: '9px' }}>
        {draft.phases.map((phase, i) => (
          <PhaseEditor
            key={i}
            phase={phase}
            index={i}
            open={openPhase === i}
            onToggle={() => setOpenPhase(openPhase === i ? null : i)}
            onChange={p => setPhase(i, p)}
            onRemove={() => removePhase(i)}
            canRemove={draft.phases.length > 1}
          />
        ))}
        <button
          onClick={addPhase}
          className="chip"
          style={{ alignSelf: 'flex-start', background: 'var(--accent-soft)', border: '1px solid var(--accent-line)', color: 'var(--accent-2)' }}
        >
          <Icon name="plus" size={13} /> Fase toevoegen
        </button>
      </div>

      {/* ── acties ── */}
      <div className="anim-up d3" style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 4 }}>
        <button
          onClick={save}
          disabled={saving}
          className="btn btn-block btn-lg"
          style={{
            background: 'var(--gold)', color: '#1A0C04',
            textTransform: 'uppercase', letterSpacing: '0.14em', fontSize: 12, fontWeight: 800,
            opacity: saving ? 0.7 : 1,
          }}
        >
          {saving ? 'Opslaan…' : 'Configuratie opslaan'}
        </button>
        <button
          onClick={resetDefaults}
          className="chip"
          style={{ alignSelf: 'center', background: 'transparent', color: 'var(--text-3)' }}
        >
          Herstel standaardprotocol
        </button>
      </div>
    </div>
  )
}
