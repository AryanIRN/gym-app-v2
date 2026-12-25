'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { estimate1RM } from '@/lib/stats'
import { Icon, Eyebrow, Delta, ScreenTitle, SubBack, SearchField } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'
import { shortDate } from '@/lib/date'
import ChipScroll from '@/app/components/ui/ChipScroll'
import ExerciseJourney from './ExerciseJourney'

type Unit = 'kg' | 'reps'

interface SessionSet {
  gewicht: number
  reps: number
  type?: string
  status?: string
}

interface SessionEntry {
  date: string
  sets: SessionSet[]      // alle sets van die dag, in gelogde volgorde (incl. warm-ups)
  peak: number            // zwaarste werkset; bij een oefening zonder gewicht: meeste reps
  bodyReps: number        // meeste reps in een set zonder gewicht
  peakReps: number
  e1rm: number
  volume: number
  summary: string
  note: string
  intensity: string | null
  isPR: boolean           // verbeterde het all-time max van dat moment
  prDelta: number         // kg boven het vorige all-time max
}

interface OefeningRow {
  naam: string
  categorie: string | null
  spiergroep: string | null
  uitleg: string | null
  tips: string | null
}

interface LogRow {
  oefening_naam: string
  datum: string
  notitie: string | null
  sets_data: { gewicht?: string | number; reps?: string | number; type?: string; status?: string }[] | null
}

interface CodexEntry {
  naam: string
  /** 'reps' = nooit met gewicht gedaan (pull-ups, dips…): dan tellen je reps */
  unit: Unit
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
  sessions: SessionEntry[] // chronologisch (oud → nieuw)
}

const INTENSITY_META: Record<string, { label: string; color: string }> = {
  easy: { label: 'Makkelijk', color: 'var(--green)' },
  solid: { label: 'Goed', color: 'var(--gold-text)' },
  fail: { label: 'Tot falen', color: 'var(--red)' },
  failed: { label: 'Mislukt', color: 'var(--text-3)' },
}

function parseNote(raw: string | null | undefined): { text: string; intensity: string | null } {
  if (!raw) return { text: '', intensity: null }
  const intensity =
    raw.includes('[FAILED]') ? 'failed'
    : raw.includes('[EASY]') ? 'easy'
    : raw.includes('[SOLID]') || raw.includes('[SUCCESS]') ? 'solid'
    : raw.includes('[FAIL]') ? 'fail'
    : null
  const text = raw.replace(/\[(EASY|SOLID|FAIL|FAILED|WORK|WAR_ROOM|SUCCESS|TITAN_PROTOCOL)\]/g, '').trim()
  return { text, intensity }
}

const isWarm = (s: SessionSet) => s.type === 'warmup' || s.type === 'opwarmset'

/* interactive SVG line chart (TITAN v2) — area + line, tap/sleep to inspect a point */
interface ChartPoint { v: number; date: string }

function fmtKg(v: number): string {
  return nl(v, v >= 1000 ? 0 : 1)
}

