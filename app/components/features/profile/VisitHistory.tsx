'use client'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { bestOf, mergeBest, newRecord, NO_BEST, type Best } from '@/lib/records'
import { weekStreak } from '@/lib/streak'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { logVolume, workSets } from '@/lib/stats'
import type { SetData } from '@/app/types'
import { todayLocal } from '@/lib/date'
import { minutesByDay, type TimedSession } from '@/lib/trainingTime'
import { monthGrid, shiftMonth } from '@/lib/calendar'
import { nl, volume } from '@/lib/format'
import { Icon, SubBack, EmptyState } from '@/app/components/ui/titan'

interface VisitHistoryProps {
  onDayClick: (date: string) => void
  currentUser: string
  onBack: () => void
}

interface DayInfo { volume: number; sets: number; exercises: number; prs: string[]; groups: string[]; minutes: number }
interface HistoryLog { datum: string; created_at: string | null; oefening_naam: string; categorie: string | null; sets_data: SetData[] | null }

const LETTERS = ['M', 'D', 'W', 'D', 'V', 'Z', 'Z']
const monthName = (m: string) => new Date(m + '-15T12:00:00').toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })
const weekday = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'short' })

/** Alles per dag: wat je trainde, hoeveel, hoe lang en welke records erbij kwamen. */
function perDay(logs: HistoryLog[], sessions: TimedSession[]): Map<string, DayInfo> {
  const best = new Map<string, Best>()
  type Acc = DayInfo & { count: Map<string, number>; names: Set<string> }
  const days = new Map<string, Acc>()
  for (const log of logs) { // oud → nieuw
    const d: Acc = days.get(log.datum) ?? { volume: 0, sets: 0, exercises: 0, prs: [], groups: [], minutes: 0, count: new Map(), names: new Set() }
    days.set(log.datum, d)
    const sets = workSets(log.sets_data ?? []).length
    d.volume += logVolume({ sets_data: log.sets_data ?? [] })
    d.sets += sets
    const key = nameKey(log.oefening_naam)
    d.names.add(key)
    const group = log.categorie || 'Overig'
    d.count.set(group, (d.count.get(group) ?? 0) + sets)
    const prev = best.get(key) ?? NO_BEST
    const now = bestOf(log.sets_data)
    if (newRecord(prev, now) && !d.prs.includes(log.oefening_naam)) d.prs.push(log.oefening_naam)
    best.set(key, mergeBest(prev, now))
  }
  const minutes = minutesByDay(sessions, logs)
  for (const [date, d] of days) {
    d.exercises = d.names.size
    d.groups = [...d.count].sort((a, b) => b[1] - a[1]).map(([g]) => g)
    d.minutes = minutes.get(date) ?? 0
  }
  return days
}

