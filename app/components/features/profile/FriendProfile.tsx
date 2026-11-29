'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { Icon, SubBack } from '@/app/components/ui/titan'

interface FLog {
  oefening_naam: string
  datum: string
  sets_data: { gewicht?: number | string; reps?: number | string; type?: string; status?: string }[] | null
}

const MONTHS_NL = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
const fmt = (iso: string) => { const p = iso.split('-'); return p.length === 3 ? `${parseInt(p[2], 10)} ${MONTHS_NL[parseInt(p[1], 10) - 1] ?? ''}` : iso }
const isWarm = (t?: string) => t === 'warmup' || t === 'opwarmset'

interface Summary {
  sessions: number
  prs: { naam: string; w: number; r: number }[]
  recent: { datum: string; items: string[] }[]
}

export default function FriendProfile({ username, onBack }: { username: string; onBack: () => void }) {
  const [state, setState] = useState<'loading' | 'private' | 'ready'>('loading')
  const [summary, setSummary] = useState<Summary | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const { data: bio } = await supabase.from('user_bio').select('is_private').eq('username', username).maybeSingle()
      if (cancelled) return
      if (bio?.is_private) { setState('private'); return }

      const logs = await fetchAllLogs<FLog>(username, 'oefening_naam, datum, sets_data')
      if (cancelled) return

      const days = new Set<string>()
      const byEx = new Map<string, { naam: string; w: number; r: number }>()
      const byDate = new Map<string, { naam: string; w: number; r: number }[]>()

      for (const log of logs) {
        if (!Array.isArray(log.sets_data)) continue
        days.add(log.datum)
        let top = 0, reps = 0
        for (const s of log.sets_data) {
          if (isWarm(s.type) || s.status === 'failed' || s.status === 'fail') continue
          const w = Number(s.gewicht) || 0
          if (w > top) { top = w; reps = Number(s.reps) || 0 }
        }
        if (top <= 0) continue
        const key = nameKey(log.oefening_naam)
        const cur = byEx.get(key)
        if (!cur || top > cur.w) byEx.set(key, { naam: log.oefening_naam, w: top, r: reps })
        if (!byDate.has(log.datum)) byDate.set(log.datum, [])
        byDate.get(log.datum)!.push({ naam: log.oefening_naam, w: top, r: reps })
      }

      const prs = [...byEx.values()].sort((a, b) => b.w - a.w).slice(0, 6)
      const recent = [...byDate.keys()].sort((a, b) => b.localeCompare(a)).slice(0, 5).map(datum => ({
        datum,
        items: byDate.get(datum)!.slice(0, 4).map(x => `${x.naam} ${x.w}kg×${x.r}`),
      }))
      setSummary({ sessions: days.size, prs, recent })
      setState('ready')
    }
    load()
    return () => { cancelled = true }
  }, [username])

  return (
    <div className="page stack">
      <SubBack label="Vrienden" onBack={onBack} />

      <div className="anim-up" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '4px 4px 8px' }}>
        <div className="avatar" style={{ width: 58, height: 58, fontSize: 26, background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-2)' }}>
          {username[0]?.toUpperCase() || '?'}
        </div>
        <div>
          <h1 className="h1" style={{ fontSize: 26 }}>{username}</h1>
          {state === 'ready' && summary && (
            <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>{summary.sessions} trainingsdagen</p>
          )}
        </div>
      </div>

      {state === 'loading' && (
        <div className="stack" style={{ '--stack': '10px' } as React.CSSProperties}>
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skel" style={{ height: 90 }} />)}
        </div>
      )}

      {state === 'private' && (
        <div className="card anim-up" style={{ textAlign: 'center', padding: '40px 24px' }}>
          <div style={{ width: 60, height: 60, borderRadius: 18, margin: '0 auto 14px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
            <Icon name="logout" size={26} color="var(--text-3)" />
          </div>
          <h2 className="h2" style={{ marginBottom: 6 }}>Dit profiel is privé 🔒</h2>
          <p className="sub" style={{ color: 'var(--text-3)' }}>{username} heeft het profiel verborgen.</p>
        </div>
      )}

      {state === 'ready' && summary && (
        <>
          {summary.prs.length > 0 && (
            <div className="card anim-up d1">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Icon name="trophy" size={15} color="var(--gold-text)" />
                <span className="eyebrow" style={{ color: 'var(--gold-text)' }}>Top records</span>
              </div>
              <div className="stack" style={{ '--stack': '8px' } as React.CSSProperties}>
                {summary.prs.map((pr, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <span className="sub" style={{ color: 'var(--text)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pr.naam}</span>
                    <span className="num gold" style={{ fontSize: 15, flexShrink: 0 }}>{pr.w}kg × {pr.r}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="anim-up d2">
            <div style={{ padding: '4px 4px 10px' }}><span className="eyebrow">Recente sessies</span></div>
            {summary.recent.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: 24 }}>
                <p className="sub" style={{ color: 'var(--text-3)' }}>Nog geen trainingen gelogd.</p>
              </div>
            ) : (
              <div className="stack" style={{ '--stack': '9px' } as React.CSSProperties}>
                {summary.recent.map(s => (
                  <div key={s.datum} className="card" style={{ padding: 14 }}>
                    <p className="num" style={{ fontSize: 13, color: 'var(--accent-2)', marginBottom: 6 }}>{fmt(s.datum)}</p>
                    <p className="sub" style={{ color: 'var(--text-2)', lineHeight: 1.5 }}>{s.items.join(' · ')}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