function LineChart({ points, unit, color = 'var(--accent)', h = 110 }: { points: ChartPoint[]; unit: Unit; color?: string; h?: number }) {
  // null = follow the newest point; a number = user picked one (clamped if the series shrinks)
  const [picked, setPicked] = useState<number | null>(null)
  const active = picked === null ? points.length - 1 : Math.min(picked, points.length - 1)

  const w = 320
  const values = points.map(p => p.v)
  const max = Math.max(...values)
  const min = Math.min(...values)
  const range = max - min || 1
  const pts: [number, number][] = values.map((v, i) => [
    (i / Math.max(1, values.length - 1)) * w,
    h - 8 - ((v - min) / range) * (h - 24),
  ])
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')
  const area = d + ` L${w},${h} L0,${h} Z`
  const act = pts[active]

  const pick = (clientX: number, el: HTMLElement) => {
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0) return
    const frac = (clientX - rect.left) / rect.width
    const idx = Math.round(frac * (points.length - 1))
    setPicked(Math.max(0, Math.min(points.length - 1, idx)))
  }

  // tooltip position as % of width, clamped so it never falls off the card
  const tipPct = Math.max(14, Math.min(86, (active / Math.max(1, points.length - 1)) * 100))

  return (
    <div
      style={{ position: 'relative', touchAction: 'pan-y', cursor: 'crosshair', paddingTop: 22 }}
      onPointerDown={e => pick(e.clientX, e.currentTarget)}
      onPointerMove={e => { if (e.buttons > 0 || e.pointerType === 'mouse') pick(e.clientX, e.currentTarget) }}
    >
      {/* floating value label for the active point */}
      {points[active] && (
        <div style={{
          position: 'absolute', top: 0, left: `${tipPct}%`, transform: 'translateX(-50%)',
          pointerEvents: 'none', whiteSpace: 'nowrap', display: 'flex', alignItems: 'baseline', gap: 5,
          background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 8, padding: '3px 9px',
        }}>
          <span className="num" style={{ fontSize: 13, color }}>{fmtKg(points[active].v)}</span>
          <span style={{ fontSize: 9, color: 'var(--text-3)' }}>{unit}</span>
          <span className="sub" style={{ fontSize: 10, color: 'var(--text-3)' }}>{fmtDate(points[active].date)}</span>
        </div>
      )}

      <div style={{ position: 'relative' }}>
        {/* y-axis hints so de schaal nooit gokwerk is */}
        <span className="num" style={{ position: 'absolute', top: -2, left: 2, fontSize: 9.5, color: 'var(--text-3)', pointerEvents: 'none' }}>{fmtKg(max)}</span>
        <span className="num" style={{ position: 'absolute', bottom: 2, left: 2, fontSize: 9.5, color: 'var(--text-3)', pointerEvents: 'none' }}>{fmtKg(min)}</span>

        <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" style={{ display: 'block' }}>
          <defs>
            <linearGradient id="lc" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#lc)" />
          <path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {act && (
            <>
              <line x1={act[0]} y1={0} x2={act[0]} y2={h} stroke="var(--line-strong)" strokeWidth="1" strokeDasharray="3 3" />
              <circle cx={act[0]} cy={act[1]} r="4.5" fill={color} stroke="var(--surface)" strokeWidth="2" />
            </>
          )}
        </svg>
      </div>
    </div>
  )
}


/** "2025-08-14" → "14 aug" (+ " '25" als het een ander jaar is). */
const fmtDate = (iso: string | null) => shortDate(iso, true)

type ChartMetric = 'peak' | 'e1rm' | 'volume'
const CHART_METRICS: [ChartMetric, string][] = [['peak', 'Top'], ['e1rm', 'e1RM'], ['volume', 'Volume']]

