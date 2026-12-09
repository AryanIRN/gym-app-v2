'use client'
import { useState } from 'react'
import { SubBack, ScreenTitle, Eyebrow, Icon } from '@/app/components/ui/titan'
import { BodyFigure, LEVEL_LEGEND } from './BodyMap'
import { useMuscleLoad } from '@/app/hooks/useMuscleLoad'
import { MUSCLES, MUSCLE_LABEL, forgotten, agoLabel, type MuscleId } from '@/lib/muscles'
import { nl, volume as fmtVolume } from '@/lib/format'

/** Volledige spierkaart: voor/achter, per spier sets, volume, laatst getraind en oefeningen. */
export default function MuscleMap({ currentUser, onBack }: { currentUser: string; onBack: () => void }) {
  const load = useMuscleLoad(currentUser)
  const [selected, setSelected] = useState<MuscleId | null>(null)

  const ranked = load ? MUSCLES.map(m => load[m.id]).sort((a, b) => b.sets - a.sets || (a.daysAgo ?? 99) - (b.daysAgo ?? 99)) : []
  const missed = load ? forgotten(load) : []
  const sel = selected && load ? load[selected] : null

  const pick = (id: MuscleId) => {
    setSelected(cur => (cur === id ? null : id))
    document.querySelector('.mm-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow="Afgelopen 7 dagen" title="Spierkaart" />

      <div className="card mm-stage anim-up">
        <div className="mm-big">
          <figure>
            <BodyFigure side="front" load={load} selected={selected} onSelect={pick} width={138} label="Voorkant, tik op een spier" />
            <figcaption>Voor</figcaption>
          </figure>
          <figure>
            <BodyFigure side="back" load={load} selected={selected} onSelect={pick} width={138} label="Achterkant, tik op een spier" />
            <figcaption>Achter</figcaption>
          </figure>
        </div>

        <div className="mm-legend" aria-label="Sets per spier deze week">
          {LEVEL_LEGEND.map(l => (
            <span key={l.level}><i className={`mm-sw l${l.level}`} />{l.label}</span>
          ))}
          <span className="mm-legend-u">sets</span>
        </div>
        <p className="sub mm-hint"><span className="mm-sw l3 hot" /> pulseert = net getraind, herstelt nog</p>

        {sel && (
          <div className="mm-detail anim-pop" role="status">
            <div className="mm-detail-h">
              <p className="mm-top">{MUSCLE_LABEL[sel.id]}</p>
              <button className="mm-x" onClick={() => setSelected(null)} aria-label="Sluiten"><Icon name="x" size={14} /></button>
            </div>
            <div className="mm-detail-stats">
              <div><p className="stat-label">Sets</p><p className="num">{nl(sel.sets, 1)}</p></div>
              <div><p className="stat-label">Volume</p><p className="num">{sel.volume > 0 ? `${fmtVolume(sel.volume).value} ${fmtVolume(sel.volume).unit}` : '—'}</p></div>
              <div><p className="stat-label">Laatst</p><p className="num" style={{ fontSize: 15 }}>{agoLabel(sel.daysAgo)}</p></div>
            </div>
            {sel.exercises.length > 0 ? (
              <ul className="mm-ex">
                {sel.exercises.map(e => <li key={e.naam}><span>{e.naam}</span><b className="num">{e.sets} sets</b></li>)}
              </ul>
            ) : (
              <p className="sub" style={{ color: 'var(--text-3)', marginTop: 8 }}>Deze week niet getraind.</p>
            )}
          </div>
        )}
      </div>

      {missed.length > 0 && (
        <div className="card mm-missed-card anim-up d1">
          <Eyebrow icon="flame" color="var(--gold-text)">Vergeten</Eyebrow>
          <p className="sub" style={{ color: 'var(--text-2)', margin: '6px 0 10px' }}>Grote spiergroepen die al even geen eigen oefening kregen.</p>
          <div className="mm-chips">
            {missed.map(s => (
              <button key={s.id} className="chip" onClick={() => pick(s.id)}>
                {MUSCLE_LABEL[s.id]} <span style={{ color: 'var(--text-3)' }}>· {agoLabel(s.daysAgo)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="anim-up d2">
        <div style={{ padding: '4px 4px 12px' }}><Eyebrow icon="chart">Alle spieren</Eyebrow></div>
        <div className="card list">
          {!load
            ? Array.from({ length: 6 }).map((_, i) => <div key={i} className="skel" style={{ height: 44, margin: '6px 0' }} />)
            : ranked.map(s => (
              <button key={s.id} className={`mm-li ${selected === s.id ? 'on' : ''}`} onClick={() => pick(s.id)}>
                <i className={`mm-sw l${s.level}${s.recovering ? ' hot' : ''}`} />
                <span className="mm-li-main">
                  <span className="mm-li-t">{MUSCLE_LABEL[s.id]}</span>
                  <span className="mm-li-s">{agoLabel(s.daysAgo)}</span>
                </span>
                <span className="mm-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, (s.sets / 12) * 100)}%` }} className={`l${s.level}`} /></span>
                <span className="num mm-li-n">{nl(s.sets, 1)}</span>
              </button>
            ))}
        </div>
      </div>
    </div>
  )
}
