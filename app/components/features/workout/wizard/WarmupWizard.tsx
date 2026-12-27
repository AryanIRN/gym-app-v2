'use client'
import { useState } from 'react'
import { Icon } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'
import { num, sanitizeDecimal, showDecimal, warmupSteps } from '@/lib/setRows'
import { useBackHandler } from '@/app/hooks/useBackHandler'

interface Props {
  /** werkgewicht van vorige keer (0 = nog onbekend) */
  start: number
  barbell: boolean
  onAdd: (steps: { weight: number; reps: number }[]) => void
  onClose: () => void
}

/** Opwarmsets uitrekenen en in één tik boven je werksets klaarzetten. */
export default function WarmupWizard({ start, barbell, onAdd, onClose }: Props) {
  useBackHandler(true, onClose)
  const [target, setTarget] = useState(start > 0 ? showDecimal(start) : '')
  const [flip, setFlip] = useState<Set<number>>(new Set())
  const steps = warmupSteps(num(target), barbell)
  const chosen = steps.filter(s => s.on !== flip.has(s.pct))
  const toggle = (pct: number) => setFlip(f => { const n = new Set(f); if (!n.delete(pct)) n.add(pct); return n })

  return (
    <div className="card anim-up wu" role="group" aria-label="Opwarmen">
      <div className="wu-head">
        <label className="eyebrow" htmlFor="wu-target" style={{ color: 'var(--gold-text)' }}>Opwarmen voor</label>
        <span className="wu-target">
          <input id="wu-target" type="text" inputMode="decimal" className="num input-bare" value={target} placeholder="100" onFocus={e => e.target.select()} onChange={e => setTarget(showDecimal(sanitizeDecimal(e.target.value)))} />
          <span>kg</span>
        </span>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Opwarmen sluiten"><Icon name="x" size={16} /></button>
      </div>
      {steps.length > 0 ? (
        <>
          <div className="wu-steps">
            {steps.map(s => {
              const on = s.on !== flip.has(s.pct)
              return (
                <button key={s.pct} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => toggle(s.pct)}>
                  <span className="num">{nl(s.weight)}</span>
                  <span>× {s.reps}</span>
                  <span className="wu-pct">{s.pct ? `${s.pct}%` : 'stang'}</span>
                </button>
              )
            })}
          </div>
          <button type="button" className="btn btn-soft btn-block btn-sm" disabled={!chosen.length} onClick={() => { onAdd(chosen); onClose() }}>
            <Icon name="flame" size={15} /> {chosen.length === 1 ? 'Zet 1 opwarmset klaar' : `Zet ${chosen.length} opwarmsets klaar`}
          </button>
        </>
      ) : (
        <p className="sub" style={{ color: 'var(--text-3)' }}>{num(target) > 0 ? 'Bij dit gewicht heb je geen opwarmschema nodig.' : 'Vul in met welk gewicht je werksets doet.'}</p>
      )}
    </div>
  )
}
