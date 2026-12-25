'use client'
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'
import { useBackHandler } from '@/app/hooks/useBackHandler'

interface Props {
  targetWeight: number
}

const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
const DEFAULT_BAR = 20
const STORAGE_BAR = 'titan_bar_weight'
const STORAGE_PLATES = 'titan_plates'
const STORAGE_OPEN = 'titan_plates_open'

function loadConfig(): { bar: number; plates: number[] } {
  if (typeof window === 'undefined') return { bar: DEFAULT_BAR, plates: DEFAULT_PLATES }
  const bar = parseFloat(localStorage.getItem(STORAGE_BAR) || String(DEFAULT_BAR)) || DEFAULT_BAR
  let plates = DEFAULT_PLATES
  try {
    const raw = localStorage.getItem(STORAGE_PLATES)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.every(n => typeof n === 'number')) plates = parsed
    }
  } catch {}
  return { bar, plates }
}

/** Returns plates per side, ordered heaviest → lightest (load-order). */
function calcPlatesPerSide(target: number, bar: number, available: number[]): number[] {
  if (target <= bar) return []
  let perSide = (target - bar) / 2
  const sorted = [...available].sort((a, b) => b - a)
  const flat: number[] = []
  for (const p of sorted) {
    while (perSide >= p - 0.0001) {
      perSide -= p
      flat.push(p)
    }
  }
  return flat
}

/** IPF-ish accent color per plate weight — used as accents inside v2 chips/tiles. */
function plateColor(p: number): string {
  if (p >= 25) return '#FB5E5E'  // red
  if (p >= 20) return '#4F7CFF'  // blue
  if (p >= 15) return '#F5B43C'  // yellow
  if (p >= 10) return '#51E08B'  // green
  if (p >= 5)  return '#E6E6E8'  // white-ish
  if (p >= 2.5) return '#9A9AA2' // light grey
  return '#5E5E68'               // dark grey
}

/** Relative height of the plate in the bar visual (bigger plates = taller). */
function plateHeight(p: number): number {
  if (p >= 25) return 52
  if (p >= 20) return 48
  if (p >= 15) return 42
  if (p >= 10) return 36
  if (p >= 5)  return 28
  if (p >= 2.5) return 22
  return 16
}

