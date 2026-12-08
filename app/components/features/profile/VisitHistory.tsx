'use client'
import React, { useState, useEffect } from 'react'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { logVolume } from '@/lib/stats'
import type { SetData } from '@/app/types'
import { todayLocal, toLocalDateString } from '@/lib/date'
import { Icon, Eyebrow, SubBack, EmptyState } from '@/app/components/ui/titan'

interface VisitHistoryProps {
  onDayClick: (date: string) => void
  currentUser: string
  onBack: () => void
}

const WEEKS = 14
const NL_MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']

/** Monday (local) of the week containing `d`. */
function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dow = x.getDay() // 0 = Sun
  const offset = dow === 0 ? 6 : dow - 1
  x.setDate(x.getDate() - offset)
  return x
}

export default function VisitHistory({ onDayClick, currentUser, onBack }: VisitHistoryProps) {
  const [visits, setVisits] = useState<string[]>([])
  const [prDays, setPrDays] = useState<string[]>([])
  const [volumes, setVolumes] = useState<Map<string, number>>(new Map())

  useEffect(() => {
    const fetchHistory = async () => {
      // paged fetch — chronological, past the 1000-row cap
      const data = await fetchAllLogs<{ datum: string; oefening_naam: string; sets_data: SetData[] | null }>(
        currentUser,
        'datum, oefening_naam, sets_data'
      )

      if (data) {
        const uniqueVisits = new Set<string>()
        const prDates = new Set<string>()
        const exerciseRecords: { [key: string]: number } = {}

        const vol = new Map<string, number>()
        data.forEach(log => {
          uniqueVisits.add(log.datum)
          vol.set(log.datum, (vol.get(log.datum) ?? 0) + logVolume({ sets_data: log.sets_data ?? [] }))
          let sessionMax = 0
          if (Array.isArray(log.sets_data)) {
            log.sets_data.forEach((s: SetData) => {
              if (s.type === 'warmup' || s.type === 'opwarmset' || s.status === 'failed') return
              const g = parseFloat(String(s.gewicht)) || 0
              if (g > sessionMax) sessionMax = g
            })
          }
          const key = nameKey(log.oefening_naam)
          const currentRecord = exerciseRecords[key] || 0
          if (sessionMax > currentRecord) {
            exerciseRecords[key] = sessionMax
            if (currentRecord > 0) prDates.add(log.datum)
          }
        })
        setVisits(Array.from(uniqueVisits))
        setPrDays(Array.from(prDates))
        setVolumes(vol)
      }
    }
    fetchHistory()
  }, [currentUser])

  const visitSet = new Set(visits)
  const prSet = new Set(prDays)
  const today = todayLocal()

  // ── Heatmap: last WEEKS weeks (Mon→Sun columns), real workout days lit ──
  const thisWeekStart = startOfWeek(new Date())
  // intensiteit: dagen in dit venster verdeeld in drie gelijke groepen (licht / middel / zwaar)
  type Cell = { date: string; trained: boolean; isToday: boolean; level: number; pr: boolean }
  const heat: Cell[][] = []
  for (let w = WEEKS - 1; w >= 0; w--) {
    const weekStart = new Date(thisWeekStart)
    weekStart.setDate(weekStart.getDate() - w * 7)
    const days: Cell[] = []
    for (let d = 0; d < 7; d++) {
      const cell = new Date(weekStart)
      cell.setDate(cell.getDate() + d)
      const date = toLocalDateString(cell)
      days.push({ date, trained: visitSet.has(date), isToday: date === today, level: 0, pr: prSet.has(date) })
    }
    heat.push(days)
  }
  const trainedVols = heat.flat().filter(c => c.trained).map(c => volumes.get(c.date) ?? 0).sort((a, b) => a - b)
  const cut = (q: number) => trainedVols[Math.min(trainedVols.length - 1, Math.floor(trainedVols.length * q))] ?? 0
  const [t1, t2] = [cut(1 / 3), cut(2 / 3)]
  for (const c of heat.flat()) {
    if (!c.trained) continue
    const v = volumes.get(c.date) ?? 0
    c.level = trainedVols.length < 3 ? 3 : v <= t1 ? 1 : v <= t2 ? 2 : 3
  }

  // ── Streak: consecutive weeks (ending this week) with ≥1 workout ──
  let weekStreak = 0
  for (let i = heat.length - 1; i >= 0; i--) {
    if (heat[i].some(c => c.trained)) weekStreak++
    else break
  }

  // ── Visit list: most-recent first ──
  const sortedVisits = [...visits].sort((a, b) => (a < b ? 1 : -1))

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />

      <div className="anim-up" style={{ padding: '2px 4px 4px' }}>
        <p className="eyebrow" style={{ marginBottom: 5 }}>Geschiedenis &amp; trends</p>
        <h1 className="h1">Kalender</h1>
      </div>

      {/* ── Consistency heatmap (real workout days) ── */}
      <div className="card anim-up d1">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <Eyebrow icon="calendar">{WEEKS} weken</Eyebrow>
          {weekStreak > 0 && (
            <span className="tag gold" style={{ gap: 4 }}>
              <Icon name="flame" size={11} stroke={2} /> {weekStreak} {weekStreak === 1 ? 'week' : 'weken'} streak
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 5 }}>
          {heat.map((wk, wi) => (
            <div key={wi} style={{ display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
              {wk.map((cell, di) => (
                <div
                  key={di}
                  className={'cell' + (cell.level ? ` l${cell.level}` : '') + (cell.pr ? ' pr' : '') + (cell.isToday ? ' today' : '')}
                  title={cell.trained ? `${cell.date} · ${Math.round(volumes.get(cell.date) ?? 0)} kg${cell.pr ? ' · PR' : ''}` : cell.date}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="heat-legend">
          <span>Licht</span><i className="cell l1" /><i className="cell l2" /><i className="cell l3" /><span>Zwaar</span>
          <i className="cell l2 pr" style={{ marginLeft: 'auto' }} /><span>PR</span>
        </div>
      </div>

      {/* ── Visit history list (real dates + trained / PR) ── */}
      <div className="anim-up d2">
        <div style={{ padding: '0 4px 12px' }}>
          <Eyebrow icon="trophy">Sessie geschiedenis</Eyebrow>
        </div>
        {sortedVisits.length === 0 ? (
          <div className="card">
            <EmptyState icon="calendar" title="Nog geen sessies"
              text="Elke dag dat je traint kleurt hier een vakje. Hoe zwaarder, hoe feller." />
          </div>
        ) : (
          <div className="stack" style={{ '--stack': '10px' } as React.CSSProperties}>
            {sortedVisits.map(date => {
              const dayNum = date.slice(8, 10)
              const monthIdx = parseInt(date.slice(5, 7), 10) - 1
              const monthLabel = NL_MONTHS[monthIdx] ?? ''
              const isPR = prSet.has(date)
              const isToday = date === today
              return (
                <div
                  key={date}
                  className="card tap"
                  onClick={() => onDayClick(date)}
                  style={{ padding: 15, display: 'flex', alignItems: 'center', gap: 13 }}
                >
                  <div style={{
                    width: 44, height: 44, borderRadius: 12, background: 'var(--surface-2)',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}>
                    <span className="num" style={{ fontSize: 18, lineHeight: 1 }}>{dayNum}</span>
                    <span className="stat-label" style={{ fontSize: 8 }}>{monthLabel}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontWeight: 600, fontSize: 14.5 }}>
                      {isToday ? 'Vandaag getraind' : 'Getraind'}
                    </p>
                    <p className="sub" style={{ color: isPR ? 'var(--gold-text)' : 'var(--text-3)', marginTop: 2 }}>
                      {isPR ? 'Persoonlijk record' : 'Sessie gelogd'}
                    </p>
                  </div>
                  {isPR && <Icon name="trophy" size={16} color="var(--gold-text)" />}
                  <Icon name="chevR" size={16} color="var(--text-3)" />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
