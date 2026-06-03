'use client'
import { useEffect, useState } from 'react'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { SetData } from '@/app/types'
import { Icon, Eyebrow } from '@/app/components/ui/titan'

interface Props {
  currentUser: string
  exerciseName: string
  selectedDate: string
}

interface GhostRecord {
  sets_data: SetData[] | null
  notitie: string | null
  datum: string
}

const INTENSITY_TAGS: Record<string, { label: string; color: string }> = {
  EASY: { label: 'Makkelijk', color: 'var(--green)' },
  SOLID: { label: 'Goed', color: 'var(--gold)' },
  FAIL: { label: 'Tot falen', color: 'var(--red)' },
}

const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']

function formatDate(d: string) {
  const p = d.split('-')
  if (p.length !== 3) return d
  return `${parseInt(p[2], 10)} ${MONTHS[parseInt(p[1], 10) - 1] ?? ''}`
}

const isWarm = (s: SetData) => s.type === 'warmup' || s.type === 'opwarmset'

/**
 * "Vorige keer" — the FULL set breakdown of the most recent previous session for
 * this exercise, so you can see exactly what to match/beat (not just the top set).
 */
export default function ExerciseHistory({ currentUser, exerciseName, selectedDate }: Props) {
  const { fetchGhostRecord } = useWorkoutData(currentUser)
  const [ghost, setGhost] = useState<GhostRecord | null>(null)

  useEffect(() => {
    if (!exerciseName || exerciseName.length < 3) { setGhost(null); return }
    fetchGhostRecord(exerciseName, selectedDate).then(r => setGhost((r as GhostRecord) || null))
  }, [exerciseName, selectedDate, fetchGhostRecord])

  const sets = (ghost?.sets_data || []).filter(s => {
    const g = parseFloat(String(s.gewicht)) || 0
    const r = parseFloat(String(s.reps)) || 0
    return g > 0 || r > 0
  })
  if (!ghost || sets.length === 0) return null

  const note = ghost.notitie || ''
  const tagKey = ['EASY', 'SOLID', 'FAIL'].find(t => note.includes(`[${t}]`))
  const tag = tagKey ? INTENSITY_TAGS[tagKey] : null
  const cleanNote = note.replace(/\[(EASY|SOLID|FAIL|FAILED|WORK|WAR_ROOM|SUCCESS)\]/g, '').trim()

  return (
    <div className="card flat" style={{ padding: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 11 }}>
        <Eyebrow icon="clock">Vorige keer</Eyebrow>
        <span className="num" style={{ fontSize: 12, color: 'var(--text-3)' }}>{formatDate(ghost.datum)}</span>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
        {sets.map((s, i) => {
          const warm = isWarm(s)
          const pr = s.type === 'pr'
          const failed = s.status === 'failed'
          return (
            <div
              key={i}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 5,
                padding: '6px 11px', borderRadius: 999,
                background: warm ? 'var(--gold-soft)' : 'var(--surface-2)',
                border: '1px solid ' + (warm ? 'rgba(245,180,60,0.25)' : 'var(--line)'),
              }}
            >
              {warm && <Icon name="flame" size={11} color="var(--gold)" />}
              {pr && <Icon name="trophy" size={11} color={failed ? 'var(--red)' : 'var(--gold)'} />}
              <span className="num" style={{ fontSize: 13.5, color: warm ? 'var(--gold)' : 'var(--text)' }}>{s.gewicht}</span>
              {pr ? (
                <span className="num" style={{ fontSize: 13, color: failed ? 'var(--red)' : 'var(--green)' }}>{failed ? '✗' : '✓'}</span>
              ) : (
                <>
                  <span style={{ fontSize: 11, color: 'var(--text-4)' }}>×</span>
                  <span className="num" style={{ fontSize: 13.5, color: warm ? 'var(--gold)' : 'var(--text)' }}>{s.reps}</span>
                </>
              )}
            </div>
          )
        })}
      </div>

      {(tag || cleanNote) && (
        <p className="sub" style={{ marginTop: 11, color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {tag && <span className="eyebrow" style={{ color: tag.color }}>{tag.label}</span>}
          {cleanNote && <span style={{ fontStyle: 'italic' }}>{cleanNote}</span>}
        </p>
      )}
    </div>
  )
}
