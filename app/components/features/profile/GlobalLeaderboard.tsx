'use client'
import { useState, useEffect, type CSSProperties } from 'react'
import { ScreenTitle, SubBack, EmptyState } from '@/app/components/ui/titan'
import { rank, METRIC_LABEL, type Metric, type Period, type RankEntry } from '@/lib/leaderboard'


// allow the `--stack` CSS custom property in inline styles





interface GlobalLeaderboardProps {
  onBack: () => void
  currentUser?: string
}

const PODIUM_COLORS = ['var(--gold)', 'var(--silver)', 'var(--bronze)'] as const

export default function GlobalLeaderboard({ onBack, currentUser }: GlobalLeaderboardProps) {
  const [metric, setMetric] = useState<Metric>('volume')
  const [period, setPeriod] = useState<Period>('week')
  const [ranking, setRanking] = useState<RankEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    rank(metric, period).then(r => {
      if (!cancelled) { setRanking(r); setLoading(false) }
    })
    return () => { cancelled = true }
  }, [metric, period])

  const unit = METRIC_LABEL[metric].unit
  const subLabel = METRIC_LABEL[metric].sub(period)
  const eyebrow = period === 'week' ? 'Deze week' : 'All-time'
  const fmt = (n: number) => (metric === 'volume' && n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',') : String(n))
  const fmtUnit = (n: number) => (metric === 'volume' && n >= 1000 ? 't' : unit)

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
          {/* podium */}
          <div className="anim-up d1" style={{ display: 'flex', alignItems: 'flex-end', gap: 10, padding: '8px 0 4px' }}>
            {podium.map((p, i) => {
              if (!p) return <div key={i} style={{ flex: 1 }} />
              const place = i === 0 ? 2 : i === 1 ? 1 : 3
              const h = place === 1 ? 96 : place === 2 ? 74 : 60
              const col = PODIUM_COLORS[place - 1]
              return (
                <div key={p.name} style={{ flex: 1, textAlign: 'center' }}>
                  <div className="avatar" style={{
                    margin: '0 auto 8px',
                    width: place === 1 ? 50 : 42, height: place === 1 ? 50 : 42,
                    fontSize: place === 1 ? 20 : 16,
                    borderColor: col, color: col, background: 'var(--surface-2)',
                  }}>{p.name[0]}</div>
                  <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{p.name}{p.name === currentUser && <span className="tag accent" style={{ marginLeft: 6 }}>Jij</span>}</p>
                  <p className="num" style={{ fontSize: 16 }}>{fmt(p.score)}<span style={{ fontSize: 10, color: 'var(--text-3)' }}>{fmtUnit(p.score)}</span></p>
                  <div style={{
                    height: h, marginTop: 8, borderRadius: '10px 10px 0 0',
                    background: place === 1 ? 'linear-gradient(var(--gold-soft), transparent)' : 'var(--surface)',
                    border: '1px solid var(--line)', borderBottom: 'none',
                    display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 10,
                  }}>
                    <span className="num" style={{ fontSize: 24, color: col }}>{place}</span>
                  </div>
                </div>
              )
            })}
          </div>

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
