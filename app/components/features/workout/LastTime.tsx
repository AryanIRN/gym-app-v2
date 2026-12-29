import { Icon } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'
import { shortDate } from '@/lib/date'
import { isWarm, type GhostSet } from '@/lib/setRows'
import type { Advice } from '@/lib/advice'
import type { Intensity } from '@/lib/intensity'

const FEEL: Record<Intensity, string> = { easy: 'Makkelijk', solid: 'Goed', fail: 'Tot falen', failed: 'Mislukt' }

/** Wat je vorige keer deed, met een tip voor vandaag. Alleen om te lezen: jij typt zelf wat je doet. */
export default function LastTime({ sets, datum, note, intensity, advice }: {
  sets: GhostSet[]; datum: string; note?: string; intensity?: Intensity | null; advice?: Advice | null
}) {
  if (!sets.length) return null
  return (
    <div className="last-time">
      <p className="last-head"><span>Vorige keer</span><span>{[shortDate(datum), intensity && FEEL[intensity]].filter(Boolean).join(' · ')}</span></p>
      <p className="last-sets num">
        {sets.map((s, i) => (
          <span key={i} className={isWarm(s.type) ? 'warm' : undefined}>{s.gewicht > 0 ? <>{nl(s.gewicht)}<small>×</small>{s.reps}</> : <>{s.reps} <small>reps</small></>}</span>
        ))}
      </p>
      {note && <p className="last-note">&ldquo;{note}&rdquo;</p>}
      {advice && <p className="last-tip"><Icon name="target" size={14} /> <span>Probeer <b className="num">{advice.title}</b>. {advice.why}</span></p>}
    </div>
  )
}
