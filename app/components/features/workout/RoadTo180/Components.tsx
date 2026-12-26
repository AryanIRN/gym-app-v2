'use client'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'
import { fmtRest, useRest } from '@/app/components/features/workout/RestTimer'
import { extendRest, stopRest } from '@/lib/restTimer'
import { canTick, currentRow, num, sanitizeDecimal, showDecimal, toggleDone, type EditableSet } from '@/lib/setRows'
import type { RoadStep, Signal } from '@/lib/warRoom'

/* ============================================================
   ROAD TO 180 — War Room, restyled to TITAN v2
   Presentation only. All data/logic lives in ./index.tsx.
   ============================================================ */

/* ── header: back chip + war-room eyebrow + phase h1 ─────────────── */
export const TacticalHeader = ({
  name, dates, focus, daysLeft, isBoss, onBack, onConfig,
}: {
  name: string; dates: string; focus: string; daysLeft: number; isBoss: boolean; onBack: () => void; onConfig: () => void
}) => (
  <div className="anim-up" style={{ padding: '4px 4px 6px' }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <button
        className="chip"
        style={{ background: 'transparent', padding: '4px 4px 4px 0', color: 'var(--text-3)' }}
        onClick={onBack}
      >
        <Icon name="chevL" size={16} /> Profiel
      </button>
      <button className="icon-btn" style={{ width: 34, height: 34 }} onClick={onConfig} title="War Room instellen" aria-label="War Room instellen">
        <Icon name="settings" size={16} color="var(--text-3)" />
      </button>
    </div>

    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
      <Icon name="swords" size={22} color="var(--gold-text)" />
      <p className="eyebrow" style={{ color: 'var(--gold-text)', letterSpacing: '0.2em' }}>
        War room
      </p>
    </div>

    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 8 }}>
      <h1 className="h1 title-xl">{name}</h1>
      <div
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 7, flexShrink: 0,
          background: isBoss ? 'var(--gold-soft)' : 'var(--surface-2)',
          border: `1px solid ${isBoss ? 'var(--gold-line)' : 'var(--line)'}`,
          borderRadius: 999, padding: '7px 13px',
        }}
      >
        <Icon name="timer" size={14} color={isBoss ? 'var(--gold-text)' : 'var(--text-3)'} />
        <span className="num" style={{ fontSize: 14, color: isBoss ? 'var(--gold-text)' : 'var(--text-2)' }}>{daysLeft}</span>
        <span className="eyebrow" style={{ color: isBoss ? 'var(--gold-text)' : 'var(--text-3)' }}>dagen</span>
      </div>
    </div>
    <p className="sub" style={{ color: 'var(--text-3)', marginTop: 6 }}>{dates}</p>
    {focus && <p className="sub" style={{ color: 'var(--text-2)', marginTop: 10, lineHeight: 1.5 }}>{focus}</p>}
  </div>
)

/* ── hero: current output → goal, with gold progress ─────────────── */
export const ProgressCard = ({
  currentPR, goal, base, isBoss, isDeload,
}: {
  currentPR: number; goal: number; base: number; isBoss: boolean; isDeload: boolean
}) => {
  const span = goal - base || 1
  const percentage = Math.max(0, Math.min(100, Math.round(((currentPR - base) / span) * 100)))
  const barColor = isDeload ? 'var(--green)' : 'var(--gold)'

  return (
    <div className="card pr-card anim-up d1" style={{ overflow: 'hidden', textAlign: 'center', padding: '24px 20px' }}>
      <div
        style={{
          position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.4,
          background: 'radial-gradient(circle at 50% 0%, var(--gold-glow), transparent 65%)',
        }}
      />
      <div style={{ position: 'relative' }}>
        <Eyebrow icon="trophy" color="var(--gold-text)">Huidig record · doel {nl(goal)} kg</Eyebrow>

        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 10, margin: '14px 0 6px', whiteSpace: 'nowrap' }}>
          <h2 className="num gold" style={{ fontSize: 'clamp(56px, 19vw, 84px)', lineHeight: 0.85 }}>
            {nl(currentPR)}<span style={{ fontSize: 26 }}>kg</span>
          </h2>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <Icon name="arrowR" size={18} color="var(--text-3)" />
            <span className="num" style={{ fontSize: 26, color: isBoss ? 'var(--gold-text)' : 'var(--text-2)' }}>{nl(goal)}</span>
          </div>
        </div>

        <div className={`bar gold`} style={{ height: 9, marginTop: 14 }}>
          <i style={{ width: `${percentage}%`, background: barColor }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
          <span className="num sub" style={{ color: 'var(--text-3)' }}>Start {nl(base)} kg</span>
          <span className="num sub gold">{percentage}%</span>
        </div>
      </div>
    </div>
  )
}

