'use client'
import { useEffect, useMemo, useState } from 'react'
import { Settings as SettingsIcon, X } from 'lucide-react'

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

function calcPlatesPerSide(target: number, bar: number, available: number[]): { plate: number; count: number }[] {
  if (target <= bar) return []
  let perSide = (target - bar) / 2
  const sorted = [...available].sort((a, b) => b - a)
  const out: { plate: number; count: number }[] = []
  for (const p of sorted) {
    let count = 0
    while (perSide >= p - 0.0001) { perSide -= p; count++ }
    if (count > 0) out.push({ plate: p, count })
  }
  return out
}

function plateColor(p: number): string {
  // IPF-ish color coding
  if (p >= 25) return 'bg-red-500'
  if (p >= 20) return 'bg-blue-500'
  if (p >= 15) return 'bg-yellow-500'
  if (p >= 10) return 'bg-green-500'
  if (p >= 5)  return 'bg-neutral-300'
  if (p >= 2.5) return 'bg-neutral-400'
  return 'bg-neutral-500'
}

export default function PlateCalculator({ targetWeight }: Props) {
  const [bar, setBar] = useState(DEFAULT_BAR)
  const [plates, setPlates] = useState<number[]>(DEFAULT_PLATES)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const cfg = loadConfig()
    setBar(cfg.bar)
    setPlates(cfg.plates)
  }, [])

  const breakdown = useMemo(
    () => calcPlatesPerSide(targetWeight, bar, plates),
    [targetWeight, bar, plates]
  )
  const usedPerSide = breakdown.reduce((a, b) => a + b.plate * b.count, 0)
  const actual = bar + usedPerSide * 2
  const exact = Math.abs(actual - targetWeight) < 0.01
  const remainder = targetWeight - actual

  const togglePlate = (p: number) => {
    const next = plates.includes(p) ? plates.filter(x => x !== p) : [...plates, p].sort((a, b) => b - a)
    setPlates(next)
    localStorage.setItem(STORAGE_PLATES, JSON.stringify(next))
  }

  const updateBar = (val: number) => {
    setBar(val)
    localStorage.setItem(STORAGE_BAR, String(val))
  }

  return (
    <div className="bg-neutral-900/60 border border-white/10 rounded-xl px-3 py-2.5 flex items-center gap-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 text-neutral-400 hover:text-white flex items-center justify-center shrink-0 active:scale-95 transition-all"
        title="Configureer barbell"
      >
        <SettingsIcon size={12} />
      </button>

      <div className="flex-1 min-w-0">
        {targetWeight <= 0 ? (
          <p className="text-[10px] text-neutral-600 font-bold uppercase tracking-wider">
            Voer gewicht in voor breakdown
          </p>
        ) : targetWeight < bar ? (
          <p className="text-[10px] text-amber-500 font-bold uppercase tracking-wider">
            Onder bar gewicht ({bar}kg)
          </p>
        ) : (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[9px] text-neutral-500 font-black uppercase tracking-wider shrink-0">
              {targetWeight}kg
            </span>
            <span className="text-neutral-700 shrink-0">·</span>
            <span className="text-[9px] text-neutral-500 font-mono shrink-0">{bar}+</span>
            <div className="flex items-center gap-1 shrink-0">
              {breakdown.length === 0 ? (
                <span className="text-[10px] text-neutral-600 font-bold">geen platen</span>
              ) : breakdown.map(({ plate, count }, i) => (
                <div key={i} className="flex items-center gap-0.5">
                  <span className={`inline-block w-1.5 h-4 rounded-sm ${plateColor(plate)}`} />
                  <span className="text-[10px] font-bold text-white">{plate}</span>
                  <span className="text-[9px] text-neutral-500">×{count}</span>
                </div>
              ))}
            </div>
            <span className="text-neutral-700 shrink-0">·</span>
            <span className="text-[9px] text-neutral-500 font-mono shrink-0">/zijde</span>
            {!exact && targetWeight >= bar && (
              <span className="text-[9px] text-amber-500 font-bold shrink-0 ml-auto">
                {remainder > 0 ? `+${remainder.toFixed(2)}kg` : `${remainder.toFixed(2)}kg`}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Settings sheet */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setOpen(false)}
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
                onClick={() => setOpen(false)}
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
                  return (
                    <button
                      key={p}
                      onClick={() => togglePlate(p)}
                      className={`py-3 rounded-lg text-xs font-black transition-all flex flex-col items-center gap-1 ${
                        active
                          ? 'bg-primary/20 border border-primary text-white'
                          : 'bg-neutral-900 border border-white/10 text-neutral-600 hover:text-white'
                      }`}
                    >
                      <span className={`inline-block w-2 h-5 rounded-sm ${plateColor(p)} ${active ? 'opacity-100' : 'opacity-30'}`} />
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
