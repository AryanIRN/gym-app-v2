'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { toLocalDateString } from '@/lib/date'
import { Icon, Eyebrow, IconBadge, SectionHead, ListRow, Ring } from '@/app/components/ui/titan'
import WeeklyChart from './WeeklyChart'
import MuscleCard from './MuscleCard'
import { DEFAULT_WAR_ROOM_CONFIG, fetchWarRoomConfig } from '@/app/components/features/workout/RoadTo180/config'
import { listIncomingRequests } from '@/lib/friends'
import { countNewHighFives } from '@/lib/feed'
import CountUp from '@/app/components/ui/CountUp'
import { openWrapped, wrappedYear } from '@/lib/wrapped'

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

type Tone = 'neutral' | 'accent' | 'gold'
interface Entry { ic: string; label: string; desc: string; view: string; tone?: Tone }

/* Profiel in drie groepen: sociaal eerst (daar draait de app om). */
const GROUPS: { title: string; icon: string; items: Entry[] }[] = [
  { title: 'Sociaal', icon: 'user', items: [
    { ic: 'hand',     label: 'Activiteit',      desc: 'Trainingen en PR\'s van je vrienden', view: 'profile-feed', tone: 'accent' },
    { ic: 'user',     label: 'Vrienden',        desc: 'Volg en bekijk elkaars trainingen', view: 'profile-friends', tone: 'accent' },
    { ic: 'trophy',   label: 'Ranglijst',       desc: 'Wie tilt het meest?',              view: 'profile-leaderboard', tone: 'accent' },
  ] },
  { title: 'Prestaties', icon: 'award', items: [
    { ic: 'sparkles', label: `Wrapped ${wrappedYear()}`, desc: 'Jouw jaar in één verhaal', view: '#wrapped', tone: 'accent' },
    { ic: 'trophy',   label: 'Records',         desc: 'Hall of Fame',             view: 'profile-prs', tone: 'gold' },
    { ic: 'award',    label: 'Badges',          desc: 'Prestaties en mijlpalen',  view: 'profile-badges', tone: 'gold' },
    { ic: 'book',     label: 'Oefeningen',      desc: 'Codex en progressie',      view: 'profile-codex' },
    { ic: 'calendar', label: 'Kalender',        desc: 'Al je bezoeken',           view: 'profile-calendar' },
  ] },
  { title: 'Beheer', icon: 'settings', items: [
    { ic: 'layers',   label: "Schema's",        desc: 'Templates',                view: 'profile-templates' },
    { ic: 'dumbbell', label: 'Mijn oefeningen', desc: 'Toevoegen en bewerken',    view: 'profile-exercises' },
    { ic: 'chart',    label: 'Gewicht',         desc: 'Log en grafiek',           view: 'profile-weight' },
    { ic: 'copy',     label: 'Exporteren',      desc: 'Al je trainingen, voor AI of spreadsheet', view: 'profile-export' },
  ] },
]