/* ── one session row in the detail view: tap to unfold the full set breakdown ── */
function SessionRow({ s, unit, open, onToggle }: { s: SessionEntry; unit: Unit; open: boolean; onToggle: () => void }) {
  // een losse sessie zonder gewicht bij een oefening die je ook verzwaard doet
  const reps = unit === 'reps' || s.peak <= 0
  const top = unit === 'kg' && s.peak <= 0 ? s.bodyReps : s.peak
  const u = reps ? 'reps' : 'kg'
  const intensity = s.intensity ? INTENSITY_META[s.intensity] : null
  // pre-number the working sets (W = warm-up, ★ = PR-poging, 1..n = werksets)
  const setRows = useMemo(() => {
    return s.sets.map((set, i) => {
      const warm = isWarm(set)
      const pr = set.type === 'pr'
      const failed = set.status === 'failed'
      const workNum = s.sets.slice(0, i + 1).filter(x => !isWarm(x) && x.type !== 'pr').length
      return {
        set, warm, pr, failed,
        gold: warm || pr,
        tag: warm ? 'W' : pr ? '★' : String(workNum),
        typeLabel: warm ? 'Opwarmen' : pr ? (failed ? 'PR · niet' : 'PR · gehaald') : 'Werkset',
      }
    })
  }, [s.sets])
  return (
    <div className={'card' + (s.isPR ? ' pr-card' : '')} style={{ padding: 0, overflow: 'hidden' }}>
      {/* header */}
      <div onClick={onToggle} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '13px 15px', cursor: 'pointer' }}>
        <div style={{
          width: 40, height: 40, borderRadius: 11, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: s.isPR ? 'var(--gold-soft)' : 'var(--surface-2)',
          border: '1px solid ' + (s.isPR ? 'rgba(245,180,60,0.25)' : 'var(--line)'),
        }}>
          <Icon name={s.isPR ? 'trophy' : 'dumbbell'} size={17} color={s.isPR ? 'var(--gold-text)' : 'var(--text-3)'} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="num" style={{ fontSize: 14, fontWeight: 600 }}>{fmtDate(s.date)}</span>
            {s.isPR && (
              <span className="eyebrow" style={{ color: 'var(--gold-text)', fontSize: 9, flexShrink: 0 }}>
                PR{s.prDelta > 0 ? ` +${nl(s.prDelta)} ${u}` : ''}
              </span>
            )}
          </div>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {s.summary}
          </p>
        </div>
        <span className="num" style={{ color: s.isPR ? 'var(--gold-text)' : 'var(--text-2)', fontSize: 15, flexShrink: 0 }}>
          {nl(top)}<span style={{ fontSize: 10, color: 'var(--text-3)', marginLeft: 2 }}>{u}</span>
        </span>
        <Icon name="chevD" size={16} color="var(--text-4)" style={{ flexShrink: 0, transition: 'transform .25s var(--ease)', transform: open ? 'rotate(180deg)' : 'none' }} />
      </div>

      {/* unfolding set breakdown */}
      <div style={{ display: 'grid', gridTemplateRows: open ? '1fr' : '0fr', transition: 'grid-template-rows .28s var(--ease)' }}>
        <div style={{ overflow: 'hidden' }}>
          <div style={{ padding: '0 15px 15px' }}>
            <div className="hr" style={{ marginBottom: 12 }} />

            {/* stats */}
            <div style={{ display: 'flex', gap: 16, marginBottom: 12, paddingLeft: 2 }}>
              <div>
                <p className="stat-label" style={{ marginBottom: 3 }}>{reps ? 'Totaal' : 'Volume'}</p>
                <p className="num" style={{ fontSize: 14 }}>{reps ? `${nl(s.sets.reduce((n, x) => n + (isWarm(x) ? 0 : x.reps), 0), 0)} reps` : `${nl(s.volume, 0)} kg`}</p>
              </div>
              <div>
                <p className="stat-label" style={{ marginBottom: 3 }}>Top set</p>
                <p className="num" style={{ fontSize: 14, color: s.isPR ? 'var(--gold-text)' : 'var(--accent-text)' }}>{nl(top)} {u}</p>
              </div>
              {!reps && (
                <div>
                  <p className="stat-label" style={{ marginBottom: 3 }}>e1RM</p>
                  <p className="num" style={{ fontSize: 14 }}>{nl(s.e1rm)} kg</p>
                </div>
              )}
            </div>

            {/* set list */}
            <div className="stack" style={{ ['--stack' as string]: '6px' }}>
              {setRows.map(({ set, warm, pr, failed, gold, tag, typeLabel }, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <span style={{
                    width: 24, height: 24, borderRadius: 7, flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: gold ? 'var(--gold-soft)' : 'var(--accent-soft)',
                    border: '1px solid ' + (gold ? 'rgba(245,180,60,0.3)' : 'var(--accent-line)'),
                    color: gold ? 'var(--gold-text)' : 'var(--accent-text)',
                  }}>
                    <span className="num" style={{ fontSize: 11 }}>{tag}</span>
                  </span>
                  <span style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                    {set.gewicht > 0 && <>
                      <span className="num" style={{ fontSize: 15, color: warm ? 'var(--text-2)' : 'var(--text)' }}>{nl(set.gewicht)}</span>
                      <span style={{ fontSize: 10, color: 'var(--text-3)' }}>kg</span>
                    </>}
                    {pr ? (
                      <span className="num" style={{ fontSize: 13, marginLeft: 2, color: failed ? 'var(--red)' : 'var(--green)' }}>{failed ? '✗' : '✓'}</span>
                    ) : (
                      <>
                        {set.gewicht > 0 && <span style={{ fontSize: 11, color: 'var(--text-4)' }}>×</span>}
                        <span className="num" style={{ fontSize: 15, color: warm ? 'var(--text-2)' : 'var(--text)' }}>{nl(set.reps)}</span>
                        {set.gewicht <= 0 && <span style={{ fontSize: 10, color: 'var(--text-3)' }}>reps</span>}
                      </>
                    )}
                  </span>
                  <span style={{
                    marginLeft: 'auto', fontSize: 9.5, fontWeight: 600,
                    textTransform: 'uppercase', letterSpacing: '0.08em',
                    color: gold ? 'var(--gold-text)' : 'var(--text-3)',
                  }}>
                    {typeLabel}
                  </span>
                </div>
              ))}
            </div>

            {/* note + intensity */}
            {(s.note || intensity) && (
              <p className="sub" style={{ marginTop: 12, color: 'var(--text-3)', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {intensity && <span className="eyebrow" style={{ color: intensity.color }}>{intensity.label}</span>}
                {s.note && <span style={{ fontStyle: 'italic' }}>&ldquo;{s.note}&rdquo;</span>}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Mini-trendlijn van de geschatte 1RM (laatste 12 sessies) voor in de lijst. */
function Spark({ values }: { values: number[] }) {
  const w = 56, h = 26, pad = 3
  const min = Math.min(...values), max = Math.max(...values)
  const span = max - min || 1
  const pts = values.map((v, i) => [
    pad + (i / (values.length - 1)) * (w - pad * 2),
    h - pad - ((v - min) / span) * (h - pad * 2),
  ])
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const up = values[values.length - 1] >= values[0]
  const [lx, ly] = pts[pts.length - 1]
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d={d} fill="none" stroke={up ? 'var(--accent)' : 'var(--text-3)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r="2.6" fill={up ? 'var(--accent)' : 'var(--text-3)'} />
    </svg>
  )
}

function ExerciseDetail({ ex, onBack }: { ex: CodexEntry; onBack: () => void }) {
  const [metric, setMetric] = useState<ChartMetric>(ex.unit === 'reps' ? 'peak' : 'e1rm')
  const metrics: [ChartMetric, string][] = ex.unit === 'reps' ? [['peak', 'Beste'], ['volume', 'Totaal']] : CHART_METRICS
  const [openSession, setOpenSession] = useState<string | null>(null)

  const chart = ex.sessions
    .filter(s => s[metric] > 0)
    .map(s => ({ v: s[metric], date: s.date }))
  const hasChart = chart.length >= 2

  // growth delta (%) from first to last charted point
  const deltaPct = hasChart && chart[0].v > 0
    ? Math.round(((chart[chart.length - 1].v - chart[0].v) / chart[0].v) * 100)
    : null

  const newestFirst = [...ex.sessions].reverse()
  const prCount = ex.sessions.filter(s => s.isPR).length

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
          <Eyebrow icon="trophy" color="var(--gold-text)">All-time PR</Eyebrow>
          <p className="num gold" style={{ fontSize: 40, marginTop: 8 }}>{nl(ex.allTimeMax)}<span style={{ fontSize: 16, marginLeft: 2 }}>{ex.unit}</span></p>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>
            {ex.unit === 'kg' ? `${nl(ex.allTimeMax)} kg × ${ex.prReps || 1}` : 'in één set'} · {fmtDate(ex.prDate)}
          </p>
        </div>
        <div className="card">
          <Eyebrow icon="zap">{ex.unit === 'kg' ? 'Geschatte 1RM' : 'Totaal ooit'}</Eyebrow>
          <p className="num" style={{ fontSize: 40, marginTop: 8 }}>{ex.unit === 'kg' ? Math.round(ex.bestE1RM) : nl(ex.totalVolume, 0)}<span style={{ fontSize: 16, color: 'var(--text-3)', marginLeft: 2 }}>{ex.unit}</span></p>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>{ex.timesPerformed} {ex.timesPerformed === 1 ? 'sessie' : 'sessies'} · {prCount}× PR</p>
        </div>
      </div>

      <div className="card anim-up d2">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Eyebrow icon="trendUp">Progressie</Eyebrow>
            {deltaPct !== null && <Delta value={deltaPct} suffix="%" />}
          </div>
          <div className="seg" style={{ padding: 3 }}>
            {metrics.map(([m, label]) => (
              <button
                key={m}
                className={metric === m ? 'on' : ''}
                onClick={() => setMetric(m)}
                style={{ fontSize: 11, padding: '6px 8px' }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {hasChart ? (
          <>
            <LineChart points={chart} unit={ex.unit} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
              <span className="sub" style={{ color: 'var(--text-3)', fontSize: 11 }}>{fmtDate(chart[0]?.date ?? null)}</span>
              <span className="sub" style={{ color: 'var(--text-3)', fontSize: 11 }}>{fmtDate(chart[chart.length - 1]?.date ?? null)}</span>
            </div>
          </>
        ) : (
          <p className="sub" style={{ color: 'var(--text-3)', padding: '18px 0' }}>Nog niet genoeg data voor een grafiek.</p>
        )}
      </div>

      <ExerciseJourney sessions={ex.sessions} unit={ex.unit} />

      <div className="anim-up d4">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '4px 4px 12px' }}>
          <Eyebrow icon="clock">Alle sessies</Eyebrow>
          <span className="sub" style={{ color: 'var(--text-3)' }}>{newestFirst.length} {newestFirst.length === 1 ? 'sessie' : 'sessies'}</span>
        </div>
        {newestFirst.length > 0 ? (
          <div className="stack" style={{ '--stack': '9px' } as React.CSSProperties}>
            {newestFirst.map(s => (
              <SessionRow
                key={s.date}
                s={s}
                unit={ex.unit}
                open={openSession === s.date}
                onToggle={() => setOpenSession(openSession === s.date ? null : s.date)}
              />
            ))}
          </div>
        ) : (
          <div className="card" style={{ textAlign: 'center', padding: 24 }}>
            <p className="sub" style={{ color: 'var(--text-3)' }}>Nog geen sessies gelogd.</p>
          </div>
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
      // paged fetch — chronological, past the 1000-row cap
      const logs = await fetchAllLogs<LogRow>(currentUser, 'oefening_naam, datum, notitie, sets_data')

      // group case-insensitively so "CABLE FLY" and "Cable Fly" share one history
      const codexMap: { [key: string]: CodexEntry } = {}
      const blank = (naam: string, categorie: string): CodexEntry => ({
        naam, unit: 'kg', categorie, spiergroep: null, uitleg: null, tips: null,
        totalVolume: 0, allTimeMax: 0, bestE1RM: 0, prReps: 0, prDate: null,
        timesPerformed: 0, lastDone: null, sessions: []
      })

      ;(dbExercises || []).forEach((dbEx: OefeningRow) => {
        const key = nameKey(dbEx.naam)
        if (codexMap[key]) return
        codexMap[key] = {
          ...blank(dbEx.naam, dbEx.categorie || 'Overig'),
          spiergroep: dbEx.spiergroep || null,
          uitleg: dbEx.uitleg || null,
          tips: dbEx.tips || null,
        }
      })

      // 1. collect raw sets per exercise per day (one "sessie" per dag)
      const sessionsByKey: { [key: string]: Map<string, { sets: SessionSet[]; note: string; intensity: string | null }> } = {}
      logs.forEach(log => {
        const key = nameKey(log.oefening_naam)
        if (!codexMap[key]) codexMap[key] = blank(log.oefening_naam, 'Custom')
        if (!sessionsByKey[key]) sessionsByKey[key] = new Map()
        const byDate = sessionsByKey[key]
        if (!byDate.has(log.datum)) byDate.set(log.datum, { sets: [], note: '', intensity: null })
        const session = byDate.get(log.datum)!

        if (Array.isArray(log.sets_data)) {
          log.sets_data.forEach(s => {
            const w = parseFloat(String(s.gewicht)) || 0
            const r = parseFloat(String(s.reps)) || 0
            if (w <= 0 && r <= 0) return
            session.sets.push({ gewicht: w, reps: r, type: s.type, status: s.status })
          })
        }
        const { text, intensity } = parseNote(log.notitie)
        if (text) session.note = session.note ? `${session.note} · ${text}` : text
        if (intensity) session.intensity = intensity
      })

      // 2. fold sessions chronologically into stats + PR flags
      Object.entries(sessionsByKey).forEach(([key, byDate]) => {
        const entry = codexMap[key]
        const work = [...byDate.values()].flatMap(d => d.sets).filter(s => !isWarm(s) && s.status !== 'failed')
        const unit: Unit = work.length > 0 && work.every(s => s.gewicht <= 0) ? 'reps' : 'kg'
        entry.unit = unit
        let runMax = 0
        byDate.forEach((raw, date) => {
          let peak = 0, peakReps = 0, bodyReps = 0, e1rm = 0, volume = 0, hadExplicitPr = false
          const parts: string[] = []
          raw.sets.forEach(s => {
            if (isWarm(s)) return
            if (s.type === 'pr') {
              parts.push(`${nl(s.gewicht)} kg ${s.status === 'failed' ? '✗' : '✓'}`)
              if (s.status !== 'failed') hadExplicitPr = true
            } else if (s.gewicht > 0 && s.reps > 0) {
              parts.push(`${nl(s.gewicht)}×${nl(s.reps)}`)
            } else if (s.reps > 0) {
              parts.push(`${nl(s.reps)} reps`)
            }
            if (s.status === 'failed') return
            if (s.gewicht > 0 && s.reps > 0) {
              volume += s.gewicht * s.reps
              const e1 = estimate1RM(s.gewicht, s.reps)
              if (e1 > e1rm) e1rm = Math.round(e1)
            }
            if (s.gewicht <= 0 && s.reps > bodyReps) bodyReps = s.reps
            if (unit === 'reps') {
              volume += s.reps
              if (s.reps > peak) { peak = s.reps; peakReps = s.reps }
            } else if (s.gewicht > peak) { peak = s.gewicht; peakReps = s.reps }
          })
          if (peak <= 0 && bodyReps <= 0 && !hadExplicitPr) return

          const isPR = (runMax > 0 && peak > runMax) || hadExplicitPr
          const prDelta = runMax > 0 && peak > runMax ? Math.round((peak - runMax) * 10) / 10 : 0
          entry.sessions.push({
            date, sets: raw.sets, peak, bodyReps, peakReps, e1rm, volume,
            summary: parts.slice(0, 5).join(' · '),
            note: raw.note, intensity: raw.intensity,
            isPR, prDelta,
          })

          entry.totalVolume += volume
          if (e1rm > entry.bestE1RM) entry.bestE1RM = e1rm
          if (peak > entry.allTimeMax) {
            entry.allTimeMax = peak
            entry.prReps = peakReps
            entry.prDate = date
          }
          if (peak > runMax) runMax = peak
        })
        entry.timesPerformed = entry.sessions.length
        entry.lastDone = entry.sessions[entry.sessions.length - 1]?.date ?? null
      })

      setExercises(Object.values(codexMap).sort((a, b) => a.naam.localeCompare(b.naam)))
      setLoading(false)
    }
    fetchData()
  }, [currentUser])

  // Openen op een bepaalde oefening (bv. vanuit een log): één keer zodra de lijst
  // er is. Tijdens het renderen i.p.v. in een effect → geen extra render-ronde.
  const [autoOpened, setAutoOpened] = useState<string | null>(null)
  if (initialExerciseName && exercises.length > 0 && autoOpened !== initialExerciseName) {
    setAutoOpened(initialExerciseName)
    const target = exercises.find(ex => nameKey(ex.naam) === nameKey(initialExerciseName))
    if (target) setSelectedExercise(target)
  }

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
        onBack={() => setSelectedExercise(null)}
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

      <SearchField className="anim-up" value={search} onChange={setSearch} placeholder="Zoek oefening" />

      <ChipScroll className="anim-up d1">
        {cats.map(c => (
          <button key={c} className={'chip' + (cat === c ? ' on' : '')} style={{ flexShrink: 0 }} onClick={() => setCat(c)}>{c}</button>
        ))}
      </ChipScroll>

      <div className="stack" style={{ '--stack': '10px' } as React.CSSProperties}>
        {filtered.map((ex, i) => {
          const trend = ex.sessions.map(s => (ex.unit === 'reps' ? s.peak : s.e1rm)).filter(v => v > 0).slice(-12)
          const delta = trend.length >= 2 && trend[0] > 0 ? Math.round(((trend[trend.length - 1] - trend[0]) / trend[0]) * 100) : null
          return (
          <div
            key={ex.naam}
            className="card tap anim-up"
            style={{ animationDelay: (i * 0.04) + 's', padding: 15, display: 'flex', alignItems: 'center', gap: 13 }}
            onClick={() => setSelectedExercise(ex)}
          >
            {trend.length >= 2 ? <Spark values={trend} /> : (
              <div style={{ width: 56, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon name="dumbbell" size={17} color="var(--text-3)" />
              </div>
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontWeight: 600, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ex.naam}</p>
              <p className="sub" style={{ color: 'var(--text-3)', marginTop: 2 }}>
                {ex.categorie} · {ex.timesPerformed} {ex.timesPerformed === 1 ? 'sessie' : 'sessies'}
                {delta !== null && delta !== 0 && (
                  <span style={{ color: delta > 0 ? 'var(--green-text)' : 'var(--text-3)', fontWeight: 600 }}> · {delta > 0 ? '+' : ''}{delta}% {ex.unit === 'reps' ? 'reps' : 'e1RM'}</span>
                )}
              </p>
            </div>
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              {ex.allTimeMax > 0 ? (
                <>
                  <p className="num" style={{ fontSize: 18 }}>{nl(ex.allTimeMax)}<span style={{ fontSize: 11, color: 'var(--text-3)', marginLeft: 1 }}>{ex.unit}</span></p>
                  <p className="stat-label" style={{ fontSize: 8.5 }}>PR</p>
                </>
              ) : (
                <p className="num" style={{ fontSize: 18, color: 'var(--text-4)' }}>—</p>
              )}
            </div>
          </div>
          )
        })}
      </div>
    </div>
  )
}
