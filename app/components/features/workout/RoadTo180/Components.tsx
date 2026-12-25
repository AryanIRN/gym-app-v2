'use client'
import { motion } from 'framer-motion'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'

/* ============================================================
   ROAD TO 180 — War Room, restyled to TITAN v2
   Presentation only. All data/logic lives in ./index.tsx.
   ============================================================ */

export interface RoadStep {
  type: 'warmup' | 'main' | 'acc'
  title: string
  work: string
  desc: string
  objective?: string
  warning?: string
  badge?: string
}

/* ── header: back chip + war-room eyebrow + phase h1 ─────────────── */
export const TacticalHeader = ({
  name, dates, daysLeft, isBoss, onBack, onConfig,
}: {
  name: string; dates: string; daysLeft: number; isBoss: boolean; onBack: () => void; onConfig: () => void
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
const SIGNAL_LABEL: Record<string, string> = { easy: 'Makkelijk', solid: 'Goed', fail: 'Tot falen', failed: 'Mislukt' }

/* ── one objective / step card ───────────────────────────────────── */
export const StepCard = ({
  isActive, isDone, step, isBoss, note, onNoteChange, onComplete, isPR, onIsPRChange,
}: {
  isActive: boolean; isDone: boolean; step: RoadStep; isBoss: boolean
  note: string | undefined; onNoteChange: (status: string) => void; onComplete: () => void
  isPR: boolean; onIsPRChange: (val: boolean) => void
}) => {
  const accent = isPR ? 'var(--gold)' : isBoss ? 'var(--gold)' : 'var(--accent)'
  const isWarmup = step.type === 'warmup'

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`card ${isPR ? 'pr-card' : ''}`}
      style={{
        opacity: isActive ? 1 : isDone ? 0.55 : 0.3,
        borderColor: isActive ? (isPR ? 'var(--gold-line)' : isBoss ? 'var(--gold-soft)' : 'var(--accent-line)') : 'var(--line)',
        boxShadow: isActive ? 'var(--shadow-pop)' : 'none',
        transition: 'opacity .4s var(--ease), border-color .3s, box-shadow .3s',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <Icon
              name={isWarmup ? 'flame' : isPR ? 'trophy' : 'zap'}
              size={14}
              color={isWarmup ? 'var(--gold-text)' : accent}
            />
            <span className="eyebrow" style={{ color: isActive ? 'var(--text)' : 'var(--text-3)' }}>
              {step.title}{isPR ? ' · PR' : ''}
            </span>
            {step.badge && (
              <span
                className="eyebrow"
                style={{ fontSize: 8, padding: '3px 8px', borderRadius: 999, background: 'var(--surface-2)', border: '1px solid var(--line)', color: 'var(--text-3)' }}
              >
                {step.badge}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <p className={`num ${isPR ? 'gold' : ''}`} style={{ fontSize: 30, color: isPR ? undefined : isActive ? 'var(--text)' : 'var(--text-3)' }}>{step.work}</p>
            {step.objective && (
              <span className="eyebrow" style={{ fontSize: 9, color: 'var(--text-3)' }}>{step.objective}</span>
            )}
          </div>
        </div>
        {isDone && (
          <div
            style={{
              width: 34, height: 34, borderRadius: 999, flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'var(--green-soft)', border: '1px solid var(--green-line)', color: 'var(--green)',
            }}
          >
            <Icon name="check" size={16} stroke={3} color="var(--green)" />
          </div>
        )}
      </div>

      {isActive && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} style={{ overflow: 'hidden', padding: '0 14px 14px', margin: '0 -14px -14px' }}>
          {/* overflow is nodig voor het uitklappen; de padding (met negatieve marge) geeft de knopschaduw ruimte */}
          <div style={{ marginTop: 18, display: 'flex', alignItems: 'flex-start', gap: 9 }}>
            <span style={{ width: 3, alignSelf: 'stretch', minHeight: 16, borderRadius: 99, background: accent, flexShrink: 0 }} />
            <p className="sub" style={{ color: 'var(--text-2)' }}>{step.desc}</p>
          </div>

          {/* PR attempt toggle (main steps only) */}
          {step.type !== 'warmup' && step.type !== 'acc' && (
            <button
              onClick={() => onIsPRChange(!isPR)}
              className="card tap"
              style={{
                width: '100%', marginTop: 16, padding: '13px 15px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: isPR ? 'var(--gold-soft)' : 'var(--surface-2)',
                borderColor: isPR ? 'var(--gold-line)' : 'var(--line)',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Icon name="trophy" size={16} color={isPR ? 'var(--gold-text)' : 'var(--text-3)'} />
                <span className="eyebrow" style={{ color: isPR ? 'var(--gold-text)' : 'var(--text-3)' }}>Officiële PR-poging</span>
              </span>
              <span style={{ width: 44, height: 26, borderRadius: 999, background: isPR ? 'var(--gold)' : 'var(--surface-3)', position: 'relative', transition: 'background .2s', flexShrink: 0 }}>
                <span style={{ position: 'absolute', top: 3, left: isPR ? 21 : 3, width: 20, height: 20, borderRadius: 999, background: '#fff', transition: 'left .2s var(--ease)' }} />
              </span>
            </button>
          )}

          {step.warning && (
            <div
              style={{
                marginTop: 14, padding: '12px 15px', borderRadius: 'var(--r-input)',
                display: 'flex', alignItems: 'center', gap: 10,
                background: 'var(--red-soft)', border: '1px solid var(--red-line)',
              }}
            >
              <Icon name="zap" size={14} color="var(--red)" />
              <span className="eyebrow" style={{ color: 'var(--red)' }}>{step.warning}</span>
            </div>
          )}

          {/* performance signal */}
          <div style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 9 }}>
              <span className="stat-label">Hoe ging het?</span>
              <span className="stat-label" style={{ color: 'var(--text-2)' }}>{note ? (SIGNAL_LABEL[note] ?? note) : 'Nog niet ingevuld'}</span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {([
                { id: 'easy', label: SIGNAL_LABEL.easy, icon: 'check' },
                { id: 'solid', label: SIGNAL_LABEL.solid, icon: 'zap' },
                { id: 'fail', label: SIGNAL_LABEL.fail, icon: 'flame' },
                { id: 'failed', label: SIGNAL_LABEL.failed, icon: 'x' },
              ] as const).map(s => {
                const on = note === s.id
                const danger = s.id === 'failed'
                return (
                  <button
                    key={s.id}
                    onClick={() => onNoteChange(s.id)}
                    style={{
                      flex: 1, borderRadius: 'var(--r-input)', padding: '13px 4px', cursor: 'pointer',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                      fontFamily: 'var(--font-ui)', fontWeight: 700, fontSize: 9, letterSpacing: '0.08em',
                      background: on ? (danger ? 'var(--red)' : 'var(--gold)') : 'var(--surface-2)',
                      color: on ? (danger ? '#fff' : 'var(--on-gold)') : 'var(--text-3)',
                      border: `1px solid ${on ? 'transparent' : 'var(--line)'}`,
                      transition: 'all .18s var(--ease)',
                    }}
                  >
                    <Icon name={s.icon} size={13} color={on ? (danger ? '#fff' : 'var(--on-gold)') : 'var(--text-3)'} />
                    {s.label}
                  </button>
                )
              })}
            </div>
          </div>

          <button
            onClick={onComplete}
            className="btn btn-block btn-lg"
            style={{
              marginTop: 18,
              background: isBoss || isPR ? 'var(--gold)' : 'var(--accent)',
              color: isBoss || isPR ? 'var(--on-gold)' : 'var(--on-accent)',
            }}
          >
            Stap voltooid
          </button>
        </motion.div>
      )}
    </motion.div>
  )
}

/* ── floating rest timer ─────────────────────────────────────────── */
export const TimerPill = ({
  timer, isBoss, formatTime, onCancel,
}: {
  timer: number; isBoss: boolean; formatTime: (s: number) => string; onCancel: () => void
}) => (
  <motion.div
    initial={{ y: -50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -50, opacity: 0 }}
    style={{ position: 'fixed', top: 24, left: '50%', transform: 'translateX(-50%)', zIndex: 100, width: 200 }}
  >
    <div
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '13px 18px', borderRadius: 18,
        background: 'var(--chrome)', backdropFilter: 'blur(20px) saturate(160%)',
        WebkitBackdropFilter: 'blur(20px) saturate(160%)',
        border: `1px solid ${isBoss ? 'var(--gold-line)' : 'var(--line-strong)'}`,
        boxShadow: 'var(--shadow-pop)',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Icon name="clock" size={16} color={isBoss ? 'var(--gold-text)' : 'var(--accent)'} />
        <span className="num" style={{ fontSize: 22, color: 'var(--text)' }}>{formatTime(timer)}</span>
      </span>
      <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={onCancel}>
        <Icon name="x" size={15} />
      </button>
    </div>
  </motion.div>
)
