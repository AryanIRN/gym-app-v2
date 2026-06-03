'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { estimate1RM } from '@/lib/stats'
import { Icon, Eyebrow, Delta, ScreenTitle, SubBack } from '@/app/components/ui/titan'

interface SessionEntry {
  date: string
  peak: number
  e1rm: number
  summary: string
  isPR: boolean
}

interface OefeningRow {
  naam: string
  categorie: string | null
  spiergroep: string | null
  uitleg: string | null
  tips: string | null
}

interface SetData {
  gewicht?: string | number
  reps?: string | number
  type?: string
  status?: string
}

interface CodexEntry {
  naam: string
  categorie: string
  spiergroep: string | null
  uitleg: string | null
  tips: string | null
  totalVolume: number
  allTimeMax: number
  bestE1RM: number
  prReps: number
  prDate: string | null
  timesPerformed: number
  lastDone: string | null
  history: { date: string; value: number }[]
  sessions: SessionEntry[]
}

/* simple SVG line chart (TITAN v2) — area + line over a numeric series */
function LineChart({ data, color = 'var(--accent)', h = 110 }: { data: number[]; color?: string; h?: number }) {
  const w = 320
  const max = Math.max(...data)
  const min = Math.min(...data)
  const range = max - min || 1
  const pts: [number, number][] = data.map((v, i) => [
    (i / Math.max(1, data.length - 1)) * w,
    h - 8 - ((v - min) / range) * (h - 24),
  ])
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')
  const area = d + ` L${w},${h} L0,${h} Z`
  const last = pts[pts.length - 1]
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" style={{ display: 'block' }}>
      <defs>
        <linearGradient id="lc" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#lc)" />
      <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {last && <circle cx={last[0]} cy={last[1]} r="4" fill={color} />}
    </svg>
  )
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })
}

function ExerciseDetail({ ex, onBack }: { ex: CodexEntry; onBack: () => void }) {
  // peak / e1RM history for the chart (session top-set e1RM over time)
  const series = ex.sessions.map(s => s.e1rm).filter(v => v > 0)
  const chart = series.length >= 2 ? series : ex.history.map(h => h.value)
  const hasChart = chart.length >= 2

  // growth delta (%) from first to last charted point
  const deltaPct = hasChart && chart[0] > 0
    ? Math.round(((chart[chart.length - 1] - chart[0]) / chart[0]) * 100)
    : null

  const recent = [...ex.sessions].slice(-3).reverse()

  return (
    <div className="page stack">
      <div className="anim-up" style={{ padding: '4px 4px 10px' }}>
        <button className="chip" style={{ background: 'transparent', padding: '4px 4px 4px 0', color: 'var(--text-3)' }} onClick={onBack}>
          <Icon name="chevL" size={16} /> Codex
        </button>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 8 }}>
          <div>
            <span className="chip on">{ex.categorie}</span>
            <h1 className="h1" style={{ marginTop: 10 }}>{ex.naam}</h1>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }} className="anim-up d1">
        <div className="card pr-card">
          <Eyebrow icon="trophy" color="var(--gold)">All-time PR</Eyebrow>
          <p className="num gold" style={{ fontSize: 40, marginTop: 8 }}>{ex.allTimeMax}<span style={{ fontSize: 16 }}>kg</span></p>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>
            {ex.allTimeMax}kg × {ex.prReps || 1} · {fmtDate(ex.prDate)}
          </p>
        </div>
        <div className="card">
          <Eyebrow icon="zap">Est. 1RM</Eyebrow>
          <p className="num" style={{ fontSize: 40, marginTop: 8 }}>{Math.round(ex.bestE1RM)}<span style={{ fontSize: 16, color: 'var(--text-3)' }}>kg</span></p>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>{ex.timesPerformed} sessies gelogd</p>
        </div>
      </div>

      <div className="card anim-up d2">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
          <Eyebrow icon="trendUp">Progressie · top set</Eyebrow>
          {deltaPct !== null && <Delta value={deltaPct} suffix="%" />}
        </div>
        {hasChart ? (
          <>
            <LineChart data={chart} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
              <span className="sub" style={{ color: 'var(--text-4)', fontSize: 11 }}>{fmtDate(ex.history[0]?.date ?? null)}</span>
              <span className="sub" style={{ color: 'var(--text-4)', fontSize: 11 }}>nu</span>
            </div>
          </>
        ) : (
          <p className="sub" style={{ color: 'var(--text-3)', padding: '18px 0' }}>Nog niet genoeg data voor een grafiek.</p>
        )}
      </div>

      <div className="card anim-up d3">
        <Eyebrow icon="clock">Laatste sessies</Eyebrow>
        {recent.length > 0 ? (
          <div className="stack" style={{ '--stack': '0px', marginTop: 6 } as React.CSSProperties}>
            {recent.map((s, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 0', borderTop: i ? '1px solid var(--line)' : 'none' }}>
                <span className="sub num" style={{ width: 52, color: 'var(--text-3)' }}>{fmtDate(s.date)}</span>
                <span className="sub" style={{ flex: 1, color: 'var(--text-2)' }}>{s.summary}</span>
                {s.isPR && <Icon name="trophy" size={14} color="var(--gold)" />}
              </div>
            ))}
          </div>
        ) : (
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 10 }}>Nog geen sessies gelogd.</p>
        )}
      </div>
    </div>
  )
}

