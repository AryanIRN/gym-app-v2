'use client'
import { useEffect, useState } from 'react'
import { useWorkoutData } from '@/app/hooks/useWorkoutData'
import { SetData } from '@/app/types'
import { Eyebrow } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'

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
  SOLID: { label: 'Goed', color: 'var(--gold-text)' },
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
  // Resultaat onthouden mét de vraag waar het bij hoort: zo verschijnt nooit de
  // "vorige keer" van een andere oefening terwijl de nieuwe nog laadt.
  const valid = !!exerciseName && exerciseName.length >= 3
  const key = `${exerciseName}|${selectedDate}`
  const [result, setResult] = useState<{ key: string; rec: GhostRecord | null } | null>(null)

  useEffect(() => {
    if (!valid) return
    let live = true
    fetchGhostRecord(exerciseName, selectedDate).then(r => { if (live) setResult({ key, rec: (r as GhostRecord) || null }) })
    return () => { live = false }
  }, [valid, key, exerciseName, selectedDate, fetchGhostRecord])

  const ghost = valid && result?.key === key ? result.rec : null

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

      <div className="stack" style={{ ['--stack' as string]: '7px' }}>
        {(() => {
          // werkset-nummers vooraf: opwarm- en PR-sets tellen niet mee
          const workNums = sets.reduce<number[]>((acc, s) => {
            const prev = acc.length ? acc[acc.length - 1] : 0
            acc.push(isWarm(s) || s.type === 'pr' ? prev : prev + 1)
            return acc
          }, [])
          return sets.map((s, i) => {
            const warm = isWarm(s)
            const pr = s.type === 'pr'
            const failed = s.status === 'failed'
            const gold = warm || pr
            const tag = warm ? 'W' : pr ? '★' : String(workNums[i])
            const typeLabel = warm ? 'Opwarmen' : pr ? (failed ? 'PR · niet' : 'PR · gehaald') : 'Werkset'
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                {/* set tag — W / number / ★ */}
                <span
                  style={{
                    width: 26, height: 26, borderRadius: 8, flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: gold ? 'var(--gold-soft)' : 'var(--accent-soft)',
                    border: '1px solid ' + (gold ? 'var(--gold-line)' : 'var(--accent-line)'),
                    color: gold ? 'var(--gold-text)' : 'var(--accent-text)',
                  }}
                >
                  <span className="num" style={{ fontSize: 12 }}>{tag}</span>
                </span>

                {/* weight × reps (or gelukt/niet for a PR attempt) */}
                <span style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                  <span className="num" style={{ fontSize: 16, color: warm ? 'var(--text-2)' : 'var(--text)' }}>{nl(s.gewicht)}</span>
                  <span style={{ fontSize: 11, color: 'var(--text-3)' }}>kg</span>
                  {pr ? (
                    <span className="num" style={{ fontSize: 14, marginLeft: 2, color: failed ? 'var(--red)' : 'var(--green)' }}>{failed ? '✗' : '✓'}</span>
                  ) : (
                    <>
                      <span style={{ fontSize: 12, color: 'var(--text-4)' }}>×</span>
                      <span className="num" style={{ fontSize: 16, color: warm ? 'var(--text-2)' : 'var(--text)' }}>{s.reps}</span>
                    </>
                  )}
                </span>

                {/* type label */}
                <span
                  style={{
                    marginLeft: 'auto', fontSize: 10, fontWeight: 600,
                    textTransform: 'uppercase', letterSpacing: '0.08em',
                    color: gold ? 'var(--gold-text)' : 'var(--text-3)',
                  }}
                >
                  {typeLabel}
                </span>
              </div>
            )
          })
        })()}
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
