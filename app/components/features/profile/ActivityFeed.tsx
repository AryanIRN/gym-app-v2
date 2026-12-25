'use client'
import { useEffect, useState } from 'react'
import { Icon, ScreenTitle, SubBack, EmptyState } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { todayLocal } from '@/lib/date'
import { nl, volume } from '@/lib/format'
import {
  buildFeed, loadHighFives, giveHighFive, takeBackHighFive, markFeedSeen,
  type FeedEvent, type HighFiveInfo,
} from '@/lib/feed'

const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']

function dayLabel(datum: string): string {
  const today = todayLocal()
  const y = new Date(); y.setDate(y.getDate() - 1)
  const yest = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`
  if (datum === today) return 'Vandaag'
  if (datum === yest) return 'Gisteren'
  const [, m, d] = datum.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]}`
}

const tons = (kg: number) => { const v = volume(kg); return `${v.value} ${v.unit}` }

function names(list: string[]): string {
  if (list.length <= 1) return list[0] ?? ''
  if (list.length === 2) return `${list[0]} en ${list[1]}`
  return `${list[0]}, ${list[1]} en ${list.length - 2} anderen`
}

export default function ActivityFeed({ currentUser, onViewFriend, onBack }: {
  currentUser: string
  onViewFriend: (username: string) => void
  onBack: () => void
}) {
  const [events, setEvents] = useState<FeedEvent[] | null>(null)
  const [fives, setFives] = useState<Map<string, HighFiveInfo> | null>(new Map())
  const toast = useToast()

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const feed = await buildFeed(currentUser)
      if (cancelled) return
      setEvents(feed)
      const hf = await loadHighFives(currentUser, feed.map(e => e.key))
      if (!cancelled) setFives(hf)
      markFeedSeen()
    })()
    return () => { cancelled = true }
  }, [currentUser])

  const toggle = async (ev: FeedEvent) => {
    if (!fives) return
    const cur = fives.get(ev.key) ?? { count: 0, mine: false, from: [] }
    const next = new Map(fives)
    next.set(ev.key, { ...cur, mine: !cur.mine, count: cur.count + (cur.mine ? -1 : 1) })
    setFives(next) // optimistisch
    const ok = cur.mine ? await takeBackHighFive(currentUser, ev) : await giveHighFive(currentUser, ev)
    if (!ok) { setFives(fives); toast({ message: 'High-five lukte niet' }) }
  }

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow="Sociaal" title="Activiteit" />

      {events === null && (
        <div className="stack" style={{ '--stack': '10px' } as React.CSSProperties}>
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skel" style={{ height: 110 }} />)}
        </div>
      )}

      {events?.length === 0 && (
        <div className="card" style={{ padding: 0 }}>
          <EmptyState icon="user" title="Nog niets te zien" text="Hier verschijnen de trainingen en PR's van jou en je vrienden van de afgelopen drie weken." />
        </div>
      )}

      {events && events.length > 0 && (
        <div className="stack" style={{ '--stack': '10px' } as React.CSSProperties}>
          {events.map((ev, i) => {
            const mine = ev.user === currentUser
            const hf = fives?.get(ev.key)
            return (
              <article key={ev.key} className={`card feed-card anim-up d${Math.min(i + 1, 6)}`}>
                <button
                  className="row"
                  onClick={() => { if (!mine) onViewFriend(ev.user) }}
                  style={{ width: '100%', background: 'none', border: 'none', padding: 0, textAlign: 'left', fontFamily: 'var(--font-ui)', color: 'var(--text)', cursor: mine ? 'default' : 'pointer' }}
                >
                  <div className="avatar" style={{
                    width: 40, height: 40, fontSize: 17,
                    ...(mine ? {} : { background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-text)' }),
                  }}>{ev.user[0]?.toUpperCase()}</div>
                  <div className="row-main">
                    <p className="row-title" style={{ fontSize: 15 }}>{mine ? 'Jij' : ev.user} {ev.prs.length > 0 ? 'zette een PR' : 'trainde'}</p>
                    <p className="row-meta">
                      {dayLabel(ev.datum)} · {ev.exercises.length} {ev.exercises.length === 1 ? 'oefening' : 'oefeningen'}{ev.volume > 0 ? ` · ${tons(ev.volume)}` : ''}
                    </p>
                  </div>
                  {!mine && <Icon name="chevR" size={16} color="var(--text-3)" />}
                </button>

                {ev.prs.length > 0 && (
                  <div className="feed-prs">
                    {ev.prs.map(pr => (
                      <div key={pr.naam} className="row" style={{ gap: 'var(--s-2)' }}>
                        <Icon name="trophy" size={14} color="var(--gold-text)" />
                        <span className="row-title" style={{ fontSize: 14, flex: 1 }}>{pr.naam}</span>
                        <span className="num" style={{ fontSize: 16, color: 'var(--gold-text)' }}>{nl(pr.weight)}<span style={{ fontSize: 11 }}> {pr.unit}</span></span>
                        <span className="tag gold">+{nl(pr.weight - pr.prev, 1)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {ev.prs.length === 0 && (
                  <p className="row-meta" style={{ marginTop: 'var(--s-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {ev.exercises.join(' · ')}
                  </p>
                )}

                {fives && !(mine && !(hf && hf.from.length > 0)) && (
                  <div className="feed-foot">
                    {mine ? (
                      <span className="row-meta" style={{ marginTop: 0 }}>
                        <Icon name="hand" size={13} /> {names(hf?.from ?? [])} {hf?.from.length === 1 ? 'gaf' : 'gaven'} je een high-five
                      </span>
                    ) : (
                      <>
                        <button className={'hi5' + (hf?.mine ? ' on' : '')} onClick={() => toggle(ev)} aria-pressed={!!hf?.mine}>
                          <Icon name="hand" size={15} /> {hf?.mine ? 'High-five gegeven' : 'High-five'}
                        </button>
                        {hf && hf.count > 0 && <span className="row-meta" style={{ marginTop: 0 }}>{hf.count}</span>}
                      </>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