export default function ProfileHub({ currentUser, setCurrentView, refreshTrigger }: ProfileHubProps) {
  const [stats, setStats] = useState<HeroStats | null>(null)
  // war-room kaarttekst volgt de in-app configuratie (doel + oefening);
  // null = nog geen eigen protocol → "stel je doel in"
  const [warRoom, setWarRoom] = useState<{ goal: number; exercise: string } | null>(null)
  const [requestCount, setRequestCount] = useState(0)
  const [newFives, setNewFives] = useState(0)

  useEffect(() => {
    if (!currentUser) return
    let active = true
    listIncomingRequests(currentUser).then(r => { if (active) setRequestCount(r.length) })
    countNewHighFives(currentUser).then(n => { if (active) setNewFives(n) }).catch(() => {})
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

  const heroStats: { v: number | null; label: string; gold?: boolean }[] = [
    { v: stats ? stats.streak : null, label: 'Dag-streak' },
    { v: stats ? stats.prs : null, label: "PR's deze week", gold: true },
  ]

  return (
    <div className="page stack">
      {/* ── Athlete identity hero ── */}
      <div className="card anim-up" style={{ padding: 'var(--cardpad)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="avatar" style={{
            width: 56, height: 56, fontSize: 24, color: 'var(--accent-text)',
            background: 'var(--accent-soft)', borderColor: 'var(--accent-line)',
          }}>{currentUser[0]}</div>
          <div className="row-main">
            <Eyebrow>Atleet</Eyebrow>
            <h1 className="title-card" style={{ marginTop: 3 }}>{currentUser}</h1>
          </div>
          {/* weekdoel als ring */}
          {stats && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }} aria-label={`${stats.sessions} van ${stats.weeklyGoal} sessies deze week`}>
              <Ring pct={(stats.sessions / (stats.weeklyGoal || 4)) * 100} size={52} stroke={5} color={stats.sessions >= stats.weeklyGoal ? 'var(--gold)' : 'var(--accent)'}>
                <span className="num" style={{ fontSize: 16, color: 'var(--text)' }}>{stats.sessions}<span style={{ fontSize: 11, color: 'var(--text-3)' }}>/{stats.weeklyGoal}</span></span>
              </Ring>
              <span className="stat-label">Weekdoel</span>
            </div>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'stretch', marginTop: 16, paddingTop: 15, borderTop: '1px solid var(--line)' }}>
          {heroStats.map((s, i) => (
            <div key={s.label} style={{ display: 'contents' }}>
              {i > 0 && <div style={{ width: 1, background: 'var(--line)', margin: '2px 0' }} />}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                <span className="num" style={{ fontSize: 26, lineHeight: 1, color: s.gold ? 'var(--gold-text)' : 'var(--text)' }}>{s.v === null ? '—' : <CountUp value={s.v} />}</span>
                <span className="stat-label">{s.label}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Spierkaart: wat heb je deze week geraakt (en wat vergeten) ── */}
      <MuscleCard currentUser={currentUser} refreshTrigger={refreshTrigger} onOpen={() => setCurrentView('profile-muscles')} />

      {/* ── Weekly chart with metric toggle (reskinned separately) ── */}
      <WeeklyChart currentUser={currentUser} refreshTrigger={refreshTrigger} />

      {/* ── War Room: eigen doel, uitgelicht ── */}
      <button className="card tap anim-up d2 row" onClick={() => setCurrentView('road-to-180')} style={{ width: '100%', textAlign: 'left', fontFamily: 'var(--font-ui)', color: 'var(--text)', cursor: 'pointer' }}>
        <IconBadge icon="swords" tone="gold" />
        <div className="row-main">
          <p className="row-title">War Room</p>
          <p className="row-meta" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {warRoom ? `${warRoom.exercise} · jouw protocol naar het doel` : 'Stel je doel in en bouw je protocol'}
          </p>
        </div>
        {warRoom && (
          <span className="num" style={{ fontSize: 19, flexShrink: 0, color: 'var(--gold-text)' }}>
            {warRoom.goal}<span style={{ fontSize: 11, color: 'var(--text-3)' }}>kg</span>
          </span>
        )}
        <Icon name="chevR" size={16} color="var(--text-3)" />
      </button>

      {/* ── Gegroepeerde lijsten ── */}
      {GROUPS.map((g, gi) => (
        <div key={g.title} className={`anim-up d${Math.min(gi + 3, 5)}`}>
          <div style={{ paddingBottom: 'var(--s-2)' }}>
            <SectionHead>{g.title}</SectionHead>
          </div>
          <div className="card list">
            {g.items.map(it => (
              <ListRow
                key={it.view}
                icon={it.ic}
                tone={it.tone}
                title={it.label}
                meta={it.desc}
                onClick={() => (it.view === '#wrapped' ? openWrapped() : setCurrentView(it.view))}
                right={it.view === 'profile-friends' && requestCount > 0
                  ? <span className="count-badge" aria-label={`${requestCount} vriendverzoeken`}>{requestCount > 9 ? '9+' : requestCount}</span>
                  : it.view === 'profile-feed' && newFives > 0
                  ? <span className="count-badge" style={{ background: 'var(--accent)', color: 'var(--on-accent)' }} aria-label={`${newFives} nieuwe high-fives`}>{newFives > 9 ? '9+' : newFives}</span>
                  : undefined}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
