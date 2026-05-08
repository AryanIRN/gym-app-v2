'use client'
import { useEffect, useMemo, useState } from 'react'
import { Settings as SettingsIcon, X, ChevronDown, ChevronUp } from 'lucide-react'

interface Props {
  targetWeight: number
}

const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
const DEFAULT_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
const DEFAULT_BAR = 20
const STORAGE_BAR = 'titan_bar_weight'
const STORAGE_PLATES = 'titan_plates'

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

/** Visual styling per plate weight — IPF-ish colors + size scale (height + width). */
function plateStyle(p: number) {
  // Width grows with weight, height grows with weight (real plates have larger diameter)
  if (p >= 25) return { color: 'bg-red-500',     h: 'h-16', w: 'w-3.5' }
  if (p >= 20) return { color: 'bg-blue-500',    h: 'h-[60px]', w: 'w-3.5' }
  if (p >= 15) return { color: 'bg-yellow-400',  h: 'h-14', w: 'w-3' }
  if (p >= 10) return { color: 'bg-green-500',   h: 'h-12', w: 'w-3' }
  if (p >= 5)  return { color: 'bg-neutral-200', h: 'h-9',  w: 'w-2.5' }
  if (p >= 2.5) return { color: 'bg-neutral-400', h: 'h-7', w: 'w-2' }
  return                  { color: 'bg-neutral-600', h: 'h-5',  w: 'w-2' }
}