export default function VisitHistory({ onDayClick, currentUser, onBack }: VisitHistoryProps) {
  const [days, setDays] = useState<Map<string, DayInfo> | null>(null)
  const today = todayLocal()
  const thisMonth = today.slice(0, 7)
  const [month, setMonth] = useState(thisMonth)

  useEffect(() => {
    let live = true
    Promise.all([
      // paged fetch — chronological, past the 1000-row cap
      fetchAllLogs<HistoryLog>(currentUser, 'datum, created_at, oefening_naam, categorie, sets_data'),
      supabase.from('workout_sessions').select('datum, duration_sec').eq('username', currentUser).limit(1000),
    ]).then(([logs, { data }]) => { if (live) setDays(perDay(logs, data ?? [])) })
    return () => { live = false }
  }, [currentUser])

  // licht / middel / zwaar: al je trainingen in drie gelijke groepen
  const level = useMemo(() => {
    const vols = [...(days?.values() ?? [])].map(d => d.volume).sort((a, b) => a - b)
    const cut = (q: number) => vols[Math.floor(vols.length * q)] ?? 0
    const [t1, t2] = [cut(1 / 3), cut(2 / 3)]
    return (v: number) => (vols.length < 3 ? 3 : v <= t1 ? 1 : v <= t2 ? 2 : 3)
  }, [days])

  const all = [...(days?.keys() ?? [])].sort()
  const first = all[0]?.slice(0, 7) ?? thisMonth
  const last = [thisMonth, all[all.length - 1]?.slice(0, 7) ?? thisMonth].sort()[1]
  const streak = weekStreak(all)
  const inMonth = all.filter(d => d.startsWith(month)).reverse()
  const sum = inMonth.reduce((s, d) => { const i = days!.get(d)!; return { volume: s.volume + i.volume, minutes: s.minutes + i.minutes, prs: s.prs + i.prs.length } }, { volume: 0, minutes: 0, prs: 0 })
  const vol = volume(sum.volume)

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />

      <div className="anim-up" style={{ padding: '2px 4px 4px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
        <h1 className="h1">Kalender</h1>
        {streak > 0 && (
          <span className="tag gold" style={{ gap: 4, marginBottom: 4 }}>
            <Icon name="flame" size={11} stroke={2} /> {streak} {streak === 1 ? 'week' : 'weken'} op rij
          </span>
        )}
      </div>

      <div className="card anim-up d1">
        <div className="cal-head">
          <button type="button" className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} disabled={month <= first} aria-label="Vorige maand"><Icon name="chevL" size={17} /></button>
          <h2 aria-live="polite">{monthName(month)}</h2>
          <button type="button" className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= last} aria-label="Volgende maand"><Icon name="chevR" size={17} /></button>
        </div>
        <div className="cal-grid" aria-hidden="true">{LETTERS.map((l, i) => <span key={i} className="cal-letter">{l}</span>)}</div>
        <div className="cal-grid">
          {monthGrid(month).map((d, i) => {
            if (!d) return <span key={'x' + i} />
            const info = days?.get(d)
            const cls = 'cal-day' + (info ? ` l${level(info.volume)}` : '') + (info?.prs.length ? ' pr' : '') + (d === today ? ' today' : '')
            return info
              ? <button key={d} type="button" className={cls} onClick={() => onDayClick(d)} aria-label={`${parseInt(d.slice(8), 10)} ${monthName(month)}: ${info.exercises} oefeningen${info.prs.length ? ', met record' : ''}`}>{parseInt(d.slice(8), 10)}</button>
              : <span key={d} className={cls}>{parseInt(d.slice(8), 10)}</span>
          })}
        </div>
        <div className="heat-legend">
          <span>Licht</span><i className="cell l1" /><i className="cell l2" /><i className="cell l3" /><span>Zwaar</span>
          <i className="cell pr" style={{ marginLeft: 'auto' }} /><span>Record</span>
        </div>
      </div>

      {days === null ? (
        <div className="card skel" style={{ height: 240 }} />
      ) : all.length === 0 ? (
        <div className="card anim-up d2">
          <EmptyState icon="calendar" title="Nog geen trainingen"
            text="Elke dag dat je traint kleurt hier een vakje. Hoe zwaarder, hoe feller." />
        </div>
      ) : inMonth.length === 0 ? (
        <div className="card anim-up d2"><EmptyState icon="calendar" title="Niet getraind deze maand" /></div>
      ) : (
        <>
          <div className="card anim-up d2 cal-sum">
            <div><span className="num">{inMonth.length}</span><span className="stat-label">{inMonth.length === 1 ? 'Dag' : 'Dagen'}</span></div>
            <div><span className="num">{vol.value}<small>{vol.unit}</small></span><span className="stat-label">Volume</span></div>
            {sum.minutes > 0 && <div><span className="num">{nl(sum.minutes / 60, 1)}<small>uur</small></span><span className="stat-label">Tijd</span></div>}
            <div><span className={'num' + (sum.prs ? ' gold' : '')}>{sum.prs}</span><span className="stat-label">{sum.prs === 1 ? 'Record' : 'Records'}</span></div>
          </div>
          <div className="card list anim-up d3">
            {inMonth.map(d => {
              const i = days.get(d)!
              const v = volume(i.volume)
              return (
                <button key={d} type="button" className="list-row" onClick={() => onDayClick(d)}>
                  <span className="cal-date"><span className="num">{parseInt(d.slice(8), 10)}</span><span className="stat-label">{weekday(d)}</span></span>
                  <span className="row-main">
                    <span className="row-title" style={{ display: 'block', fontSize: 14.5 }}>{i.groups.slice(0, 3).join(' · ')}</span>
                    <span className="row-meta" style={{ display: 'block' }}>
                      {[`${i.exercises} ${i.exercises === 1 ? 'oefening' : 'oefeningen'}`, i.volume > 0 && `${v.value} ${v.unit}`, i.minutes > 0 && `${i.minutes} min`].filter(Boolean).join(' · ')}
                    </span>
                    {i.prs.length > 0 && <span className="row-meta cal-pr"><Icon name="trophy" size={11} color="var(--gold-text)" /> {i.prs.slice(0, 2).join(', ')}{i.prs.length > 2 && ` +${i.prs.length - 2}`}</span>}
                  </span>
                  <Icon name="chevR" size={16} color="var(--text-3)" />
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
