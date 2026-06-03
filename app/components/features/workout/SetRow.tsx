'use client'
import { useState, useRef, useEffect } from 'react'
import { useDragControls, Reorder } from 'framer-motion'
import { estimate1RM } from '@/lib/stats'
import { Icon } from '@/app/components/ui/titan'

export interface EditableSet {
  id: string
  gewicht: number | string
  reps: number | string
  type?: string
  status?: string
}

interface SetRowProps {
  index: number
  set: EditableSet
  ghost: { gewicht: number; reps: number } | null
  onChange: (updatedSet: EditableSet) => void
  onRemove: () => void
  showRemove: boolean
}

interface TypeConfig {
  label: string | number
  icon: string | null
  /** accent colour for the tag text/icon + popover tile */
  color: string
  /** soft background for the tag + popover tile */
  bg: string
  /** border for the tag */
  border: string
  /** when true the tag uses the gold `.warm` variant */
  warm: boolean
}

export function SetRow({ index, set, ghost, onChange, onRemove, showRemove }: SetRowProps) {
  const controls = useDragControls()
  const [showTypeMenu, setShowTypeMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowTypeMenu(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleWeightChange = (val: string) => {
    if (val === '') onChange({ ...set, gewicht: '' })
    else { const parsed = parseFloat(val); onChange({ ...set, gewicht: isNaN(parsed) ? '' : parsed }) }
  }

  const handleRepsChange = (val: string) => {
    if (val === '') onChange({ ...set, reps: '' })
    else { const parsed = parseFloat(val); onChange({ ...set, reps: isNaN(parsed) ? '' : parsed }) }
  }

  const setType = (t: string | undefined) => {
    if (t === 'pr') {
      // A PR attempt is a single max try — force 1 rep + "gelukt", toggled below.
      onChange({ ...set, type: t, reps: 1, status: set.status || 'success' })
    } else {
      // status only applies to PR attempts — drop it when leaving that type.
      const { id, gewicht, reps } = set
      onChange({ id, gewicht, reps, type: t })
    }
    setShowTypeMenu(false)
  }

  const isPr = set.type === 'pr'

  const weight = parseFloat(set.gewicht as string)
  const reps = parseFloat(set.reps as string)
  const isWarmup = set.type === 'warmup' || set.type === 'opwarmset'
  const oneRm = isWarmup ? 0 : estimate1RM(weight, reps)
  const estimated1RM = oneRm > 0 ? Math.round(oneRm) : null

  // --- STYLING & ICON LOGICA (v2 tokens) ---
  const getTypeConfig = (): TypeConfig => {
    switch (set.type) {
      case 'warmup':
      case 'opwarmset':
        return { label: 'W', icon: 'flame', color: 'var(--gold)', bg: 'var(--gold-soft)', border: 'rgba(245,180,60,0.25)', warm: true }
      case 'backoff':
        return { label: 'B', icon: 'trendDown', color: 'var(--accent-2)', bg: 'var(--accent-soft)', border: 'var(--accent-line)', warm: false }
      case 'dropset':
        return { label: 'D', icon: 'zap', color: 'var(--accent-2)', bg: 'var(--accent-soft)', border: 'var(--accent-line)', warm: false }
      case 'pr':
        return { label: '★', icon: 'trophy', color: 'var(--gold)', bg: 'var(--gold-soft)', border: 'rgba(245,180,60,0.4)', warm: true }
      default:
        return { label: index + 1, icon: 'dumbbell', color: 'var(--accent-2)', bg: 'var(--accent-soft)', border: 'var(--accent-line)', warm: false }
    }
  }

  const config = getTypeConfig()
  const showTagIcon = config.icon && set.type !== undefined && set.type !== 'work' && set.type !== 'werkset'

  return (
    <Reorder.Item value={set} id={set.id} dragListener={false} dragControls={controls} className="relative z-0">
      <div className={`w-full flex gap-1.5 items-center animate-in slide-in-from-left-2 duration-300 ${showTypeMenu ? 'z-50' : 'z-0'}`}>

        {/* Drag Handle */}
        <div
          className="cursor-grab active:cursor-grabbing p-1.5 touch-none"
          style={{ color: 'var(--text-4)' }}
          onPointerDown={(e) => controls.start(e)}
        >
          <Icon name="more" size={14} stroke={1.8} />
        </div>

        {/* Type Selector Button (.set-tag) */}
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setShowTypeMenu(!showTypeMenu)}
            className={`set-tag${config.warm ? ' warm' : ''}`}
            style={
              config.warm
                ? undefined
                : { background: config.bg, color: config.color, borderColor: config.border }
            }
          >
            <span style={{ fontSize: 15, lineHeight: 1 }}>{config.label}</span>
            {showTagIcon && <Icon name={config.icon!} size={11} stroke={2} />}
          </button>

          {showTypeMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowTypeMenu(false)} />
              <div
                className="absolute left-0 top-12 z-50 flex flex-col gap-1 p-1.5 min-w-[160px] animate-in zoom-in-95 duration-100"
                style={{
                  background: 'var(--bg-2)',
                  border: '1px solid var(--line-strong)',
                  borderRadius: 14,
                  boxShadow: '0 16px 44px rgba(0,0,0,0.55)',
                }}
              >
                {/* 1. WARMUP */}
                <button
                  type="button"
                  onClick={() => setType('warmup')}
                  className="flex items-center gap-3 px-3 py-2 rounded-[10px] text-left transition-colors hover:bg-white/5"
                >
                  <span
                    className="w-6 h-6 flex items-center justify-center rounded-[7px]"
                    style={{ background: 'var(--gold-soft)', color: 'var(--gold)' }}
                  >
                    <Icon name="flame" size={12} stroke={2} />
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-tight" style={{ color: 'var(--gold)' }}>Opwarmset</span>
                </button>

                {/* 2. WORKING SET */}
                <button
                  type="button"
                  onClick={() => setType('work')}
                  className="flex items-center gap-3 px-3 py-2 rounded-[10px] text-left transition-colors hover:bg-white/5"
                >
                  <span
                    className="w-6 h-6 flex items-center justify-center rounded-[7px] num text-[11px]"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-2)' }}
                  >
                    {index + 1}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-tight" style={{ color: 'var(--accent-2)' }}>Werkset</span>
                </button>

                {/* 3. BACK-OFF */}
                <button
                  type="button"
                  onClick={() => setType('backoff')}
                  className="flex items-center gap-3 px-3 py-2 rounded-[10px] text-left transition-colors hover:bg-white/5"
                >
                  <span
                    className="w-6 h-6 flex items-center justify-center rounded-[7px]"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-2)' }}
                  >
                    <Icon name="trendDown" size={12} stroke={2} />
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-tight" style={{ color: 'var(--accent-2)' }}>Back-off</span>
                </button>

                {/* 4. DROP SET */}
                <button
                  type="button"
                  onClick={() => setType('dropset')}
                  className="flex items-center gap-3 px-3 py-2 rounded-[10px] text-left transition-colors hover:bg-white/5"
                >
                  <span
                    className="w-6 h-6 flex items-center justify-center rounded-[7px]"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-2)' }}
                  >
                    <Icon name="zap" size={12} stroke={2} />
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-tight" style={{ color: 'var(--accent-2)' }}>Drop Set</span>
                </button>

                <div className="h-px my-1" style={{ background: 'var(--line)' }} />

                {/* 5. PR ATTEMPT */}
                <button
                  type="button"
                  onClick={() => setType('pr')}
                  className="flex items-center gap-3 px-3 py-2 rounded-[10px] text-left transition-colors group hover:bg-white/5"
                >
                  <span
                    className="w-6 h-6 flex items-center justify-center rounded-[7px] group-hover:scale-110 transition-transform"
                    style={{ background: 'var(--gold-soft)', color: 'var(--gold)' }}
                  >
                    <Icon name="trophy" size={12} stroke={2} />
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--gold)' }}>PR Poging</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Weight Input (.set-input) */}
        <div className="relative flex-1 min-w-[70px]">
          <input
            type="number"
            inputMode="decimal"
            placeholder={ghost?.gewicht ? `${ghost.gewicht}` : "0"}
            value={set.gewicht}
            onChange={e => handleWeightChange(e.target.value)}
            className="set-input"
          />
          <span
            className="absolute left-2 bottom-1 pointer-events-none font-semibold tracking-wide"
            style={{ fontSize: '8.5px', color: 'var(--text-4)' }}
          >
            KG
          </span>
          {estimated1RM && !isPr && (
            <div
              className="absolute -top-2 right-1 num px-1.5 py-0.5 rounded-md animate-in fade-in zoom-in duration-300 pointer-events-none"
              style={{
                background: 'var(--accent)',
                color: 'var(--on-accent)',
                fontSize: '8px',
                lineHeight: 1.2,
                boxShadow: '0 0 12px var(--accent-glow)',
              }}
            >
              1RM: {estimated1RM}kg
            </div>
          )}
        </div>

        {/* Reps Input — or, for a PR attempt, a Gelukt / Niet toggle */}
        {isPr ? (
          <div className="flex-1 min-w-[70px] flex gap-1.5">
            {([
              { st: 'success', icon: 'check', color: 'var(--green)' },
              { st: 'failed', icon: 'x', color: 'var(--red)' },
            ] as const).map(opt => {
              const active = set.status === opt.st
              return (
                <button
                  key={opt.st}
                  type="button"
                  aria-label={opt.st === 'success' ? 'Gelukt' : 'Niet gelukt'}
                  onClick={() => onChange({ ...set, reps: 1, status: opt.st })}
                  className="flex-1 flex items-center justify-center rounded-[11px] border transition-all active:scale-95"
                  style={active
                    ? { height: 46, background: `color-mix(in oklab, ${opt.color} 16%, transparent)`, color: opt.color, borderColor: `color-mix(in oklab, ${opt.color} 40%, transparent)` }
                    : { height: 46, background: 'var(--surface-2)', color: 'var(--text-4)', borderColor: 'var(--line)' }}
                >
                  <Icon name={opt.icon} size={18} stroke={2.6} />
                </button>
              )
            })}
          </div>
        ) : (
          <div className="relative flex-1 min-w-[70px]">
            <input
              type="number"
              inputMode="numeric"
              placeholder={ghost?.reps ? `${ghost.reps}` : "0"}
              value={set.reps}
              onChange={e => handleRepsChange(e.target.value)}
              className="set-input"
            />
            <span
              className="absolute left-2 bottom-1 pointer-events-none font-semibold tracking-wide"
              style={{ fontSize: '8.5px', color: 'var(--text-4)' }}
            >
              REPS
            </span>
          </div>
        )}

        {/* Remove Button */}
        {showRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="h-11 w-8 flex items-center justify-center transition-colors hover:[color:var(--red)]"
            style={{ color: 'var(--text-4)' }}
          >
            <Icon name="x" size={16} stroke={2} />
          </button>
        )}
      </div>
    </Reorder.Item>
  )
}