export default function PlateCalculator({ targetWeight }: Props) {
  // alleen in de browser gerenderd (na inloggen) → localStorage direct lezen
  const [initial] = useState(loadConfig)
  const [bar, setBar] = useState(initial.bar)
  const [plates, setPlates] = useState<number[]>(initial.plates)
  const [configOpen, setConfigOpen] = useState(false)
  useBackHandler(configOpen, () => setConfigOpen(false))
  // standaard ingeklapt; je keuze wordt onthouden
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(STORAGE_OPEN) !== '1' } catch { return true }
  })
  const toggleCollapsed = () => setCollapsed(c => {
    try { localStorage.setItem(STORAGE_OPEN, c ? '1' : '0') } catch { /* ignore */ }
    return !c
  })

  const perSide = useMemo(
    () => calcPlatesPerSide(targetWeight, bar, plates),
    [targetWeight, bar, plates]
  )
  const usedPerSide = perSide.reduce((a, b) => a + b, 0)
  const actual = bar + usedPerSide * 2
  const exact = Math.abs(actual - targetWeight) < 0.01
  const remainder = targetWeight - actual

  // Group plates per-side for the per-plate count summary (e.g. "25×2, 10×1")
  const grouped = useMemo(() => {
    const m = new Map<number, number>()
    perSide.forEach(p => m.set(p, (m.get(p) || 0) + 1))
    return Array.from(m.entries()).sort((a, b) => b[0] - a[0])
  }, [perSide])

  const togglePlate = (p: number) => {
    const next = plates.includes(p) ? plates.filter(x => x !== p) : [...plates, p].sort((a, b) => b - a)
    setPlates(next)
    localStorage.setItem(STORAGE_PLATES, JSON.stringify(next))
  }

  const updateBar = (val: number) => {
    setBar(val)
    localStorage.setItem(STORAGE_BAR, String(val))
  }

  const stop = (e: React.MouseEvent | React.PointerEvent) => { e.stopPropagation() }

  return (
    <div className="card" style={{ padding: 'var(--cardpad)', overflow: 'hidden' }} onClick={stop}>
      {/* HEADER */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 'var(--s-2)', background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', color: 'inherit' }}
        >
          <Eyebrow icon="layers">Per kant</Eyebrow>
          {collapsed && targetWeight > 0 && (
            <span className="num" style={{ fontSize: 13, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {grouped.length ? grouped.map(([p, n]) => (n > 1 ? `${nl(p)}×${n}` : nl(p))).join(' · ') : 'alleen de bar'}
            </span>
          )}
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={toggleCollapsed}
            className="icon-btn"
            style={{ width: 32, height: 32, borderRadius: 10 }}
            aria-label={collapsed ? 'Schijven tonen' : 'Schijven verbergen'}
          >
            <Icon name="chevD" size={15} style={{ transform: collapsed ? 'none' : 'rotate(180deg)', transition: 'transform .2s var(--ease)' }} />
          </button>
          <button
            type="button"
            onClick={() => setConfigOpen(true)}
            className="icon-btn"
            style={{ width: 32, height: 32, borderRadius: 10 }}
            title="Configureer barbell"
          >
            <Icon name="settings" size={15} />
          </button>
        </div>
      </div>

      {/* meta line: bar + total */}
      {!collapsed && <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        <span className="stat-label">Bar</span>
        <span className="num" style={{ fontSize: 13, color: 'var(--text-2)' }}>{bar}<span style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600 }}>kg</span></span>
        {targetWeight > 0 && (
          <>
            <span style={{ color: 'var(--text-4)' }}>·</span>
            <span className="num" style={{ fontSize: 15, color: 'var(--text)' }}>{targetWeight}<span style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600 }}>kg totaal</span></span>
          </>
        )}
      </div>}

      {/* BODY */}
      {!collapsed && (
        <div style={{ marginTop: 14 }}>
          {targetWeight <= 0 ? (
            <p className="sub" style={{ textAlign: 'center', color: 'var(--text-3)', padding: '8px 0' }}>
              Voer een gewicht in om plaat-breakdown te zien
            </p>
          ) : targetWeight < bar ? (
            <p className="sub" style={{ textAlign: 'center', color: 'var(--gold-text)', padding: '8px 0', fontWeight: 600 }}>
              <span className="num">{targetWeight}</span>kg is onder bar gewicht (<span className="num">{bar}</span>kg)
            </p>
          ) : (
            <>
              {/* VISUAL BARBELL */}
              <div
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2,
                  padding: '14px 8px', borderRadius: 'var(--r-input)',
                  background: 'var(--surface-2)', border: '1px solid var(--line)',
                }}
              >
                {/* LEFT plates: heaviest closest to bar -> mirror order on left */}
                {[...perSide].reverse().map((p, i) => (
                  <div
                    key={`l-${i}`}
                    title={`${p}kg`}
                    style={{
                      height: plateHeight(p), width: 7, borderRadius: 3,
                      background: plateColor(p),
                      boxShadow: `0 0 8px ${plateColor(p)}55`,
                    }}
                  />
                ))}

                {/* Sleeve + bar core */}
                <div style={{ height: 6, width: 12, background: 'var(--text-4)', borderRadius: 2 }} />
                <div
                  style={{
                    height: 4, width: 48, borderRadius: 99,
                    background: 'var(--line-strong)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <span className="num" style={{ fontSize: 8, color: 'var(--text-3)' }}>{bar}</span>
                </div>
                <div style={{ height: 6, width: 12, background: 'var(--text-4)', borderRadius: 2 }} />

                {/* RIGHT plates: heaviest closest to bar */}
                {perSide.map((p, i) => (
                  <div
                    key={`r-${i}`}
                    title={`${p}kg`}
                    style={{
                      height: plateHeight(p), width: 7, borderRadius: 3,
                      background: plateColor(p),
                      boxShadow: `0 0 8px ${plateColor(p)}55`,
                    }}
                  />
                ))}
              </div>

              {/* TEXT BREAKDOWN — pills */}
              <div style={{ marginTop: 14 }}>
                {grouped.length === 0 ? (
                  <p className="sub" style={{ textAlign: 'center', color: 'var(--text-3)', fontWeight: 600 }}>
                    Alleen de bar — geen platen nodig
                  </p>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8 }}>
                    {grouped.map(([p, count]) => (
                      <div
                        key={p}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 7,
                          padding: '6px 11px', borderRadius: 999,
                          background: 'var(--surface-2)', border: '1px solid var(--line)',
                        }}
                      >
                        <span style={{ width: 8, height: 14, borderRadius: 3, background: plateColor(p), flexShrink: 0 }} />
                        <span className="num" style={{ fontSize: 14, color: 'var(--text)' }}>{nl(p)}</span>
                        <span className="num" style={{ fontSize: 11, color: 'var(--text-3)' }}>×{count}</span>
                      </div>
                    ))}
                    <div
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 4,
                        padding: '6px 11px', borderRadius: 999,
                        background: 'var(--accent-soft)', border: '1px solid var(--accent-line)',
                      }}
                    >
                      <span className="stat-label" style={{ color: 'var(--accent-text)' }}>=</span>
                      <span className="num" style={{ fontSize: 13, color: 'var(--accent-text)' }}>{usedPerSide}</span>
                      <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--accent-text)' }}>kg</span>
                    </div>
                  </div>
                )}

                {!exact && targetWeight > bar && (
                  <p className="sub" style={{ textAlign: 'center', color: 'var(--gold-text)', fontWeight: 600, marginTop: 12 }}>
                    {remainder > 0
                      ? <>+<span className="num">{nl(remainder)}</span> kg te kort — voeg kleinere platen toe</>
                      : <><span className="num">{nl(Math.abs(remainder))}</span> kg te zwaar</>}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* CONFIG SHEET — portaled to <body> so it's a real full-screen sheet and
          not trapped inside this card (which is position:relative + overflow:hidden). */}
      {configOpen && typeof document !== 'undefined' && createPortal(
        <>
          <div className="scrim anim-in" style={{ position: 'fixed' }} onClick={() => setConfigOpen(false)} />
          <div className="sheet anim-sheet" style={{ position: 'fixed' }} onClick={e => e.stopPropagation()}>
            <div className="sheet-grab" />

            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 18 }}>
              <div>
                <Eyebrow icon="settings">Barbell setup</Eyebrow>
                <p className="sub" style={{ marginTop: 4, color: 'var(--text-3)' }}>Bar + beschikbare platen</p>
              </div>
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="icon-btn"
                title="Sluit"
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            {/* Bar weight */}
            <div style={{ marginBottom: 20 }}>
              <p className="stat-label" style={{ marginBottom: 9 }}>Bar (kg)</p>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {[10, 15, 20, 25].map(v => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => updateBar(v)}
                    className={'chip' + (bar === v ? ' on' : '')}
                    style={{ flex: 1, justifyContent: 'center', padding: '11px 8px', borderRadius: 'var(--r-chip)' }}
                  >
                    <span className="num" style={{ fontSize: 14 }}>{v}</span>
                  </button>
                ))}
                <input
                  type="number"
                  value={bar}
                  onChange={e => updateBar(parseFloat(e.target.value) || 0)}
                  className="num"
                  style={{
                    width: 64, height: 40, textAlign: 'center', fontSize: 14,
                    borderRadius: 'var(--r-chip)', outline: 'none',
                    background: 'var(--surface-2)', border: '1px solid var(--line)', color: 'var(--text)',
                  }}
                  step="0.5"
                />
              </div>
            </div>

            {/* Available plates */}
            <div>
              <p className="stat-label" style={{ marginBottom: 9 }}>Beschikbare platen (kg)</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {ALL_PLATES.map(p => {
                  const active = plates.includes(p)
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePlate(p)}
                      className="tile"
                      style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                        padding: '12px 0', borderRadius: 'var(--r-chip)',
                        background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                        border: active ? '1px solid var(--accent-line)' : '1px solid var(--line)',
                      }}
                    >
                      <span
                        style={{
                          width: 8, height: 20, borderRadius: 3,
                          background: plateColor(p),
                          opacity: active ? 1 : 0.3,
                        }}
                      />
                      <span className="num" style={{ fontSize: 13, color: active ? 'var(--accent-text)' : 'var(--text-3)' }}>{nl(p)}</span>
                    </button>
                  )
                })}
              </div>
              <p className="sub" style={{ marginTop: 10, color: 'var(--text-3)', fontStyle: 'italic' }}>Tap om aan/uit te zetten</p>
            </div>
          </div>
        </>,
        document.body,
      )}
    </div>
  )
}
