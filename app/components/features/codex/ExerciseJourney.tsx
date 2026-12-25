'use client'
import { useMemo } from 'react'
import { Eyebrow, Icon } from '@/app/components/ui/titan'
import CountUp from '@/app/components/ui/CountUp'
import { buildJourney, nextMark, spanLabel, type JourneySession, type Milestone } from '@/lib/journey'
import { nl } from '@/lib/format'
import { shortDate, todayLocal } from '@/lib/date'

type Unit = 'kg' | 'reps'

const fmt = (iso: string) => shortDate(iso, true)

function Node({ n, i, unit }: { n: Milestone; i: number; unit: Unit }) {
  const title =
    n.kind === 'start' ? `${nl(n.weight)} ${unit}`
    : n.kind === 'milestone' ? `Door de ${nl(n.mark ?? n.weight)} ${unit}`
    : `${nl(n.weight)} ${unit}`
  const tag = n.kind === 'start' ? 'Start' : n.kind === 'record' ? 'Huidig record' : null
  // het gewicht staat al in de titel; alleen bij een grens-mijlpaal met een
  // ander gewicht (door de 100 met 102,5) noemen we de echte set
  const reps = n.reps || 1
  const set = unit === 'reps' ? (n.kind === 'milestone' && n.mark !== n.weight ? `${nl(n.weight)} reps` : 'in één set') : n.kind === 'milestone' && n.mark !== n.weight ? `${nl(n.weight)} kg × ${reps}` : `${reps} ${reps === 1 ? 'rep' : 'reps'}`
  const detail = n.kind === 'start'
    ? `${set} · je eerste keer · ${fmt(n.date)}`
    : `${set} · ${fmt(n.date)} · na ${spanLabel(n.days)}`
  return (
    <li className={`jr-row jr-${n.kind} anim-up`} style={{ animationDelay: `${0.12 + i * 0.08}s` }}>
      <span className="jr-rail" aria-hidden="true"><span className="jr-dot" /></span>
      <div className="jr-body">
        <div className="jr-head">
          <span className="jr-title">{title}</span>
          {tag && <span className={`jr-tag ${n.kind === 'record' ? 'gold' : ''}`}>{tag}</span>}
          {n.jump ? <span className="jr-tag gold"><Icon name="zap" size={10} /> +{nl(n.jump)} {unit}</span> : null}
        </div>
        <p className="jr-sub">{detail}</p>
      </div>
    </li>
  )
}

/**
 * "Je reis" bij een oefening: van je eerste set via ronde mijlpalen naar je
 * huidige record, met een voorspelling voor de volgende grens.
 */
export default function ExerciseJourney({ sessions, unit = 'kg' }: { sessions: JourneySession[]; unit?: Unit }) {
  const j = useMemo(() => buildJourney(sessions, todayLocal(), unit), [sessions, unit])
  if (!j) return null

  const p = j.prediction
  const target = p.kind === 'eta' || p.kind === 'far' ? p.target : nextMark(j.record.peak, j.step)
  const future =
    p.kind === 'eta' ? { title: `Volgende: ${nl(target)} ${unit}`, sub: `Rond ${fmt(p.date)} als je zo doorgaat · over ${spanLabel(p.days)}`, icon: 'target' }
    : p.kind === 'far' ? { title: `Volgende: ${nl(target)} ${unit}`, sub: 'In dit tempo nog ruim een jaar. Tijd om het tempo op te voeren.', icon: 'target' }
    : p.kind === 'plateau' ? { title: 'Plateau', sub: `Al ${spanLabel(p.days)} geen nieuw record. Probeer een andere rep-range of een deload-week.`, icon: 'flame' }
    : { title: `Volgende: ${nl(target)} ${unit}`, sub: 'Log nog een paar sessies, dan voorspel ik wanneer je hem haalt.', icon: 'target' }

  return (
    <div className="card jr anim-up d3">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <Eyebrow icon="trendUp">Je reis</Eyebrow>
        <span className="sub" style={{ color: 'var(--text-3)' }}>sinds {fmt(j.start.date)}</span>
      </div>

      <div className="jr-hero">
        {j.gain > 0 ? (
          <>
            <p className="jr-gain">+<CountUp value={j.gain} duration={1100} /><span>{unit}</span></p>
            <p className="sub" style={{ color: 'var(--text-2)' }}>
              Van <b>{nl(j.start.peak)}</b> naar <b>{nl(j.record.peak)} {unit}</b> in {spanLabel(j.days)}
              {j.gainPct > 0 && <span className="jr-pct">+{j.gainPct}%</span>}
            </p>
          </>
        ) : (
          <p className="sub" style={{ color: 'var(--text-2)' }}>Nog geen record boven je start van <b>{nl(j.start.peak)} {unit}</b>. De eerste stap is de mooiste.</p>
        )}
      </div>

      <ol className="jr-list">
        {j.nodes.map((n, i) => <Node key={n.date + n.kind} n={n} i={i} unit={unit} />)}
        <li className="jr-row jr-future anim-up" style={{ animationDelay: `${0.12 + j.nodes.length * 0.08}s` }}>
          <span className="jr-rail" aria-hidden="true"><span className="jr-dot"><Icon name={future.icon} size={11} /></span></span>
          <div className="jr-body">
            <div className="jr-head"><span className="jr-title">{future.title}</span></div>
            <p className="jr-sub">{future.sub}</p>
          </div>
        </li>
      </ol>
    </div>
  )
}
