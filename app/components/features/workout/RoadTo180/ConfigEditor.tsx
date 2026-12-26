'use client'
import { useState } from 'react'
import { authHeaders } from '@/lib/supabase'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { nl } from '@/lib/format'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { todayLocal } from '@/lib/date'
import ExercisePicker from '@/app/components/features/workout/ExercisePicker'
import { useBackHandler } from '@/app/hooks/useBackHandler'
import {
  WarRoomConfig, WarRoomPhase, PhaseKind,
  DEFAULT_WAR_ROOM_CONFIG, starterWarRoomConfig, saveWarRoomConfig, phaseLabel, fmtPhaseDates,
} from './config'

const inputStyle: React.CSSProperties = {
  width: '100%', background: 'var(--surface-2)', border: '1px solid var(--line)',
  borderRadius: 10, padding: '10px 12px', color: 'var(--text)', fontSize: 14,
  fontFamily: 'var(--font-ui)', outline: 'none',
}

function Field({ label, group, children }: { label: string; group?: boolean; children: React.ReactNode }) {
  // één invoerveld hoort bij zijn label; meerdere knoppen vormen een groep
  const Tag = group ? 'div' : 'label'
  return (
    <Tag {...(group ? { role: 'group', 'aria-label': label } : {})} style={{ display: 'block', flex: 1, minWidth: 0 }}>
      <span className="stat-label" style={{ display: 'block', marginBottom: 5 }}>{label}</span>
      {children}
    </Tag>
  )
}

/** Veld dat de oefeningenlijst opent: zo klopt de naam altijd met je logs. */
function PickField({ value, placeholder, onClick, onClear }: { value: string; placeholder: string; onClick: () => void; onClear?: () => void }) {
  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <button type="button" onClick={onClick} style={{ ...inputStyle, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, textAlign: 'left', cursor: 'pointer', color: value ? 'var(--text)' : 'var(--text-3)' }}>
        <span style={{ overflowWrap: 'anywhere' }}>{value || placeholder}</span>
        <Icon name="chevD" size={15} color="var(--text-3)" style={{ flexShrink: 0 }} />
      </button>
      {onClear && value && <button type="button" className="icon-btn" style={{ flexShrink: 0 }} onClick={onClear} aria-label="Leegmaken"><Icon name="x" size={15} /></button>}
    </div>
  )
}

const KINDS: [PhaseKind, string][] = [['normal', 'Normaal'], ['deload', 'Deload'], ['boss', 'Boss']]

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Coerce een door de AI gegenereerde fase naar een geldige WarRoomPhase. */
function sanitizePhase(raw: unknown, index: number): WarRoomPhase | null {
  if (!raw || typeof raw !== 'object') return null
  const p = raw as Record<string, unknown>
  const kind: PhaseKind = p.kind === 'boss' ? 'boss' : p.kind === 'deload' ? 'deload' : 'normal'
  const startDate = String(p.startDate ?? '')
  const endDate = String(p.endDate ?? '')
  if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate)) return null
  return {
    name: String(p.name || `Fase ${index + 1}`),
    kind,
    startDate,
    endDate,
    topSingle: Number(p.topSingle) || 0,
    workWeight: Number(p.workWeight) || 0,
    workSets: Number(p.workSets) || 0,
    workReps: String(p.workReps ?? '5'),
    focus: String(p.focus ?? ''),
    accessory: String(p.accessory ?? ''),
    accSets: String(p.accSets ?? ''),
    accDesc: String(p.accDesc ?? ''),
  }
}

interface PlanLog {
  oefening_naam: string
  datum: string
  sets_data: { gewicht?: number | string; reps?: number | string; type?: string; status?: string }[] | null
}

