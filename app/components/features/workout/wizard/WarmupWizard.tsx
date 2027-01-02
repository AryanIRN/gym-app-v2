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
  onClose: () => void
}

/** Rekent uit waarmee je opwarmt. Alleen om te lezen; loggen hoeft niet. */
export default function WarmupWizard({ start, barbell, onClose }: Props) {
  useBackHandler(true, onClose)
  const [target, setTarget] = useState(start > 0 ? showDecimal(start) : '')
  const steps = warmupSteps(num(target), barbell)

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
        <div className="wu-steps">
          {steps.map(s => (
            <div key={s.pct}>
              <span className="num">{nl(s.weight)}</span>
              <span>× {s.reps}</span>
              <span className="wu-pct">{s.pct ? `${s.pct}%` : 'stang'}</span>
            </div>
          ))}
        </div>
      ) : (
        <p className="sub" style={{ color: 'var(--text-3)' }}>{num(target) > 0 ? 'Bij dit gewicht heb je geen opwarmschema nodig.' : 'Vul in met welk gewicht je werksets doet.'}</p>
      )}
    </div>
  )
}
