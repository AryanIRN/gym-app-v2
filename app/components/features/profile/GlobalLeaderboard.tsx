'use client'
import { useState, useEffect, type CSSProperties } from 'react'
import { ScreenTitle, SubBack, EmptyState } from '@/app/components/ui/titan'
import { rank, METRIC_LABEL, type Metric, type Period, type RankEntry } from '@/lib/leaderboard'
import { nl, volume } from '@/lib/format'


// allow the `--stack` CSS custom property in inline styles





interface GlobalLeaderboardProps {
  onBack: () => void
  currentUser?: string
}


export default function GlobalLeaderboard({ onBack, currentUser }: GlobalLeaderboardProps) {
  const [metric, setMetric] = useState<Metric>('volume')
  const [period, setPeriod] = useState<Period>('week')
  // resultaat + voor welke keuze het geldt; 'laden' = resultaat hoort nog niet bij de huidige keuze
  const [result, setResult] = useState<{ key: string; ranking: RankEntry[] } | null>(null)
  const key = `${metric}:${period}`
  const loading = result?.key !== key
  const ranking = result?.ranking ?? []

  useEffect(() => {
    let cancelled = false
    rank(metric, period).then(r => { if (!cancelled) setResult({ key: `${metric}:${period}`, ranking: r }) })
    return () => { cancelled = true }
  }, [metric, period])

  const unit = METRIC_LABEL[metric].unit
  const subLabel = METRIC_LABEL[metric].sub(period)
  const eyebrow = period === 'week' ? 'Deze week' : 'All-time'
  const fmt = (n: number) => (metric === 'volume' ? volume(n).value : nl(n))
  const fmtUnit = (n: number) => (metric === 'volume' ? volume(n).unit : unit)

  // top-3 podium, ordered [silver, gold, bronze] so #1 sits in the center
  const podium = [ranking[1], ranking[0], ranking[2]]

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow={eyebrow} title="Ranglijst" />

      {/* periode + lijstje */}
      <div className="anim-up d1" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
        <div className="seg" role="tablist" aria-label="Periode">
          <button role="tab" aria-selected={period === 'week'} className={period === 'week' ? 'on' : ''} onClick={() => setPeriod('week')}>Deze week</button>
          <button role="tab" aria-selected={period === 'all'} className={period === 'all' ? 'on' : ''} onClick={() => setPeriod('all')}>Altijd</button>
        </div>
        <div style={{ display: 'flex', gap: 'var(--s-2)' }}>
          {(['volume', 'visits', 'bench'] as Metric[]).map(m => (
            <button key={m} className={'chip' + (metric === m ? ' on' : '')} onClick={() => setMetric(m)}>{METRIC_LABEL[m].tab}</button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="stack" style={{ '--stack': '8px' } as CSSProperties}>
          <div className="skel" style={{ height: 150 }} />
          {[0, 1, 2].map(i => <div key={i} className="skel" style={{ height: 64 }} />)}
        </div>
      ) : ranking.length === 0 ? (
        <div className="card anim-up" style={{ padding: 0 }}>
          <EmptyState
            icon="trophy"
            title="Nog niemand op de ranglijst"
            text={metric === 'bench' && period === 'all'
              ? 'Log een PR-poging bij bench press om hier te verschijnen.'
              : period === 'week' ? 'Deze week is er nog niet getraind. Wie begint?' : 'Zodra jij of je vrienden trainen, verschijnt hier de stand.'}
          />
        </div>
      ) : (
        <>
          {/* podium met medailles */}
          <div className="podium anim-up d1">
            {podium.map((p, i) => {
              const place = i === 0 ? 2 : i === 1 ? 1 : 3
              const medal = ['gold', 'silver', 'bronze'][place - 1]
              // lege plek: zelfde vorm, maar als stippellijn — dan blijft het podium heel
              if (!p) return (
                <div key={i} className={`podium-col p${place} empty`}>
                  <div className="podium-avatar"><span>?</span></div>
                  <p className="podium-name">Nog vrij</p>
                  <p className="num podium-score">–</p>
                  <div className="podium-block"><span>{place}</span></div>
                </div>
              )
              const me = p.name === currentUser
              return (
                <div key={p.name} className={`podium-col p${place}`}>
                  <div className="podium-avatar" style={{ borderColor: `var(--${medal})` }}>
                    <span>{p.name[0]}</span>
                    <i className={`medal ${medal}`}>{place}</i>
                  </div>
                  <p className="podium-name">{me ? 'Jij' : p.name}</p>
                  <p className="num podium-score">{fmt(p.score)}<span>{fmtUnit(p.score)}</span></p>
                  <div className={`podium-block ${medal}`}><span>{place}</span></div>
                </div>
              )
            })}
          </div>

          {/* jouw positie */}
          {currentUser && (() => {
            const idx = ranking.findIndex(r => r.name === currentUser)
            if (idx < 0) return (
              <div className="card anim-up d2 row" style={{ padding: '12px 15px' }}>
                <span className="row-meta" style={{ marginTop: 0 }}>Je staat er nog niet in. {period === 'week' ? 'Train deze week om mee te doen.' : 'Train om mee te doen.'}</span>
              </div>
            )
            const mine = ranking[idx]
            const other = idx === 0 ? ranking[1] : ranking[idx - 1]
            const gap = other ? Math.abs(mine.score - other.score) : 0
            const gapTxt = `${fmt(gap)} ${fmtUnit(gap)}`
            return (
              <div className="card anim-up d2 row my-rank" style={{ padding: '12px 15px' }}>
                <span className="num my-rank-place">{idx + 1}<small>e</small></span>
                <div className="row-main">
                  <p className="row-title" style={{ fontSize: 14.5 }}>
                    {idx === 0 ? (other ? `Je staat bovenaan` : 'Je staat bovenaan') : `Je staat ${idx + 1}e`}
                  </p>
                  <p className="row-meta">
                    {!other ? 'Nog niemand om in te halen' : idx === 0 ? `${gapTxt} voor ${other.name}` : gap === 0 ? `Gelijk met ${other.name}` : `${gapTxt} achter ${other.name}`}
                  </p>
                </div>
              </div>
            )
          })()}

          {/* full ranked list */}
          {/* plek 4 en verder — de top 3 staat al op het podium */}
          {ranking.length > 3 && (
            <div className="card list anim-up d2">
              {ranking.slice(3).map((p, i) => {
                const me = p.name === currentUser
                return (
                  <div key={p.name} className="list-row" style={{ cursor: 'default', ...(me ? { background: 'var(--accent-soft)' } : {}) }}>
                    <span className="num" style={{ width: 22, fontSize: 17, color: 'var(--text-3)', textAlign: 'center' }}>{i + 4}</span>
                    <div className="avatar" style={{ width: 36, height: 36, fontSize: 15 }}>{p.name[0]}</div>
                    <div className="row-main">
                      <p className="row-title">{p.name}{me && <span className="tag accent" style={{ marginLeft: 8 }}>Jij</span>}</p>
                      <p className="row-meta">{subLabel}</p>
                    </div>
                    <p className="num" style={{ fontSize: 20 }}>{fmt(p.score)}<span style={{ fontSize: 11, color: 'var(--text-3)' }}>{fmtUnit(p.score)}</span></p>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
