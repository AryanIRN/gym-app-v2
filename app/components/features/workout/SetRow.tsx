'use client'
import { useState, useRef, useEffect } from 'react'
import { useDragControls, Reorder } from 'framer-motion'
import { estimate1RM } from '@/lib/stats'
import { Icon } from '@/app/components/ui/titan'
import { canTick, isWarm, num, sanitizeDecimal, showDecimal, type EditableSet } from '@/lib/setRows'

export type { EditableSet } from '@/lib/setRows'

/** Sets met een eigen letter/teken (W, B, D, ★) tellen niet mee in de nummering. */
const LETTER_TYPES = new Set(['warmup', 'opwarmset', 'backoff', 'dropset', 'pr'])

/** Nummer van de werkset op plek i: W, 1, 2, 3 — niet W, 2, 3, 4. */
export function workSetNumber(sets: { type?: string }[], i: number): number {
  let n = 0
  for (let k = 0; k <= i && k < sets.length; k++) if (!LETTER_TYPES.has(sets[k].type ?? '')) n++
  return Math.max(1, n)
}

interface SetRowProps {
  index: number
  /** werkset-nummer; zonder deze prop valt het terug op index + 1 */
  number?: number
  set: EditableSet
  /** afvinken; zonder deze prop (log bewerken) staat er een verwijderknop */
  onToggle?: () => void
  /** deze set is nu aan de beurt */
  active?: boolean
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

export function SetRow({ index, number, set, onToggle, active, onChange, onRemove, showRemove }: SetRowProps) {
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

  const ghost = set.ghost
  // een afgevinkte set aanpassen mag; hij blijft afgevinkt zolang er iets staat
  const edit = (patch: Partial<EditableSet>) => {
    const next = { ...set, ...patch }
    onChange(next.done && num(next.reps) <= 0 ? { ...next, done: false, before: undefined } : next)
  }

  const setType = (t: string | undefined) => {
    if (t === 'pr') {
      // A PR attempt is a single max try — force 1 rep + "gelukt", toggled below.
      onChange({ ...set, type: t, reps: 1, status: set.status || 'success' })
    } else {
      // status only applies to PR attempts — drop it when leaving that type.
      const { status: _status, ...rest } = set
      void _status
      onChange({ ...rest, type: t })
    }
    setShowTypeMenu(false)
  }

  const isPr = set.type === 'pr'

  const weight = num(set.gewicht)
  const reps = num(set.reps)
  const isWarmup = isWarm(set.type)
  const setName = isWarmup ? 'opwarmset' : `set ${number ?? index + 1}`
  const oneRm = isWarmup ? 0 : estimate1RM(weight, reps)
  const estimated1RM = oneRm > 0 ? Math.round(oneRm) : null

  // --- STYLING & ICON LOGICA (v2 tokens) ---
  const getTypeConfig = (): TypeConfig => {
    switch (set.type) {
      case 'warmup':
      case 'opwarmset':
        return { label: 'W', icon: 'flame', color: 'var(--gold-text)', bg: 'var(--gold-soft)', border: 'rgba(245,180,60,0.25)', warm: true }
      case 'backoff':
        return { label: 'B', icon: 'trendDown', color: 'var(--accent-text)', bg: 'var(--accent-soft)', border: 'var(--accent-line)', warm: false }
      case 'dropset':
        return { label: 'D', icon: 'zap', color: 'var(--accent-text)', bg: 'var(--accent-soft)', border: 'var(--accent-line)', warm: false }
      case 'pr':
        return { label: '★', icon: 'trophy', color: 'var(--gold-text)', bg: 'var(--gold-soft)', border: 'rgba(245,180,60,0.4)', warm: true }
      default:
        return { label: number ?? index + 1, icon: 'dumbbell', color: 'var(--accent-text)', bg: 'var(--accent-soft)', border: 'var(--accent-line)', warm: false }
    }
  }

  const config = getTypeConfig()
  const showTagIcon = config.icon && set.type !== undefined && set.type !== 'work' && set.type !== 'werkset'

  return (
    <Reorder.Item value={set} id={set.id} dragListener={false} dragControls={controls} className="relative z-0">
      <div className={`set-row${set.done ? ' done' : ''}${active ? ' active' : ''}${showTypeMenu ? ' z-50' : ''}`}>

        {/* Drag Handle */}
        <div
          className="cursor-grab active:cursor-grabbing touch-none"
          style={{ color: 'var(--text-3)', padding: '6px 2px' }}
          onPointerDown={(e) => controls.start(e)}
          aria-label="Sleep om de volgorde te wijzigen"
          role="button"
        >
          <Icon name="grip" size={16} stroke={0} />
        </div>

        {/* Type Selector Button (.set-tag) */}
        <div className="relative shrink-0" ref={menuRef}>
          <button
            type="button"
            onClick={() => setShowTypeMenu(!showTypeMenu)}
            className={`set-tag${config.warm ? ' warm' : ''}`}
            aria-label={`Soort ${setName} wijzigen`}
            aria-expanded={showTypeMenu}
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
                  background: 'var(--surface)',
                  border: '1px solid var(--line-strong)',
                  borderRadius: 'var(--r-input)',
                  boxShadow: 'var(--shadow-pop)',
                }}
              >
                {/* 1. WARMUP */}
                <button
                  type="button"
                  onClick={() => setType('warmup')}
                  className="menu-item"
                >
                  <span
                    className="w-6 h-6 flex items-center justify-center rounded-[7px]"
                    style={{ background: 'var(--gold-soft)', color: 'var(--gold-text)' }}
                  >
                    <Icon name="flame" size={12} stroke={2} />
                  </span>
                  <span className="menu-item-label" style={{ color: 'var(--gold-text)' }}>Opwarmset</span>
                </button>