export default function ExerciseCodex({ currentUser, initialExerciseName, onBack }: { currentUser: string, initialExerciseName?: string | null, onBack?: () => void }) {
  const [exercises, setExercises] = useState<CodexEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [cat, setCat] = useState('Alles')
  const [selectedExercise, setSelectedExercise] = useState<CodexEntry | null>(null)

  useEffect(() => {
    const fetchData = async () => {
      const { data: dbExercises } = await supabase.from('oefeningen').select('*').order('naam')
      const { data: logs } = await supabase
        .from('logs')
        .select('oefening_naam, datum, sets_data')
        .eq('username', currentUser)
        .order('datum', { ascending: true })

      if (dbExercises) {
        const codexMap: { [key: string]: CodexEntry } = {}

        dbExercises.forEach((dbEx: OefeningRow) => {
          codexMap[dbEx.naam] = {
            naam: dbEx.naam,
            categorie: dbEx.categorie || 'Overig',
            spiergroep: dbEx.spiergroep || null,
            uitleg: dbEx.uitleg || null,
            tips: dbEx.tips || null,
            totalVolume: 0,
            allTimeMax: 0,
            bestE1RM: 0,
            prReps: 0,
            prDate: null,
            timesPerformed: 0,
            lastDone: null,
            history: [],
            sessions: []
          }
        })

        if (logs) {
          logs.forEach(log => {
            if (!codexMap[log.oefening_naam]) {
              codexMap[log.oefening_naam] = {
                naam: log.oefening_naam, categorie: 'Custom', spiergroep: null,
                uitleg: 'Geen beschrijving beschikbaar.', tips: null,
                totalVolume: 0, allTimeMax: 0, bestE1RM: 0, prReps: 0, prDate: null,
                timesPerformed: 0, lastDone: null, history: [], sessions: []
              }
            }

            const entry = codexMap[log.oefening_naam]
            entry.timesPerformed += 1
            entry.lastDone = log.datum

            let sessionMaxWeight = 0
            let sessionMaxReps = 0
            let sessionE1RM = 0
            const setSummaries: string[] = []
            let sessionHadPR = false

            if (Array.isArray(log.sets_data)) {
              log.sets_data.forEach((s: SetData) => {
                const w = parseFloat(String(s.gewicht)) || 0
                const r = parseFloat(String(s.reps)) || 0
                if (s.type !== 'warmup' && s.status !== 'failed' && w > 0 && r > 0) {
                  entry.totalVolume += (w * r)
                  setSummaries.push(`${w}×${r}`)
                  if (s.type === 'pr') sessionHadPR = true

                  const e1 = estimate1RM(w, r)
                  if (e1 > sessionE1RM) sessionE1RM = e1
                  if (e1 > entry.bestE1RM) entry.bestE1RM = e1

                  if (w > entry.allTimeMax) {
                    entry.allTimeMax = w
                    entry.prReps = r
                    entry.prDate = log.datum
                  }
                  if (w > sessionMaxWeight) { sessionMaxWeight = w; sessionMaxReps = r }
                }
              })
            }

            if (sessionMaxWeight > 0) {
              entry.history.push({ date: log.datum, value: sessionMaxWeight })
              entry.sessions.push({
                date: log.datum,
                peak: sessionMaxWeight,
                e1rm: Math.round(sessionE1RM),
                summary: setSummaries.slice(0, 4).join(' · ') || `${sessionMaxWeight}×${sessionMaxReps}`,
                isPR: sessionHadPR,
              })
            }
          })
        }
        setExercises(Object.values(codexMap).sort((a, b) => a.naam.localeCompare(b.naam)))
      }
      setLoading(false)
    }
    fetchData()
  }, [currentUser])

  useEffect(() => {
    if (initialExerciseName && exercises.length > 0) {
      const target = exercises.find(ex => ex.naam === initialExerciseName)
      if (target) setSelectedExercise(target)
    }
  }, [initialExerciseName, exercises])

  const cats = useMemo(() => {
    const set = new Set<string>()
    exercises.forEach(e => set.add(e.categorie))
    return ['Alles', ...Array.from(set).sort((a, b) => a.localeCompare(b))]
  }, [exercises])

  const filtered = exercises.filter(ex => {
    const matchesCat = cat === 'Alles' || ex.categorie === cat
    const q = search.toLowerCase()
    const matchesSearch =
      ex.naam.toLowerCase().includes(q) ||
      ex.categorie.toLowerCase().includes(q) ||
      (ex.spiergroep ? ex.spiergroep.toLowerCase().includes(q) : false)
    return matchesCat && matchesSearch
  })

  if (selectedExercise) {
    return (
      <ExerciseDetail
        ex={selectedExercise}
        onBack={() => { setSelectedExercise(null); if (onBack) onBack(); }}
      />
    )
  }

  if (loading) {
    return (
      <div className="page stack">
        {onBack && <SubBack onBack={onBack} />}
        <ScreenTitle eyebrow="Oefeningen" title="Codex" />
        <div className="stack" style={{ '--stack': '10px' } as React.CSSProperties}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skel" style={{ height: 72 }} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="page stack">
      {onBack && <SubBack onBack={onBack} />}
      <ScreenTitle eyebrow="Oefeningen" title="Codex" />

      <div className="anim-up" style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 14, padding: '12px 14px' }}>
        <Icon name="book" size={18} color="var(--text-3)" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Zoek oefening…"
          style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)', fontSize: 15, fontFamily: 'var(--font-ui)' }}
        />
      </div>

      <div className="anim-up d1" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
        {cats.map(c => (
          <button key={c} className={'chip' + (cat === c ? ' on' : '')} style={{ flexShrink: 0 }} onClick={() => setCat(c)}>{c}</button>
        ))}
      </div>

      <div className="stack" style={{ '--stack': '10px' } as React.CSSProperties}>
        {filtered.map((ex, i) => (
          <div
            key={ex.naam}
            className="card tap anim-up"
            style={{ animationDelay: (i * 0.04) + 's', padding: 15, display: 'flex', alignItems: 'center', gap: 13 }}
            onClick={() => setSelectedExercise(ex)}
          >
            <div style={{ width: 42, height: 42, borderRadius: 12, background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Icon name="dumbbell" size={19} color="var(--text-3)" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontWeight: 600, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ex.naam}</p>
              <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>{ex.categorie} · {ex.timesPerformed}× gelogd</p>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              {ex.allTimeMax > 0 ? (
                <>
                  <p className="num" style={{ fontSize: 18 }}>{ex.allTimeMax}<span style={{ fontSize: 11, color: 'var(--text-3)' }}>kg</span></p>
                  <p className="stat-label" style={{ fontSize: 8.5 }}>PR</p>
                </>
              ) : (
                <p className="num" style={{ fontSize: 18, color: 'var(--text-4)' }}>—</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
