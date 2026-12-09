'use client'
import { Eyebrow, Icon } from '@/app/components/ui/titan'
import { BodyFigure } from './BodyMap'
import { useMuscleLoad } from '@/app/hooks/useMuscleLoad'
import { MUSCLES, MUSCLE_LABEL, forgotten } from '@/lib/muscles'
import { nl } from '@/lib/format'

/** Profielkaart: je spieren van de afgelopen week in één oogopslag. */
export default function MuscleCard({ currentUser, refreshTrigger, onOpen }: {
  currentUser: string; refreshTrigger?: number; onOpen: () => void
}) {
  const load = useMuscleLoad(currentUser, refreshTrigger)
  const ranked = load ? MUSCLES.map(m => load[m.id]).filter(s => s.sets > 0).sort((a, b) => b.sets - a.sets) : []
  const missed = load ? forgotten(load).slice(0, 3) : []
  const top = ranked[0]

  return (
    <button className="card tap mm-card anim-up d1" onClick={onOpen} aria-label="Open je spierkaart">
      <div className="mm-head">
        <Eyebrow icon="target">Spieren · 7 dagen</Eyebrow>
        <Icon name="chevR" size={16} color="var(--text-3)" />
      </div>
      <div className="mm-row">
        <div className="mm-figs" aria-hidden="true">
          <BodyFigure side="front" load={load} width={62} />
          <BodyFigure side="back" load={load} width={62} />
        </div>
        <div className="mm-info">
          {!load ? (
            <div className="skel" style={{ height: 96 }} />
          ) : top ? (
            <>
              <p className="stat-label">Meest getraind</p>
              <p className="mm-top">{MUSCLE_LABEL[top.id]}</p>
              <p className="sub" style={{ color: 'var(--text-3)' }}>{nl(top.sets, 1)} sets</p>
              {ranked.slice(1, 3).map(s => (
                <p key={s.id} className="mm-next"><span>{MUSCLE_LABEL[s.id]}</span><b className="num">{nl(s.sets, 1)}</b></p>
              ))}
            </>
          ) : (
            <p className="sub" style={{ color: 'var(--text-2)' }}>Nog niets getraind deze week. Log een sessie en zie je spieren oplichten.</p>
          )}
        </div>
      </div>
      {missed.length > 0 && top && (
        <div className="mm-missed">
          <Icon name="flame" size={13} color="var(--gold-text)" />
          <span>Vergeten: {missed.map(s => MUSCLE_LABEL[s.id]).join(', ')}</span>
        </div>
      )}
    </button>
  )
}
