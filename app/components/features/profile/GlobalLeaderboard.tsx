'use client'
import { useState, useEffect, type CSSProperties } from 'react'
import { supabase } from '@/lib/supabase'
import { ScreenTitle, SubBack, EmptyState } from '@/app/components/ui/titan'

type Tab = 'bench' | 'visits'

// allow the `--stack` CSS custom property in inline styles

interface RankEntry {
  name: string
  score: number
}

interface SetData {
  type?: string
  status?: string
  gewicht?: string | number
}

interface BenchLog {
  username: string
  datum: string
  sets_data: SetData[] | null
  notitie: string | null
}

interface VisitLog {
  username: string
  datum: string
}

interface GlobalLeaderboardProps {
  onBack: () => void
  currentUser?: string
}

const PODIUM_COLORS = ['var(--gold)', 'var(--silver)', 'var(--bronze)'] as const

export default function GlobalLeaderboard({ onBack, currentUser }: GlobalLeaderboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>('bench')
  const [ranking, setRanking] = useState<RankEntry[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)

      if (activeTab === 'bench') {
        const { data: logs } = await supabase
          .from('logs')
          .select('username, datum, sets_data, notitie')
          .ilike('oefening_naam', '%bench%')
          .order('datum', { ascending: true })

        if (logs) {
          const userMaxTracker: { [user: string]: number } = {}

          ;(logs as BenchLog[]).forEach(log => {
            // 1. Check of de sessie niet gefaald is
            const isFailed = log.notitie?.includes('[FAILED]') || log.notitie?.includes('mislukt')
            if (isFailed) return // Sla deze hele log over

            let sessionPR = 0
            // 2. Zoek alleen naar sets van het type 'pr'
            log.sets_data?.forEach((s: SetData) => {
              if (s.type === 'pr' && s.status !== 'failed') {
                const w = parseFloat(String(s.gewicht)) || 0
                if (w > sessionPR) sessionPR = w
              }
            })

            // 3. Alleen opslaan als er een echte PR poging is gevonden die niet 0 is
            if (sessionPR > 0) {
              // Update all-time record voor de ranking
              if (!userMaxTracker[log.username] || sessionPR > userMaxTracker[log.username]) {
                userMaxTracker[log.username] = sessionPR
              }
            }
          })

          // Filter users: alleen zij die minimaal 1 succesvolle PR attempt hebben
          const activeUsers = Object.keys(userMaxTracker).sort()

          const sortedRanking = activeUsers
            .map(user => ({ name: user, score: userMaxTracker[user] }))
            .sort((a, b) => b.score - a.score)

          setRanking(sortedRanking)
        }
      }
      else {
        // ... (Visits logica blijft hetzelfde)
        const { data: logs } = await supabase.from('logs').select('username, datum').order('datum', { ascending: true })
        if (logs) {
          const userVisits: { [key: string]: Set<string> } = {}
          ;(logs as VisitLog[]).forEach(log => {
            if (!userVisits[log.username]) userVisits[log.username] = new Set()
            userVisits[log.username].add(log.datum)
          })
          const sortedRanking = Object.entries(userVisits)
            .map(([name, dates]) => ({ name, score: dates.size }))
            .sort((a, b) => b.score - a.score)
          setRanking(sortedRanking)
        }
      }
      setLoading(false)
    }
    fetchData()
  }, [activeTab])

  const unit = activeTab === 'bench' ? 'kg' : 'd'
  const eyebrow = activeTab === 'bench' ? 'All-time · bench PR' : 'All-time · consistentie'
  const subLabel = activeTab === 'bench' ? 'beste bench PR' : 'trainingsdagen'

  // top-3 podium, ordered [silver, gold, bronze] so #1 sits in the center
  const podium = [ranking[1], ranking[0], ranking[2]]

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow={eyebrow} title="Ranglijst" />

      {/* metric toggle */}
      <div className="seg anim-up d1">
        <button className={activeTab === 'bench' ? 'on' : ''} onClick={() => setActiveTab('bench')}>
          Bench PR
        </button>
        <button className={activeTab === 'visits' ? 'on' : ''} onClick={() => setActiveTab('visits')}>
          Consistentie
        </button>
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
            text={activeTab === 'bench'
              ? 'Log een PR-poging bij bench press om hier te verschijnen.'
              : 'Zodra jij of je vrienden trainen, verschijnt hier de stand.'}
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
                  <p className="num" style={{ fontSize: 16 }}>{p.score}<span style={{ fontSize: 10, color: 'var(--text-3)' }}>{unit}</span></p>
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
                    <p className="num" style={{ fontSize: 20 }}>{p.score}<span style={{ fontSize: 11, color: 'var(--text-3)' }}>{unit}</span></p>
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
