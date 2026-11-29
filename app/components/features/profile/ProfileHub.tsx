'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { toLocalDateString } from '@/lib/date'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import WeeklyChart from './WeeklyChart'
import { DEFAULT_WAR_ROOM_CONFIG, fetchWarRoomConfig } from '@/app/components/features/workout/RoadTo180/config'
import { listIncomingRequests } from '@/lib/friends'

interface ProfileHubProps {
  currentUser: string
  setCurrentView: (view: string) => void
  onLogout: () => void  // kept for prop compatibility — handled in header now
  refreshTrigger?: number
}

interface HeroStats {
  streak: number       // consecutive workout days ending today/yesterday
  sessions: number     // distinct workout days this week
  weeklyGoal: number   // user_bio.weekly_goal (default 4)
  prs: number          // new all-time PRs hit this week
}

/** Returns Monday 00:00 of the week containing the given date. */
function startOfWeek(d: Date): Date {
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  return new Date(d.getFullYear(), d.getMonth(), diff)
}
function addDays(d: Date, n: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

interface SetLike {
  type?: string
  gewicht?: string | number
  reps?: string | number
}

/** Heaviest non-warmup lift in a log row. */
function maxWeight(sets: unknown): number {
  if (!Array.isArray(sets)) return 0
  let m = 0
  for (const raw of sets) {
    const s = raw as SetLike
    if (s.type === 'warmup' || s.type === 'opwarmset') continue
    const w = parseFloat(String(s.gewicht)) || 0
    if (w > m) m = w
  }
  return m
}

const TILES: { ic: string; label: string; desc: string; view: string; gold?: boolean }[] = [
  { ic: 'calendar', label: 'Kalender',        desc: 'Bezoeken archief',     view: 'profile-calendar' },
  { ic: 'book',     label: 'Oefeningen',      desc: 'Codex & progressie',   view: 'profile-codex' },
  { ic: 'chart',    label: 'Gewicht',         desc: 'Log & grafiek',        view: 'profile-weight' },
  { ic: 'trophy',   label: 'Records',         desc: 'Hall of Fame',         view: 'profile-prs', gold: true },
  { ic: 'award',    label: 'Badges',          desc: 'Prestaties & mijlpalen', view: 'profile-badges', gold: true },
  { ic: 'layers',   label: "Schema's",        desc: 'Templates',            view: 'profile-templates' },
  { ic: 'dumbbell', label: 'Mijn oefeningen', desc: 'Beheer & bewerk',      view: 'profile-exercises' },
  { ic: 'user',     label: 'Vrienden',        desc: 'Volg & bekijk',        view: 'profile-friends' },
  { ic: 'trophy',   label: 'Leaderboard',     desc: 'Globale ranglijst',    view: 'profile-leaderboard' },
]

export default function ProfileHub({ currentUser, setCurrentView, refreshTrigger }: ProfileHubProps) {
  const [stats, setStats] = useState<HeroStats | null>(null)
  // war-room kaarttekst volgt de in-app configuratie (doel + oefening);
  // null = nog geen eigen protocol → "stel je doel in"
  const [warRoom, setWarRoom] = useState<{ goal: number; exercise: string } | null>(null)
  const [requestCount, setRequestCount] = useState(0)

  useEffect(() => {
    if (!currentUser) return
    let active = true
    listIncomingRequests(currentUser).then(r => { if (active) setRequestCount(r.length) })
    return () => { active = false }
  }, [currentUser, refreshTrigger])

  useEffect(() => {
    fetchWarRoomConfig(currentUser).then(cfg => {
      if (cfg) setWarRoom({ goal: cfg.goal, exercise: cfg.exercise })
      else if (currentUser === 'Aryan') setWarRoom({ goal: DEFAULT_WAR_ROOM_CONFIG.goal, exercise: DEFAULT_WAR_ROOM_CONFIG.exercise })
      else setWarRoom(null)
    })
  }, [currentUser])

  useEffect(() => {
    const fetch = async () => {
      const today = new Date()
      const thisMonday = startOfWeek(today)

      const [{ data: bio }, { data: weekLogs }, { data: priorLogs }, { data: allLogs }] = await Promise.all([
        // weekly goal (mirrors useTitanData / UnifiedCalendar default of 4)
        supabase.from('user_bio').select('weekly_goal').eq('username', currentUser).maybeSingle(),
        // this week's logs — for session count + PR detection
        supabase.from('logs').select('datum, oefening_naam, sets_data')
          .eq('username', currentUser)
          .gte('datum', toLocalDateString(thisMonday))
          .lte('datum', toLocalDateString(addDays(thisMonday, 6))),
        // all-time max per exercise BEFORE this week — PR benchmark
        supabase.from('logs').select('oefening_naam, sets_data')
          .eq('username', currentUser)
          .lt('datum', toLocalDateString(thisMonday)),
        // every workout date ever — for the day-streak
        supabase.from('logs').select('datum')
          .eq('username', currentUser)
          .order('datum', { ascending: false }),
      ])

      const weeklyGoal = bio?.weekly_goal || 4

      // Sessions this week = distinct dates with a log
      const weekDates = new Set<string>((weekLogs || []).map(l => l.datum))
      const sessions = weekDates.size

      // PR's this week = exercises whose top lift this week beats their all-time prior max
      const priorMax: Record<string, number> = {}
      priorLogs?.forEach(log => {
        const m = maxWeight(log.sets_data)
        if (m > (priorMax[log.oefening_naam] || 0)) priorMax[log.oefening_naam] = m
      })
      // Chronologisch: een PR telt alleen als hij een eerder record verbetert
      // (ook een eerder record van eerder deze week). Een eerste log is geen PR.
      const newPRs: Record<string, number> = {}
      const running: Record<string, number> = { ...priorMax }
      ;[...(weekLogs || [])]
        .sort((a, b) => String(a.datum).localeCompare(String(b.datum)))
        .forEach(log => {
          const name = log.oefening_naam
          const m = maxWeight(log.sets_data)
          const best = running[name] || 0
          if (best > 0 && m > best) newPRs[name] = m
          if (m > best) running[name] = m
        })
      const prs = Object.keys(newPRs).length

      // Day-streak = consecutive days with a workout, ending today or yesterday
      // (so it doesn't reset just because you haven't lifted yet today).
      const allDates = new Set<string>((allLogs || []).map(l => l.datum))
      let streak = 0
      let cursor = today
      if (!allDates.has(toLocalDateString(cursor))) cursor = addDays(cursor, -1)
      while (allDates.has(toLocalDateString(cursor))) {
        streak++
        cursor = addDays(cursor, -1)
      }

      setStats({ streak, sessions, weeklyGoal, prs })
    }
    fetch()
  }, [currentUser, refreshTrigger])

  const heroStats: { v: string; label: string; gold?: boolean }[] = [
    { v: stats ? String(stats.streak) : '—', label: 'Dag-streak' },
    { v: stats ? `${stats.sessions}/${stats.weeklyGoal}` : '—', label: 'Sessies week' },
    { v: stats ? String(stats.prs) : '—', label: "PR's", gold: true },
  ]

  return (
    <div className="page stack">
      {/* ── Athlete identity hero ── */}
      <div className="card anim-up" style={{ padding: 'var(--cardpad)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 999, flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-num)', fontWeight: 700, fontSize: 24, color: 'var(--accent-2)',
            background: 'var(--accent-soft)', border: '1px solid var(--accent-line)',
            boxShadow: '0 0 18px var(--accent-glow)',
          }}>{currentUser[0]}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <Eyebrow>Atleet</Eyebrow>
            <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 3 }}>{currentUser}</h1>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'stretch', marginTop: 16, paddingTop: 15, borderTop: '1px solid var(--line)' }}>
          {heroStats.map((s, i) => (
            <div key={s.label} style={{ display: 'contents' }}>
              {i > 0 && <div style={{ width: 1, background: 'var(--line)', margin: '2px 0' }} />}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                <span className="num" style={{ fontSize: 26, lineHeight: 1, color: s.gold ? 'var(--gold)' : 'var(--text)' }}>{s.v}</span>
                <span className="stat-label" style={{ fontSize: 8.5 }}>{s.label}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Weekly chart with metric toggle (reskinned separately) ── */}
      <WeeklyChart currentUser={currentUser} refreshTrigger={refreshTrigger} />

      {/* ── Tile grid ── */}
      <div className="anim-up d2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 11 }}>
        {TILES.map(tl => (
          <button
            key={tl.view}
            className="tile"
            onClick={() => setCurrentView(tl.view)}
            style={{ position: 'relative', ...(tl.gold ? { borderColor: 'rgba(245,180,60,0.2)' } : {}) }}
          >
            <div className="tile-ic" style={tl.gold ? { background: 'var(--gold-soft)', color: 'var(--gold)' } : undefined}>
              <Icon name={tl.ic} size={20} />
            </div>
            <p style={{ fontWeight: 600, fontSize: 14.5 }}>{tl.label}</p>
            <p className="sub" style={{ color: 'var(--text-3)', fontSize: 11.5, marginTop: 2 }}>{tl.desc}</p>
            {tl.view === 'profile-friends' && requestCount > 0 && (
              <span style={{
                position: 'absolute', top: 12, right: 12, minWidth: 20, height: 20, padding: '0 5px',
                borderRadius: 999, background: 'var(--red)', color: '#fff', fontSize: 11, fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {requestCount > 9 ? '9+' : requestCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── War Room ── */}
      <button
        className="tile anim-up d3"
        onClick={() => setCurrentView('road-to-180')}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 13,
          borderColor: 'rgba(245,180,60,0.2)',
        }}
      >
        <div className="tile-ic" style={{ background: 'var(--gold-soft)', color: 'var(--gold)', marginBottom: 0, flexShrink: 0 }}>
          <Icon name="swords" size={20} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontWeight: 600, fontSize: 14.5 }}>War Room</p>
          <p className="sub" style={{ color: 'var(--text-3)', fontSize: 11.5, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {warRoom ? `${warRoom.exercise} · jouw protocol naar het doel` : 'Stel je doel in en bouw je protocol'}
          </p>
        </div>
        {warRoom && (
          <span className="num gold" style={{ fontSize: 19, flexShrink: 0 }}>
            {warRoom.goal}<span style={{ fontSize: 11, color: 'var(--text-3)' }}>kg</span>
          </span>
        )}
        <Icon name="chevR" size={17} color="var(--text-4)" style={{ flexShrink: 0 }} />
      </button>
    </div>
  )
}
