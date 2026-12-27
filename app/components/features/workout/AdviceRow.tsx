'use client'
import { Icon } from '@/app/components/ui/titan'
import { adviceState, applyAdvice, undoAdvice, type Advice } from '@/lib/advice'
import type { EditableSet } from '@/lib/setRows'

/** Voorstel voor vandaag; overnemen zet het in grijs in je sets, afvinken doe je zelf. */
export default function AdviceRow({ advice, sets, onSets }: { advice: Advice; sets: EditableSet[]; onSets: (s: EditableSet[]) => void }) {
  const state = adviceState(sets, advice)
  if (state === 'gone') return null
  const on = state === 'applied'
  return (
    <div className={'advice' + (on ? ' on' : '')}>
      <Icon name="target" size={17} color="var(--accent-text)" />
      <div className="row-main">
        <p className="advice-t">Probeer <span className="num">{advice.title}</span></p>
        <p className="advice-s">{advice.why}</p>
      </div>
      <button type="button" className="chip" aria-pressed={on} onClick={() => onSets(on ? undoAdvice(sets) : applyAdvice(sets, advice))}>
        {on ? 'Terug' : 'Neem over'}
      </button>
    </div>
  )
}