function PhaseEditor({
  phase, index, open, onToggle, onChange, onRemove, canRemove, onPickAccessory,
}: {
  phase: WarRoomPhase; index: number; open: boolean; onToggle: () => void
  onChange: (p: WarRoomPhase) => void; onRemove: () => void; canRemove: boolean; onPickAccessory: () => void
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
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>{fmtPhaseDates(phase)} · top {nl(phase.topSingle)} kg</p>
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

            <Field label="Type fase" group>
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

            <Field label="Extra oefening" group>
              <PickField value={phase.accessory} placeholder="Geen, tik om te kiezen" onClick={onPickAccessory} onClear={() => set('accessory', '')} />
            </Field>
            <Field label="Sets van de extra oefening">
              <input style={inputStyle} value={phase.accSets} onChange={e => set('accSets', e.target.value)} placeholder="Bijv. 3 sets x 8 reps" />
            </Field>

            <Field label="Uitleg bij de extra oefening">
              <textarea style={{ ...inputStyle, resize: 'vertical', minHeight: 44 }} value={phase.accDesc} onChange={e => set('accDesc', e.target.value)} />
            </Field>

            {canRemove && (
              <button
                onClick={onRemove}
                className="chip"
                style={{ alignSelf: 'flex-start', background: 'var(--red-soft)', border: '1px solid var(--red-line)', color: 'var(--red)' }}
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
  useBackHandler(true, onClose)
  const [draft, setDraft] = useState<WarRoomConfig>(() => JSON.parse(JSON.stringify(config)))
  const [openPhase, setOpenPhase] = useState<number | null>(null)
  const [picking, setPicking] = useState<'main' | number | null>(null)
  const [saving, setSaving] = useState(false)
  const [generating, setGenerating] = useState(false)
  const toast = useToast()
  const confirm = useConfirm()

  // AI-programma: stuur de volledige progressie van de gekozen oefening mee
  // zodat het model de echte groeisnelheid (kg/week) kan aflezen.
  // tier 'paid' is owner-only; de server checkt dat ook.
  const generatePlan = async (tier: 'free' | 'paid') => {
    if (generating) return
    if (!draft.exercise.trim() || draft.goal <= 0 || !DATE_RE.test(draft.targetDate)) {
      toast({ message: 'Vul eerst oefening, doelgewicht en doeldatum in' })
      return
    }
    setGenerating(true)
    try {
      const logs = await fetchAllLogs<PlanLog>(currentUser, 'oefening_naam, datum, sets_data')
      const key = nameKey(draft.exercise)
      const isWarm = (t?: string) => t === 'warmup' || t === 'opwarmset'

      // zwaarste geslaagde set per dag voor deze oefening
      const days = new Map<string, { w: number; r: number }>()
      logs.forEach(log => {
        if (nameKey(log.oefening_naam) !== key) return
        ;(log.sets_data || []).forEach(s => {
          if (isWarm(s.type) || s.status === 'failed') return
          const w = Number(s.gewicht) || 0
          if (w <= 0) return
          const cur = days.get(log.datum)
          if (!cur || w > cur.w) days.set(log.datum, { w, r: Number(s.reps) || 0 })
        })
      })
      const history = [...days.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([datum, t]) => `${datum}: ${t.w}kg x${t.r}`)
      const currentPR = [...days.values()].reduce((m, t) => Math.max(m, t.w), 0)

      const res = await fetch('/api/war-room-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({
          exercise: draft.exercise,
          goal: draft.goal,
          targetDate: draft.targetDate,
          currentPR,
          today: todayLocal(),
          history,
          tier,
        }),
      })
      if (!res.ok) throw new Error(await res.text())

      const plan = await res.json() as {
        baseWeight?: unknown
        phases?: unknown[]
        meta?: { tier?: string; model?: string; key?: string }
      }
      const phases = (plan.phases || [])
        .map((p, i) => sanitizePhase(p, i))
        .filter((p): p is WarRoomPhase => p !== null)
      if (phases.length === 0) throw new Error('AI-plan bevat geen bruikbare fases')

      const baseWeight = Number(plan.baseWeight)
      setDraft(d => ({
        ...d,
        baseWeight: baseWeight > 0 ? baseWeight : d.baseWeight,
        phases,
      }))
      setOpenPhase(null)
      // eigenaar ziet via welk spoor/key het plan gemaakt is (debug)
      const debug = currentUser === 'Aryan' && plan.meta
        ? ` (${plan.meta.tier === 'paid' ? 'Pro' : 'Gratis'} · ${plan.meta.model})`
        : ''
      toast({ message: `AI-programma klaar${debug} — check de fases en sla op` })
    } catch (err) {
      console.error('AI-programma genereren mislukt:', err)
      toast({ message: 'AI-programma genereren mislukt' })
    } finally {
      setGenerating(false)
    }
  }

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

  // Eigenaar reset naar het originele Road to 180-protocol; iedereen anders
  // naar een lege start (geen andermans schema).
  const isOwner = currentUser === 'Aryan'
  const resetDefaults = async () => {
    const ok = await confirm({
      title: isOwner ? 'Standaard herstellen?' : 'Opnieuw beginnen?',
      message: isOwner
        ? 'Alle velden gaan terug naar het originele Road to 180-protocol. Pas definitief na opslaan.'
        : 'Alle velden worden leeggemaakt. Pas definitief na opslaan.',
      confirmLabel: isOwner ? 'Herstel' : 'Maak leeg',
    })
    if (!ok) return
    setDraft(JSON.parse(JSON.stringify(
      isOwner ? DEFAULT_WAR_ROOM_CONFIG : starterWarRoomConfig(todayLocal())
    )))
    setOpenPhase(null)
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
          <Icon name="settings" size={20} color="var(--gold-text)" />
          <p className="eyebrow" style={{ color: 'var(--gold-text)', letterSpacing: '0.2em' }}>Configuratie</p>
        </div>
        <h1 className="h1" style={{ marginTop: 8 }}>Stel je protocol in</h1>
      </div>

      {/* ── doel ── */}
      <div className="card anim-up d1" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Eyebrow icon="target" color="var(--gold-text)">Doel</Eyebrow>
        <Field label="Oefening" group>
          <PickField value={draft.exercise} placeholder="Kies je oefening" onClick={() => setPicking('main')} />
        </Field>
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

      {/* ── AI-programma (iedereen op gratis; eigenaar kiest gratis of paid) ── */}
      <div
        className="card anim-up d1"
        style={{
          display: 'flex', flexDirection: 'column', gap: 12,
          background: 'linear-gradient(135deg, var(--gold-soft), rgba(245,180,60,0.03) 55%), var(--bg-2)',
          borderColor: 'var(--gold-line)',
        }}
      >
        <Eyebrow icon="sparkles" color="var(--gold-text)">Coach</Eyebrow>
        <p className="sub" style={{ color: 'var(--text-2)' }}>
          Laat Titan een realistisch fase-programma bouwen richting je doel hierboven. Hij analyseert
          je volledige progressie op <strong style={{ color: 'var(--text)' }}>{draft.exercise.trim() || 'je oefening'}</strong> om
          te zien hoe snel jij echt groeit in kg. Het resultaat vult de fases hieronder — checken en opslaan doe je zelf.
        </p>
        {currentUser === 'Aryan' ? (
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => generatePlan('free')}
              disabled={generating}
              className="btn"
              style={{
                flex: 1, background: 'var(--surface-2)', border: '1px solid var(--line-strong)', color: 'var(--text)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                opacity: generating ? 0.7 : 1,
              }}
            >
              <Icon name="sparkles" size={13} /> Maak met gratis
            </button>
            <button
              onClick={() => generatePlan('paid')}
              disabled={generating}
              className="btn"
              style={{
                flex: 1, background: 'var(--gold)', color: 'var(--on-gold)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                opacity: generating ? 0.7 : 1,
              }}
            >
              <Icon name="zap" size={13} color="var(--on-gold)" /> Maak met Pro
            </button>
          </div>
        ) : (
          <button
            onClick={() => generatePlan('free')}
            disabled={generating}
            className="btn btn-block"
            style={{
              background: 'var(--gold)', color: 'var(--on-gold)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              opacity: generating ? 0.7 : 1,
            }}
          >
            <Icon name="sparkles" size={14} color="var(--on-gold)" /> Genereer programma met AI
          </button>
        )}
        {generating && (
          <p className="sub" style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gold-text)' }}>
            <span style={{
              width: 14, height: 14, borderRadius: 999, flexShrink: 0,
              border: '2.5px solid var(--gold-line)', borderTopColor: 'var(--gold)',
              animation: 'spin 0.7s linear infinite',
            }} />
            Progressie analyseren en programma bouwen…
          </p>
        )}
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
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
            onPickAccessory={() => setPicking(i)}
          />
        ))}
        <button
          onClick={addPhase}
          className="chip"
          style={{ alignSelf: 'flex-start', background: 'var(--accent-soft)', border: '1px solid var(--accent-line)', color: 'var(--accent-text)' }}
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
            background: 'var(--gold)', color: 'var(--on-gold)',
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
          {isOwner ? 'Herstel standaardprotocol' : 'Begin opnieuw (leeg)'}
        </button>
      </div>
      {picking !== null && (
        <ExercisePicker
          title={picking === 'main' ? 'Kies je oefening' : 'Extra oefening'}
          sub={picking === 'main' ? 'Voor je War Room-doel.' : `Voor ${draft.phases[picking]?.name}.`}
          like={picking === 'main' ? undefined : { naam: draft.exercise, categorie: draft.category }}
          exclude={picking === 'main' ? [] : [draft.exercise]}
          currentUser={currentUser}
          onClose={() => setPicking(null)}
          onPick={o => {
            if (picking === 'main') setDraft(d => ({ ...d, exercise: o.naam, category: o.categorie || 'Overig' }))
            else setPhase(picking, { ...draft.phases[picking], accessory: o.naam })
            setPicking(null)
          }}
        />
      )}
    </div>
  )
}