/* ── "De klim" — phase ladder as gold/surface bars ───────────────── */
const BAR_MIN = 10
const BAR_MAX = 64

export const ClimbCard = ({
  ladder, goal,
}: {
  ladder: { label: string; weight: number; active: boolean }[]; goal: number
}) => {
  const weights = ladder.map(l => l.weight)
  const max = Math.max(goal, ...weights)
  const min = Math.min(...weights) - 10

  return (
    <div className="card anim-up d2">
      <Eyebrow icon="trendUp">De klim · top singles per fase</Eyebrow>
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 8, height: BAR_MAX + 44, marginTop: 16 }}>
        {ladder.map((l, i) => {
          const reached = l.weight >= goal
          return (
            <div key={i} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
              <span className="num" style={{ fontSize: 11, color: l.active ? 'var(--gold-text)' : 'var(--text-3)' }}>{nl(l.weight)}</span>
              <div
                style={{
                  width: '100%',
                  // vaste pixels: een %-hoogte werkt niet in een kolom zonder vaste hoogte
                  height: Math.round(BAR_MIN + Math.max(0, (l.weight - min) / Math.max(1, max - min)) * (BAR_MAX - BAR_MIN)),
                  borderRadius: 5,
                  background: reached ? 'var(--gold)' : l.active ? 'var(--gold-soft)' : 'var(--surface-3)',
                  border: l.active && !reached ? '1px solid var(--gold-line)' : 'none',
                  boxShadow: reached ? '0 0 12px var(--gold-glow)' : 'none',
                  transition: 'all .4s var(--ease)',
                }}
              />
              <span className="eyebrow" style={{ fontSize: 9, color: l.active ? 'var(--text-2)' : 'var(--text-3)' }}>{l.label}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Zelfde woorden als de intensiteit elders in de app. */
const SIGNALS: { id: Signal; label: string; icon: string }[] = [
  { id: 'easy', label: 'Makkelijk', icon: 'check' },
  { id: 'solid', label: 'Goed', icon: 'zap' },
  { id: 'fail', label: 'Tot falen', icon: 'flame' },
  { id: 'failed', label: 'Mislukt', icon: 'x' },
]

/** Eén set: wat gepland is staat in grijs, afvinken neemt het over. */
function PlanRow({ set, index, active, onChange, onTick }: {
  set: EditableSet; index: number; active: boolean
  onChange: (s: EditableSet) => void; onTick: () => void
}) {
  const edit = (patch: Partial<EditableSet>) => {
    const next = { ...set, ...patch }
    onChange(next.done && num(next.reps) <= 0 ? { ...next, done: false, before: undefined } : next)
  }
  return (
    <div className={`set-row${set.done ? ' done' : ''}${active ? ' active' : ''}`}>
      <span className="set-tag" style={{ cursor: 'default', flexShrink: 0 }}>{index + 1}</span>
      <div className="field">
        <input
          type="text" inputMode="decimal" autoComplete="off" className="set-input" aria-label={`Gewicht set ${index + 1}`}
          placeholder={set.ghost?.gewicht ? showDecimal(set.ghost.gewicht) : '0'} value={showDecimal(set.gewicht)}
          onFocus={e => e.target.select()} onChange={e => edit({ gewicht: sanitizeDecimal(e.target.value) })}
        />
        <span className="field-label">KG</span>
      </div>
      <div className="field">
        <input
          type="text" inputMode="numeric" autoComplete="off" className="set-input" aria-label={`Reps set ${index + 1}`}
          placeholder={set.ghost?.reps ? String(set.ghost.reps) : '0'} value={showDecimal(set.reps)}
          onFocus={e => e.target.select()} onChange={e => edit({ reps: sanitizeDecimal(e.target.value).slice(0, 5) })}
        />
        <span className="field-label">REPS</span>
      </div>
      <button
        type="button" className="set-check" aria-pressed={!!set.done} disabled={!canTick(set)} onClick={onTick}
        aria-label={set.done ? `Afvinken ongedaan maken, set ${index + 1}` : `Afvinken, set ${index + 1}`}
      >
        <Icon name="check" size={20} stroke={2.8} />
      </button>
    </div>
  )
}

/** "3 sets · 100 kg × 8, 8, 6" of "147,5 kg × 1": wat je echt deed. */
export function doneLabel(rows: EditableSet[]): string {
  const f = rows.filter(r => r.done || num(r.reps) > 0)
  if (!f.length) return ''
  const w = (r: EditableSet) => (r.gewicht === '' ? r.ghost?.gewicht ?? 0 : num(r.gewicht))
  const r = (x: EditableSet) => (x.reps === '' ? x.ghost?.reps ?? 0 : num(x.reps))
  const same = f.every(x => w(x) === w(f[0]))
  if (same) return `${w(f[0]) > 0 ? `${nl(w(f[0]))} kg × ` : ''}${f.map(r).join(', ')}${w(f[0]) > 0 ? '' : ' reps'}`
  return `${f.map(x => `${nl(w(x))}×${r(x)}`).join(', ')} kg`
}

/* ── one step: a slim row, or the open card you are working on ───── */
export const StepCard = ({
  index, isActive, isDone, step, isBoss, rows, adjusting, onAdjust, onRows, onTicked,
  signal, onSignal, onOpen, onComplete, isPR, onIsPRChange,
}: {
  index: number; isActive: boolean; isDone: boolean; step: RoadStep; isBoss: boolean
  rows: EditableSet[]; adjusting: boolean; onAdjust: () => void
  onRows: (rows: EditableSet[]) => void; onTicked: (rows: EditableSet[]) => void
  signal: Signal | undefined; onSignal: (s: Signal | undefined) => void
  onOpen: () => void; onComplete: () => void
  isPR: boolean; onIsPRChange: (val: boolean) => void
}) => {
  const gold = isPR || isBoss
  const isWarmup = step.type === 'warmup'
  const icon = isWarmup ? 'flame' : step.type === 'acc' ? 'dumbbell' : isPR ? 'trophy' : 'zap'
  const did = doneLabel(rows)

  if (!isActive) {
    return (
      <button type="button" className={`card tap road-step${isDone ? ' done' : ''}`} onClick={onOpen} aria-label={`Open stap ${index + 1}: ${step.title}`}>
        <span className="road-dot">
          {isDone ? <Icon name="check" size={15} stroke={3} /> : <Icon name={icon} size={15} />}
        </span>
        <span className="row-main">
          <span className="row-title" style={{ display: 'block', fontSize: 14.5 }}>{step.title}</span>
          <span className="row-meta road-meta">{isDone ? did || 'Gedaan' : did ? `Bezig · ${did}` : [step.type === 'acc' && 'Extra', step.work, step.type === 'main' && step.badge].filter(Boolean).join(' · ')}</span>
        </span>
        <Icon name="chevD" size={16} color="var(--text-3)" />
      </button>
    )
  }

  const multi = rows.length > 1
  const showRows = rows.length > 0 && (multi || adjusting)
  const cur = currentRow(rows)
  const noWeight = step.type === 'acc' && rows.some(r => !num(r.gewicht) && !r.ghost?.gewicht)
  const headline = !multi && rows.length && did ? did : step.work

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}
      className={`card ${isPR ? 'pr-card' : ''}`}
      style={{ borderColor: gold ? 'var(--gold-line)' : 'var(--accent-line)', boxShadow: 'var(--shadow-pop)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <Icon name={icon} size={15} color={isWarmup || gold ? 'var(--gold-text)' : 'var(--accent-text)'} />
        <h2 className="eyebrow" style={{ color: 'var(--text)' }}>{step.title}{isPR ? ' · PR' : ''}</h2>
        {step.badge && <span className="road-badge">{step.badge}</span>}
      </div>
      <p className={`num ${isPR ? 'gold' : ''}`} style={{ fontSize: headline.length > 16 ? 22 : 32, lineHeight: 1.1, overflowWrap: 'anywhere' }}>{headline}</p>
      {step.desc && <p className="sub" style={{ color: 'var(--text-2)', marginTop: 8 }}>{step.desc}</p>}

      {step.warning && (
        <p className="road-warn"><Icon name="zap" size={14} color="var(--red)" /> {step.warning}</p>
      )}

      {showRows && (
        <div className="stack" style={{ '--stack': '12px', marginTop: 18 } as React.CSSProperties}>
          {rows.map((r, i) => (
            <PlanRow
              key={r.id} set={r} index={i} active={i === cur}
              onChange={u => onRows(rows.map(x => (x.id === r.id ? u : x)))}
              onTick={() => {
                const next = toggleDone(r)
                if (next === r) return
                const all = rows.map(x => (x.id === r.id ? next : x))
                onRows(all)
                if (next.done) onTicked(all)
              }}
            />
          ))}
        </div>
      )}
      {noWeight && <p className="gs-hint">Vul je gewicht in. Doe je dat niet, dan tellen alleen je reps.</p>}
      {rows.length === 1 && !adjusting && (
        <button type="button" className="chip" style={{ marginTop: 14 }} onClick={onAdjust}>
          <Icon name="pen" size={13} /> Iets anders gedaan
        </button>
      )}

      {step.type === 'main' && (
        <button type="button" onClick={() => onIsPRChange(!isPR)} className="road-toggle" data-on={isPR || undefined} role="switch" aria-checked={isPR}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon name="trophy" size={16} color={isPR ? 'var(--gold-text)' : 'var(--text-3)'} /> Officiële PR-poging
          </span>
          <span className="road-switch"><i /></span>
        </button>
      )}

      {!isWarmup && rows.length > 0 && (
        <div style={{ marginTop: 18 }}>
          <p className="stat-label" style={{ marginBottom: 9 }}>Hoe ging het?</p>
          <div className="road-signals">
            {SIGNALS.map(s => (
              <button key={s.id} type="button" data-kind={s.id} aria-pressed={signal === s.id} onClick={() => onSignal(signal === s.id ? undefined : s.id)}>
                <Icon name={s.icon} size={14} /> {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <button type="button" onClick={onComplete} className="btn btn-block btn-lg" style={{
        marginTop: 18, background: gold ? 'var(--gold)' : 'var(--accent-fill)', color: gold ? 'var(--on-gold)' : 'var(--on-accent)',
      }}>
        {isDone ? 'Klaar' : 'Stap voltooid'}
      </button>
    </motion.div>
  )
}

/* ── floating rest timer: dezelfde rusttimer als de rest van de app ── */
export const RestPill = () => {
  const rest = useRest()
  if (!rest.active) return null
  // naar <body>: binnen het geanimeerde scherm zou hij meescrollen
  return createPortal(
    <div className="road-rest anim-up" role="timer">
      <Icon name="timer" size={16} color="var(--accent-text)" />
      <span className="num" style={{ fontSize: 22, minWidth: 54 }}>{fmtRest(rest.seconds)}</span>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => extendRest(15)} aria-label="15 seconden erbij">+<span className="num">15</span>s</button>
      <button type="button" className="icon-btn" style={{ width: 36, height: 36 }} onClick={stopRest} aria-label="Rusttimer stoppen"><Icon name="x" size={15} /></button>
    </div>,
    document.body,
  )
}
