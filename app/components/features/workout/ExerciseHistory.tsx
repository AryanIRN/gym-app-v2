'use client'
import { useEffect, useState } from 'react'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { SetData } from '@/app/types'
import { Icon, Eyebrow, Delta } from '@/app/components/ui/titan'

interface Props {
  currentUser: string
  exerciseName: string
  selectedDate: string
}

interface SessionTop {
  datum: string
  gewicht: number
  reps: number
}

interface RecentRow {
  datum: string
  sets_data: SetData[] | null
}

function topWorkSet(sets: SetData[] | null): { gewicht: number; reps: number } {
  let best = { gewicht: 0, reps: 0 }
  for (const s of sets || []) {
    if (s.type === 'warmup' || s.type === 'opwarmset' || s.status === 'failed') continue
    const g = parseFloat(String(s.gewicht)) || 0
    if (g > best.gewicht) best = { gewicht: g, reps: parseFloat(String(s.reps)) || 0 }
  }
  return best
}

function formatDate(d: string) {
  const parts = d.split('-')
  if (parts.length !== 3) return d
  return `${parts[2]}/${parts[1]}`
}

export default function ExerciseHistory({ currentUser, exerciseName, selectedDate }: Props) {
  const { fetchRecentSessions } = useWorkoutData(currentUser)
  const [sessions, setSessions] = useState<SessionTop[]>([])

  useEffect(() => {
    if (!exerciseName || exerciseName.length < 3) {
      setSessions([])
      return
    }
    fetchRecentSessions(exerciseName, selectedDate, 5).then((rows: RecentRow[]) => {
      const mapped = rows
        .map(r => ({ datum: r.datum, ...topWorkSet(r.sets_data) }))
        .filter(r => r.gewicht > 0)
      setSessions(mapped)
    })
  }, [exerciseName, selectedDate, fetchRecentSessions])

  if (sessions.length < 2) return null

  // Order chronologically (oldest first) so PR detection reads as a running max.
  const chrono = [...sessions].reverse()
  const newest = chrono[chrono.length - 1]
  const second = chrono[chrono.length - 2]
  // kg gained vs the previous session — drives the <Delta> trend primitive.
  const deltaKg = Math.round((newest.gewicht - second.gewicht) * 10) / 10

  // A session is a PR when its top set beats every earlier session's top set.
  const isPR = chrono.map((s, i) => {
    const earlierMax = Math.max(0, ...chrono.slice(0, i).map(p => p.gewicht))
    return earlierMax > 0 && s.gewicht > earlierMax
  })

  // Most-recent first for the list (newest session reads at the top).
  const rows = chrono
    .map((s, i) => ({ ...s, isPR: isPR[i], isLatest: i === chrono.length - 1 }))
    .reverse()

  return (
    <div className="card" style={{ padding: 15 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Eyebrow icon="trendUp">Laatste sessies</Eyebrow>
        <Delta value={deltaKg} suffix="kg" />
      </div>

      <div className="stack" style={{ ['--stack' as string]: '8px' }}>
        {rows.map((s, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              className="num muted"
              style={{ fontSize: 12, width: 42, flexShrink: 0, color: 'var(--text-3)' }}
            >
              {formatDate(s.datum)}
            </span>

            <div style={{ flex: 1, height: 1, background: 'var(--line)' }} />

            {s.isPR && <Icon name="trophy" size={14} color="var(--gold)" />}

            <span
              style={{
                fontSize: 13,
                whiteSpace: 'nowrap',
                color: s.isPR ? 'var(--gold)' : s.isLatest ? 'var(--text)' : 'var(--text-2)',
              }}
            >
              <span className="num">{s.gewicht}</span>
              <span style={{ color: 'var(--text-3)' }}>kg</span>
              {' × '}
              <span className="num">{s.reps}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
