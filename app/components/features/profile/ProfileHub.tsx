'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { toLocalDateString } from '@/lib/date'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import WeeklyChart from './WeeklyChart'
import { DEFAULT_WAR_ROOM_CONFIG, fetchWarRoomConfig } from '@/app/components/features/workout/RoadTo180/config'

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
  { ic: 'trophy',   label: 'Records',         desc: 'Hall of Fame',         view: 'profile-prs', gold: true },
  { ic: 'layers',   label: "Schema's",        desc: 'Templates',            view: 'profile-templates' },
  { ic: 'dumbbell', label: 'Mijn oefeningen', desc: 'Beheer & bewerk',      view: 'profile-exercises' },
  { ic: 'trophy',   label: 'Leaderboard',     desc: 'Globale ranglijst',    view: 'profile-leaderboard' },
]

export default function ProfileHub({ currentUser, setCurrentView, refreshTrigger }: ProfileHubProps) {
  const [stats, setStats] = useState<HeroStats | null>(null)
  // war-room kaarttekst volgt de in-app configuratie (doel + oefening)
  const [warRoom, setWarRoom] = useState({
    goal: DEFAULT_WAR_ROOM_CONFIG.goal,
    exercise: DEFAULT_WAR_ROOM_CONFIG.exercise,
  })

  useEffect(() => {
    if (currentUser !== 'Aryan') return
    fetchWarRoomConfig(currentUser).then(cfg => setWarRoom({ goal: cfg.goal, exercise: cfg.exercise }))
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
      const newPRs: Record<string, number> = {}
      weekLogs?.forEach(log => {
        const m = maxWeight(log.sets_data)
        const benchmark = priorMax[log.oefening_naam] || 0
        if (m > benchmark && m > (newPRs[log.oefening_naam] || 0)) newPRs[log.oefening_naam] = m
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
            style={tl.gold ? { borderColor: 'rgba(245,180,60,0.2)' } : undefined}
          >
            <div className="tile-ic" style={tl.gold ? { background: 'var(--gold-soft)', color: 'var(--gold)' } : undefined}>
              <Icon name={tl.ic} size={20} />
            </div>
            <p style={{ fontWeight: 600, fontSize: 14.5 }}>{tl.label}</p>
            <p className="sub" style={{ color: 'var(--text-3)', fontSize: 11.5, marginTop: 2 }}>{tl.desc}</p>
          </button>
        ))}
      </div>

      {/* ── War Room (Aryan-only) ── */}
      {currentUser === 'Aryan' && (
        <button
          className="card tap anim-up d3"
          onClick={() => setCurrentView('road-to-180')}
          style={{
            position: 'relative', overflow: 'hidden', textAlign: 'left',
            padding: '18px var(--cardpad)',
            background: 'linear-gradient(135deg, rgba(245,180,60,0.16), rgba(245,180,60,0.03) 50%), var(--bg-2)',
            borderColor: 'rgba(245,180,60,0.34)',
            boxShadow: '0 0 44px rgba(245,180,60,0.10)',
          }}
        >
          {/* decorative gold glow orb */}
          <div style={{
            position: 'absolute', top: '-55%', right: '-12%', width: 220, height: 220, borderRadius: '50%',
            background: 'var(--gold-glow)', filter: 'blur(72px)', opacity: 0.4, pointerEvents: 'none',
          }} />
          {/* faint oversized goal number behind everything */}
          <span className="num" style={{
            position: 'absolute', right: 14, bottom: -18, fontSize: 120, lineHeight: 1,
            color: 'rgba(245,180,60,0.07)', pointerEvents: 'none', zIndex: 0,
          }}>{warRoom.goal}</span>

          <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{
              width: 50, height: 50, borderRadius: 15, background: 'var(--gold-soft)',
              border: '1px solid rgba(245,180,60,0.35)', display: 'flex',
              alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              boxShadow: '0 0 26px var(--gold-glow)',
            }}>
              <Icon name="swords" size={23} color="var(--gold)" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Eyebrow color="var(--gold)">War Room</Eyebrow>
                <span className="eyebrow" style={{ color: 'var(--text-4)', fontSize: 8.5, letterSpacing: '0.16em' }}>alleen Aryan</span>
              </div>
              <p style={{ fontWeight: 700, fontSize: 19, fontStyle: 'italic', letterSpacing: '-0.02em', marginTop: 4 }}>Road to {warRoom.goal}</p>
              <p className="sub" style={{ color: 'var(--text-3)', fontSize: 11.5, marginTop: 2 }}>{warRoom.exercise} · het eindbaas-protocol</p>
            </div>
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              width: 34, height: 34, borderRadius: 999,
              background: 'var(--gold-soft)', border: '1px solid rgba(245,180,60,0.3)', color: 'var(--gold)',
            }}>
              <Icon name="chevR" size={17} />
            </div>
          </div>
        </button>
      )}
    </div>
  )
}