                {/* 2. WORKING SET */}
                <button
                  type="button"
                  onClick={() => setType('work')}
                  className="menu-item"
                >
                  <span
                    className="w-6 h-6 flex items-center justify-center rounded-[7px] num text-[11px]"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    {index + 1}
                  </span>
                  <span className="menu-item-label" style={{ color: 'var(--text)' }}>Werkset</span>
                </button>

                {/* 3. BACK-OFF */}
                <button
                  type="button"
                  onClick={() => setType('backoff')}
                  className="menu-item"
                >
                  <span
                    className="w-6 h-6 flex items-center justify-center rounded-[7px]"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    <Icon name="trendDown" size={12} stroke={2} />
                  </span>
                  <span className="menu-item-label" style={{ color: 'var(--text)' }}>Back-offset</span>
                </button>

                {/* 4. DROP SET */}
                <button
                  type="button"
                  onClick={() => setType('dropset')}
                  className="menu-item"
                >
                  <span
                    className="w-6 h-6 flex items-center justify-center rounded-[7px]"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                  >
                    <Icon name="zap" size={12} stroke={2} />
                  </span>
                  <span className="menu-item-label" style={{ color: 'var(--text)' }}>Dropset</span>
                </button>

                <div className="h-px my-1" style={{ background: 'var(--line)' }} />

                {/* 5. PR ATTEMPT */}
                <button
                  type="button"
                  onClick={() => setType('pr')}
                  className="menu-item group"
                >
                  <span
                    className="w-6 h-6 flex items-center justify-center rounded-[7px] group-hover:scale-110 transition-transform"
                    style={{ background: 'var(--gold-soft)', color: 'var(--gold-text)' }}
                  >
                    <Icon name="trophy" size={12} stroke={2} />
                  </span>
                  <span className="menu-item-label" style={{ color: 'var(--gold-text)' }}>PR-poging</span>
                </button>

                {onToggle && showRemove && (
                  <button type="button" onClick={() => { setShowTypeMenu(false); onRemove() }} className="menu-item">
                    <span className="w-6 h-6 flex items-center justify-center rounded-[7px]" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>
                      <Icon name="trash" size={12} stroke={2} />
                    </span>
                    <span className="menu-item-label" style={{ color: 'var(--red)' }}>Verwijderen</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Weight Input (.set-input) */}
        <div className="field">
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            aria-label={`Gewicht ${setName}`}
            placeholder={ghost ? showDecimal(ghost.gewicht) : '0'}
            value={showDecimal(set.gewicht)}
            onFocus={e => e.target.select()}
            onChange={e => edit({ gewicht: sanitizeDecimal(e.target.value) })}
            className="set-input"
          />
          <span className="field-label">KG</span>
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
          <div className="field">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              aria-label={`Reps ${setName}`}
              placeholder={ghost?.reps ? String(ghost.reps) : '0'}
              value={showDecimal(set.reps)}
              onFocus={e => e.target.select()}
              onChange={e => edit({ reps: sanitizeDecimal(e.target.value).slice(0, 5) })}
              className="set-input"
            />
            <span className="field-label">REPS</span>
            {/* geschatte 1RM: in het reps-veld, want daar is ruimte naast het getal */}
            {estimated1RM && !isPr && (
              <span className="field-hint" title="Geschatte 1RM">1RM {estimated1RM}</span>
            )}
        </div>
        )}

        {onToggle ? (
          <button
            type="button"
            className="set-check"
            aria-pressed={!!set.done}
            aria-label={set.done ? `Afvinken ongedaan maken, ${setName}` : `Afvinken, ${setName}`}
            disabled={!canTick(set)}
            onClick={onToggle}
          >
            <Icon name="check" size={20} stroke={2.8} />
          </button>
        ) : showRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Verwijder ${setName}`}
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