export default function PlateCalculator({ targetWeight }: Props) {
  const [bar, setBar] = useState(DEFAULT_BAR)
  const [plates, setPlates] = useState<number[]>(DEFAULT_PLATES)
  const [configOpen, setConfigOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    const cfg = loadConfig()
    setBar(cfg.bar)
    setPlates(cfg.plates)
  }, [])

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
    <div
      className="bg-neutral-900/60 border border-white/10 rounded-xl overflow-hidden"
      onClick={stop}
    >
      {/* HEADER */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[8px] font-black text-neutral-600 uppercase tracking-[0.2em]">Barbell</span>
          <span className="text-[9px] font-mono text-neutral-500">{bar}kg bar</span>
          {targetWeight > 0 && (
            <>
              <span className="text-neutral-700">·</span>
              <span className="text-xs font-black text-white">{targetWeight}kg totaal</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCollapsed(c => !c)}
            className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 text-neutral-400 hover:text-white flex items-center justify-center active:scale-95 transition-all"
            title={collapsed ? 'Toon' : 'Verberg'}
          >
            {collapsed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
          </button>
          <button
            type="button"
            onClick={() => setConfigOpen(true)}
            className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 text-neutral-400 hover:text-white flex items-center justify-center active:scale-95 transition-all"
            title="Configureer barbell"
          >
            <SettingsIcon size={12} />
          </button>
        </div>
      </div>

      {/* BODY */}
      {!collapsed && (
        <div className="p-3">
          {targetWeight <= 0 ? (
            <p className="text-[10px] text-neutral-600 text-center font-bold uppercase tracking-wider py-2">
              Voer een gewicht in om plaat-breakdown te zien
            </p>
          ) : targetWeight < bar ? (
            <p className="text-[10px] text-amber-500 text-center font-bold uppercase tracking-wider py-2">
              {targetWeight}kg is onder bar gewicht ({bar}kg)
            </p>
          ) : (
            <>
              {/* VISUAL BARBELL */}
              <div className="flex items-center justify-center gap-0.5 py-2">
                {/* LEFT plates: outermost first (smallest plates outside? no, real loading: heaviest closest to bar)
                    Visually we render heaviest closest to bar -> mirror order on left */}
                {[...perSide].reverse().map((p, i) => {
                  const s = plateStyle(p)
                  return (
                    <div
                      key={`l-${i}`}
                      className={`${s.color} ${s.h} ${s.w} rounded-sm shadow-md flex items-center justify-center`}
                      title={`${p}kg`}
                    >
                      <span className="text-[7px] font-black text-black/70 -rotate-90 whitespace-nowrap">
                        {p}
                      </span>
                    </div>
                  )
                })}

                {/* Sleeve + bar core */}
                <div className="h-1.5 w-3 bg-neutral-400" />
                <div className="h-1 w-12 bg-neutral-300 rounded-full shadow-inner relative">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-[7px] font-black text-neutral-700">{bar}</span>
                  </div>
                </div>
                <div className="h-1.5 w-3 bg-neutral-400" />

                {/* RIGHT plates: heaviest closest to bar */}
                {perSide.map((p, i) => {
                  const s = plateStyle(p)
                  return (
                    <div
                      key={`r-${i}`}
                      className={`${s.color} ${s.h} ${s.w} rounded-sm shadow-md flex items-center justify-center`}
                      title={`${p}kg`}
                    >
                      <span className="text-[7px] font-black text-black/70 -rotate-90 whitespace-nowrap">
                        {p}
                      </span>
                    </div>
                  )
                })}
              </div>

              {/* TEXT BREAKDOWN */}
              <div className="mt-2 pt-2 border-t border-white/5">
                {grouped.length === 0 ? (
                  <p className="text-[10px] text-neutral-500 text-center font-bold">
                    Alleen de bar — geen platen nodig
                  </p>
                ) : (
                  <div className="flex items-center justify-center flex-wrap gap-x-3 gap-y-1">
                    <span className="text-[9px] font-black text-neutral-600 uppercase tracking-wider">Per zijde:</span>
                    {grouped.map(([p, count]) => {
                      const s = plateStyle(p)
                      return (
                        <div key={p} className="flex items-center gap-1">
                          <span className={`inline-block w-2 h-3 rounded-sm ${s.color}`} />
                          <span className="text-[11px] font-black text-white">{p}</span>
                          <span className="text-[10px] text-neutral-500 font-mono">×{count}</span>
                        </div>
                      )
                    })}
                    <span className="text-[9px] text-neutral-600 font-mono">= {usedPerSide}kg</span>
                  </div>
                )}

                {!exact && targetWeight > bar && (
                  <p className="text-[10px] text-amber-500 text-center font-bold mt-2">
                    {remainder > 0
                      ? `+${remainder.toFixed(2)}kg te kort — voeg kleinere platen toe`
                      : `${remainder.toFixed(2)}kg te zwaar`}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* CONFIG SHEET */}
      {configOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setConfigOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-neutral-950 border border-white/10 rounded-2xl p-5 space-y-5 shadow-2xl animate-in slide-in-from-bottom-4 duration-200"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Barbell Setup</h3>
                <p className="text-[9px] text-neutral-500 uppercase tracking-widest font-bold mt-0.5">
                  Bar + beschikbare platen
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 text-neutral-400 hover:text-white flex items-center justify-center"
              >
                <X size={14} />
              </button>
            </div>

            {/* Bar weight */}
            <div>
              <p className="text-[9px] font-black text-neutral-500 uppercase tracking-widest mb-2">Bar (kg)</p>
              <div className="flex gap-2">
                {[10, 15, 20, 25].map(v => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => updateBar(v)}
                    className={`flex-1 py-2.5 rounded-lg text-xs font-black transition-all ${
                      bar === v
                        ? 'bg-primary text-white shadow-lg shadow-primary/20'
                        : 'bg-neutral-900 border border-white/10 text-neutral-500 hover:text-white'
                    }`}
                  >
                    {v}
                  </button>
                ))}
                <input
                  type="number"
                  value={bar}
                  onChange={e => updateBar(parseFloat(e.target.value) || 0)}
                  className="w-16 bg-neutral-900 border border-white/10 rounded-lg text-center text-xs font-black text-white outline-none focus:border-primary/40"
                  step="0.5"
                />
              </div>
            </div>

            {/* Available plates */}
            <div>
              <p className="text-[9px] font-black text-neutral-500 uppercase tracking-widest mb-2">Beschikbare platen (kg)</p>
              <div className="grid grid-cols-4 gap-2">
                {ALL_PLATES.map(p => {
                  const active = plates.includes(p)
                  const s = plateStyle(p)
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePlate(p)}
                      className={`py-3 rounded-lg text-xs font-black transition-all flex flex-col items-center gap-1 ${
                        active
                          ? 'bg-primary/20 border border-primary text-white'
                          : 'bg-neutral-900 border border-white/10 text-neutral-600 hover:text-white'
                      }`}
                    >
                      <span className={`inline-block w-2 h-5 rounded-sm ${s.color} ${active ? 'opacity-100' : 'opacity-30'}`} />
                      {p}
                    </button>
                  )
                })}
              </div>
              <p className="text-[9px] text-neutral-600 mt-2 italic">Tap om aan/uit te zetten</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
