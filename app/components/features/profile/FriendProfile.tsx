'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { SubBack, SectionHead, EmptyState, IconBadge } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'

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
        items: byDate.get(datum)!.slice(0, 4).map(x => `${x.naam} · ${nl(x.w)} kg × ${x.r}`),
      }))
      setSummary({ sessions: days.size, prs, recent })
      setState('ready')
    }
    load()
    return () => { cancelled = true }
  }, [username])

  const last = summary?.recent[0]?.datum

  return (
    <div className="page stack">
      <SubBack label="Vrienden" onBack={onBack} />

      {/* identiteit + kerncijfers, zelfde opbouw als je eigen profiel */}
      <div className="card anim-up">
        <div className="row" style={{ gap: 14 }}>
          <div className="avatar" style={{ width: 56, height: 56, fontSize: 24, background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-text)' }}>
            {username[0]?.toUpperCase() || '?'}
          </div>
          <div className="row-main">
            <p className="eyebrow">Vriend</p>
            <h1 className="title-card" style={{ marginTop: 3 }}>{username}</h1>
          </div>
        </div>
        {state === 'ready' && summary && (
          <div className="hero-stats">
            <div><span className="num">{summary.sessions}</span><span className="stat-label">{summary.sessions === 1 ? 'Dag' : 'Dagen'}</span></div>
            <div><span className="num">{summary.prs.length}</span><span className="stat-label">{summary.prs.length === 1 ? 'Oefening' : 'Oefeningen'}</span></div>
            <div><span className="num">{last ? fmt(last) : '—'}</span><span className="stat-label">Laatst</span></div>
          </div>
        )}
      </div>

      {state === 'loading' && (
        <div className="stack" style={{ '--stack': '10px' } as React.CSSProperties}>
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skel" style={{ height: 90 }} />)}
        </div>
      )}

      {state === 'private' && (
        <div className="card anim-up" style={{ padding: 0 }}>
          <EmptyState icon="lock" title="Dit profiel is privé" text={`${username} heeft de trainingen verborgen.`} />
        </div>
      )}

      {state === 'ready' && summary && (
        <>
          <div className="anim-up d1">
            <div style={{ paddingBottom: 'var(--s-2)' }}>
              <SectionHead icon="trophy" meta={summary.prs.length || undefined}>Beste lifts</SectionHead>
            </div>
            {summary.prs.length === 0 ? (
              <div className="card" style={{ padding: 0 }}>
                <EmptyState icon="trophy" title="Nog geen records" text={`Zodra ${username} traint, verschijnen hier de zwaarste lifts.`} />
              </div>
            ) : (
              <div className="card list">
                {summary.prs.map((pr, i) => (
                  <div key={i} className="list-row" style={{ cursor: 'default' }}>
                    <IconBadge icon={i === 0 ? 'trophy' : 'dumbbell'} tone={i === 0 ? 'gold' : 'neutral'} size="sm" />
                    <div className="row-main"><p className="row-title" style={{ fontSize: 14.5 }}>{pr.naam}</p></div>
                    <p className="num" style={{ fontSize: 18, flexShrink: 0, color: i === 0 ? 'var(--gold-text)' : 'var(--text)' }}>
                      {nl(pr.w)}<span style={{ fontSize: 11, color: 'var(--text-3)' }}>kg × {pr.r}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="anim-up d2">
            <div style={{ paddingBottom: 'var(--s-2)' }}>
              <SectionHead icon="calendar">Recente sessies</SectionHead>
            </div>
            {summary.recent.length === 0 ? (
              <div className="card" style={{ padding: 0 }}>
                <EmptyState icon="calendar" title="Nog geen trainingen" />
              </div>
            ) : (
              <div className="card list">
                {summary.recent.map(s => {
                  const [d, m] = fmt(s.datum).split(' ')
                  return (
                    <div key={s.datum} className="list-row" style={{ cursor: 'default', alignItems: 'flex-start' }}>
                      <div className="date-chip"><span className="num">{d}</span><span>{m}</span></div>
                      <div className="row-main">
                        {s.items.map((it, j) => (
                          <p key={j} className={j === 0 ? 'row-title' : 'row-meta'} style={j === 0 ? { fontSize: 14.5 } : undefined}>{it}</p>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
