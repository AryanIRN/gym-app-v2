'use client'
import { useEffect, useState } from 'react'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { splitNote } from '@/lib/intensity'
import { plateauOf, type PastSession, type Plateau } from '@/lib/advice'
import { shortDate, toLocalDateString, todayLocal } from '@/lib/date'
import { nl } from '@/lib/format'
import type { SetData } from '@/app/types'
import { Eyebrow, Icon } from '@/app/components/ui/titan'

interface Row { oefening_naam: string; datum: string; notitie: string | null; sets_data: SetData[] | null }

/** Oefeningen die al weken stilstaan, met één concreet idee per stuk. */
export default function PlateauCard({ currentUser, onOpen }: { currentUser: string; onOpen: (naam: string) => void }) {
  const [list, setList] = useState<Plateau[]>([])

  useEffect(() => {
    let live = true
    const from = new Date()
    from.setMonth(from.getMonth() - 12)
    fetchAllLogs<Row>(currentUser, 'oefening_naam, datum, notitie, sets_data', q => q.gte('datum', toLocalDateString(from))).then(logs => {
      if (!live) return
      const by = new Map<string, { naam: string; sessions: PastSession[] }>()
      for (const l of logs) {
        const e = by.get(nameKey(l.oefening_naam)) ?? { naam: l.oefening_naam, sessions: [] }
        e.sessions.push({ datum: l.datum, sets_data: l.sets_data, intensity: splitNote(l.notitie).intensity })
        by.set(nameKey(l.oefening_naam), e)
      }
      const today = todayLocal()
      setList([...by.values()].flatMap(e => plateauOf(e.naam, e.sessions, today) ?? []).sort((a, b) => b.sessions - a.sessions).slice(0, 3))
    })
    return () => { live = false }
  }, [currentUser])

  if (!list.length) return null
  return (
    <div className="card anim-up" style={{ padding: 0 }}>
      <div style={{ padding: 'var(--cardpad) var(--cardpad) 4px' }}><Eyebrow icon="target">Hier zit nog winst</Eyebrow></div>
      <div className="list">
        {list.map(p => (
          <button key={p.naam} type="button" className="list-row" onClick={() => onOpen(p.naam)}>
            <span className="row-main">
              <span className="row-title" style={{ display: 'block', fontSize: 14.5 }}>{p.naam}</span>
              <span className="row-meta" style={{ display: 'block' }}>Beste set {p.weeks} weken geleden: {nl(p.best.w)} kg × {nl(p.best.r)} ({shortDate(p.best.date, true)})</span>
              <span className="plateau-tip">{p.tip}</span>
            </span>
            <Icon name="chevR" size={16} color="var(--text-3)" />
          </button>
        ))}
      </div>
    </div>
  )
}
