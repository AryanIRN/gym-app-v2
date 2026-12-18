'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon, TitanMark } from '@/app/components/ui/titan'
import CountUp from '@/app/components/ui/CountUp'
import { useBackHandler } from '@/app/hooks/useBackHandler'
import { loadWrapped, type WrappedData } from '@/lib/wrappedData'
import { MONTHS, WEEKDAYS, type WrappedStats, type PeerEntry } from '@/lib/wrapped'
import { renderWrappedCard } from '@/lib/wrappedCard'
import { shareImage, type ShareResult } from '@/lib/shareImage'
import { nl, volume as fmtVolume } from '@/lib/format'
import { shortDate } from '@/lib/date'
import { haptic } from '@/lib/haptics'

interface Slide { id: string; ms: number; node: React.ReactNode }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const TOD: Record<string, string> = { ochtend: "'s ochtends", middag: "'s middags", avond: "'s avonds", nacht: "'s nachts" }

/** Verschuivende gloed achter het verhaal: per dia een andere compositie. */
const BLOBS: [string, string][] = [
  ['translate(38%, -18%) scale(1.2)', 'translate(-40%, 58%) scale(0.9)'],
  ['translate(-30%, -10%) scale(1)', 'translate(36%, 62%) scale(1.15)'],
  ['translate(30%, 40%) scale(1.3)', 'translate(-44%, -20%) scale(0.8)'],
  ['translate(-38%, 50%) scale(1.15)', 'translate(40%, -26%) scale(1)'],
]

function Rise({ d = 0, children, className = '', style }: { d?: number; children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return <div className={`wr-rise ${className}`} style={{ ...style, ['--d' as string]: `${d}ms` }}>{children}</div>
}

function Big({ children, small }: { children: React.ReactNode; small?: boolean }) {
  return <div className={small ? 'wr-big wr-big-s' : 'wr-big'}>{children}</div>
}

/* ── de dia's ─────────────────────────────────────────────────────────── */

function Intro({ year, loading, error, onRetry }: { year: number; loading: boolean; error: boolean; onRetry: () => void }) {
  return (
    <div className="wr-center">
      <Rise d={0}><TitanMark size={54} /></Rise>
      <Rise d={120}><p className="wr-eyebrow">Jouw jaar onder de stang</p></Rise>
      <Rise d={220}><div className="wr-year">{year}</div></Rise>
      <Rise d={420}>
        {error ? (
          <div style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
            <p className="wr-copy">Je jaar laden lukte niet.</p>
            <button className="btn btn-soft btn-sm" onClick={onRetry}><Icon name="refresh" size={14} /> Opnieuw</button>
          </div>
        ) : (
          <p className={`wr-copy ${loading ? 'wr-pulse' : ''}`}>{loading ? 'Je jaar wordt berekend…' : 'Tik om te beginnen'}</p>
        )}
      </Rise>
    </div>
  )
}

function Days({ s }: { s: WrappedStats }) {
  const hours = s.minutes ? Math.round(s.minutes / 60) : 0
  return (
    <div className="wr-body">
      <Rise d={0}><p className="wr-eyebrow">Trainingsdagen</p></Rise>
      <Rise d={100}><Big><CountUp value={s.days} duration={1400} format={n => nl(n, 0)} /></Big></Rise>
      <Rise d={260}><p className="wr-lead">dagen stond je in de gym.</p></Rise>
      <Rise d={1500}>
        <p className="wr-copy">In <b>{s.weeks}</b> van de {s.weeksElapsed} weken heb je getraind.</p>
        {hours > 0 && <p className="wr-copy">Samen goed voor <b>{nl(hours, 0)} uur</b> onder de stang.</p>}
      </Rise>
    </div>
  )
}

function Months({ s }: { s: WrappedStats }) {
  const max = Math.max(1, ...s.months)
  const best = s.bestMonth ?? 0
  return (
    <div className="wr-body">
      <Rise d={0}><p className="wr-eyebrow">Maand voor maand</p></Rise>
      <Rise d={80}><h2 className="wr-title">{cap(MONTHS[best])} was jouw maand</h2></Rise>
      <Rise d={160}><p className="wr-copy"><b>{s.months[best]}</b> trainingsdagen. Niemand hield je tegen.</p></Rise>
      <div className="wr-bars" aria-hidden="true">
        {s.months.map((n, i) => (
          <div key={i} className="wr-bar-col">
            <div className={`wr-bar ${i === best ? 'on' : ''}`} style={{ height: `${Math.max(3, (n / max) * 100)}%`, ['--d' as string]: `${300 + i * 70}ms` }}>
              {i === best && <span className="wr-bar-n">{n}</span>}
            </div>
            <span className={`wr-bar-l ${i === best ? 'on' : ''}`}>{MONTHS[i][0].toUpperCase()}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function Volume({ s }: { s: WrappedStats }) {
  const tonnes = s.volume >= 1000
  const v = tonnes ? s.volume / 1000 : s.volume
  return (
    <div className="wr-body">
      <Rise d={0}><p className="wr-eyebrow">Totaal getild</p></Rise>
      <Rise d={100}>
        <Big small={nl(Math.round(v * 10) / 10, 1).length > 3}><CountUp value={Math.round(v * 10) / 10} duration={1600} format={n => nl(n, tonnes ? 1 : 0)} /><span className="wr-unit">{tonnes ? 'ton' : 'kg'}</span></Big>
      </Rise>
      <Rise d={260}><p className="wr-lead">{nl(s.sets, 0)} sets · {nl(s.reps, 0)} reps</p></Rise>
      {s.comparison && (
        <Rise d={1800} className="wr-compare">
          <span className="wr-emoji">{s.comparison.emoji}</span>
          <p className="wr-copy" style={{ margin: 0 }}>Dat is net zo zwaar als <b>{nl(s.comparison.count, 1)} {s.comparison.label}</b>.</p>
        </Rise>
      )}
    </div>
  )
}

function Favourite({ s }: { s: WrappedStats }) {
  const t = s.topExercise!
  return (
    <div className="wr-body">
      <Rise d={0}><p className="wr-eyebrow">Je favoriete oefening</p></Rise>
      <Rise d={120}><div className="wr-name">{t.naam}</div></Rise>
      <Rise d={420}><p className="wr-lead"><b>{nl(t.sets, 0)} sets</b> verdeeld over {nl(t.days, 0)} dagen.</p></Rise>
      <Rise d={700}><p className="wr-copy">Van de {nl(s.exercises, 0)} oefeningen die je dit jaar deed, kwam je hier het vaakst op terug.</p></Rise>
    </div>
  )
}

function Heaviest({ s }: { s: WrappedStats }) {
  const h = s.heaviest!
  return (
    <div className="wr-body">
      <Rise d={0}><p className="wr-eyebrow">Je zwaarste lift</p></Rise>
      <Rise d={100}><Big small={nl(h.weight).length > 3}><CountUp value={h.weight} duration={1300} /><span className="wr-unit">kg</span></Big></Rise>
      <Rise d={300}><p className="wr-lead">{h.naam} <span style={{ color: 'var(--text-3)' }}>×</span> {h.reps}</p></Rise>
      <Rise d={500}><p className="wr-copy">Op {shortDate(h.datum, true)}. Die dag vergeet je niet.</p></Rise>
    </div>
  )
}

function Records({ s }: { s: WrappedStats }) {
  const p = s.bestProgress
  return (
    <div className="wr-body">
      <Rise d={0}><p className="wr-eyebrow">Records gebroken</p></Rise>
      <Rise d={100}><Big><CountUp value={s.prs} duration={1200} format={n => nl(n, 0)} /></Big></Rise>
      <Rise d={260}><p className="wr-lead">keer ging je zwaarder dan ooit.</p></Rise>
      {p && (
        <Rise d={900} className="wr-card">
          <p className="wr-mini">Grootste sprong</p>
          <p className="wr-card-t">{p.naam}</p>
          <div className="wr-jump">
            <span className="num">{nl(p.from)}</span>
            <span className="wr-arrow"><Icon name="arrowR" size={22} /></span>
            <span className="num" style={{ color: 'var(--accent-text)' }}>{nl(p.to)} kg</span>
            <span className="wr-plus">+{nl(p.to - p.from)}</span>
          </div>
        </Rise>
      )}
    </div>
  )
}

function Rhythm({ s }: { s: WrappedStats }) {
  const rows: { icon: string; label: string; value: string }[] = [
    { icon: 'flame', label: 'Langste reeks', value: `${s.weekStreak} ${s.weekStreak === 1 ? 'week' : 'weken'} op rij` },
  ]
  if (s.topWeekday !== null) rows.push({ icon: 'calendar', label: 'Favoriete dag', value: cap(WEEKDAYS[s.topWeekday]) })
  if (s.timeOfDay) rows.push({ icon: 'clock', label: 'Meestal', value: cap(TOD[s.timeOfDay]) })
  if (s.cardioDays > 0) rows.push({ icon: 'heart', label: 'Cardio', value: `${s.cardioDays} dagen${s.cardioMinutes ? ` · ${nl(s.cardioMinutes, 0)} min` : ''}${s.cardioTop ? ` · vooral ${s.cardioTop.toLowerCase()}` : ''}` })
  return (
    <div className="wr-body">
      <Rise d={0}><p className="wr-eyebrow">Jouw ritme</p></Rise>
      <Rise d={80}><h2 className="wr-title">Zo ziet jouw trainingsweek eruit</h2></Rise>
      <div className="wr-rows">
        {rows.map((r, i) => (
          <Rise key={r.label} d={300 + i * 220} className="wr-row">
            <span className="wr-row-ic"><Icon name={r.icon} size={20} color="var(--accent-text)" /></span>
            <div>
              <p className="wr-mini">{r.label}</p>
              <p className="wr-row-v">{r.value}</p>
            </div>
          </Rise>
        ))}
      </div>
    </div>
  )
}

function Friends({ peers }: { peers: PeerEntry[] }) {
  const pos = peers.findIndex(p => p.me) + 1
  const shown = peers.slice(0, 6)
  const meOutside = pos > 6
  return (
    <div className="wr-body">
      <Rise d={0}><p className="wr-eyebrow">Jij vs. je vrienden</p></Rise>
      <Rise d={80}><h2 className="wr-title">{pos === 1 ? 'Jij bent de nummer 1' : `Plek ${pos} van ${peers.length}`}</h2></Rise>
      <Rise d={160}><p className="wr-copy">Op trainingsdagen dit jaar.</p></Rise>
      <div className="wr-rank">
        {[...shown.map((p, i) => ({ p, rank: i + 1 })), ...(meOutside ? [{ p: peers[pos - 1], rank: pos }] : [])].map(({ p, rank }, i) => (
          <Rise key={p.name} d={320 + i * 140} className={`wr-rank-row ${p.me ? 'me' : ''}`}>
            <span className={`wr-rank-n r${rank}`}>{rank}</span>
            <span className="wr-rank-name">{p.me ? `${p.name} (jij)` : p.name}</span>
            <span className="wr-rank-v"><b className="num">{p.days}</b> d</span>
          </Rise>
        ))}
      </div>
    </div>
  )
}

function PersonaSlide({ s }: { s: WrappedStats }) {
  return (
    <div className="wr-center">
      <Rise d={0}><p className="wr-eyebrow">Jouw TITAN-type</p></Rise>
      <Rise d={200}><p className="wr-copy">Dit jaar was jij…</p></Rise>
      <Rise d={900} className="wr-persona"><div className="wr-persona-t">{s.persona.title}</div></Rise>
      <Rise d={1300}><p className="wr-lead" style={{ maxWidth: 320, textAlign: 'center' }}>{s.persona.text}</p></Rise>
    </div>
  )
}

function ShareSlide({ s, user, onRestart }: { s: WrappedStats; user: string; onRestart: () => void }) {
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null)
  const [failed, setFailed] = useState(false)
  const [status, setStatus] = useState<ShareResult | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    let url: string | null = null
    renderWrappedCard(s, user).then(
      blob => {
        if (!alive) return
        url = URL.createObjectURL(blob)
        setCard({ blob, url })
      },
      () => { if (alive) setFailed(true) },
    )
    return () => { alive = false; if (url) URL.revokeObjectURL(url) }
  }, [s, user])
  const blob = card?.blob ?? null
  const url = card?.url ?? null

  const share = async () => {
    if (!blob || busy) return
    setBusy(true)
    haptic('tap')
    const r = await shareImage(blob, `titan-wrapped-${s.year}.png`, `Mijn ${s.year} in TITAN 💪`)
    setStatus(r)
    setBusy(false)
  }

  return (
    <div className="wr-body wr-share">
      <Rise d={0}><p className="wr-eyebrow">Deel je jaar</p></Rise>
      <Rise d={100} className="wr-preview">
        {url
          // blob-URL van het canvas: next/image heeft hier niets te optimaliseren
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={url} alt={`Jouw TITAN Wrapped ${s.year}: ${s.days} trainingsdagen, ${fmtVolume(s.volume).value} ${fmtVolume(s.volume).unit} getild, type ${s.persona.title}`} />
          : <div className={`wr-preview-ph ${failed ? '' : 'wr-pulse'}`}>{failed ? 'Kaart maken lukte niet' : 'Kaart maken…'}</div>}
      </Rise>
      <Rise d={250} className="wr-actions">
        <button className="btn btn-primary btn-lg btn-block" onClick={share} disabled={!blob || busy}>
          <Icon name="send" size={18} /> {busy ? 'Even geduld…' : 'Delen'}
        </button>
        <button className="btn btn-ghost btn-block" onClick={onRestart}>
          <Icon name="refresh" size={16} /> Opnieuw bekijken
        </button>
        <p className="wr-status" role="status">
          {status === 'downloaded' && 'Opgeslagen in je downloads.'}
          {status === 'unsupported' && 'Delen kan pas na de volgende app-update. Maak nu even een screenshot.'}
          {status === 'failed' && 'Delen lukte niet. Probeer het nog eens.'}
        </p>
      </Rise>
    </div>
  )
}

function Empty({ year, onClose }: { year: number; onClose: () => void }) {
  return (
    <div className="wr-center">
      <Rise d={0}><p className="wr-eyebrow">{year}</p></Rise>
      <Rise d={120}><h2 className="wr-title" style={{ textAlign: 'center' }}>Nog niks gelogd dit jaar</h2></Rise>
      <Rise d={240}><p className="wr-copy" style={{ textAlign: 'center' }}>Log je eerste training en kom terug. Dan staat hier jouw jaar.</p></Rise>
      <Rise d={360}><button className="btn btn-primary" onClick={onClose}>Aan de slag</button></Rise>
    </div>
  )
}

/* ── het verhaal ──────────────────────────────────────────────────────── */

export default function Wrapped({ user, year, onClose }: { user: string; year: number; onClose: () => void }) {
  const [data, setData] = useState<WrappedData | null>(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [reduce] = useState(() =>
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    let alive = true
    loadWrapped(user, year).then(d => { if (alive) setData(d) }, () => { if (alive) setError(true) })
    return () => { alive = false }
  }, [user, year, attempt])

  const retry = useCallback(() => { setError(false); setAttempt(a => a + 1) }, [])
  useBackHandler(true, onClose)

  const slides: Slide[] = useMemo(() => {
    const intro: Slide = { id: 'intro', ms: 3800, node: <Intro year={year} loading={!data && !error} error={error} onRetry={retry} /> }
    if (!data) return [intro]
    const s = data.stats
    if (s.days === 0) return [intro, { id: 'empty', ms: 0, node: <Empty year={year} onClose={onClose} /> }]
    const list: Slide[] = [intro, { id: 'days', ms: 6500, node: <Days s={s} /> }]
    if (s.days >= 3) list.push({ id: 'months', ms: 6500, node: <Months s={s} /> })
    if (s.volume > 0) list.push({ id: 'volume', ms: 7000, node: <Volume s={s} /> })
    if (s.topExercise) list.push({ id: 'fav', ms: 6000, node: <Favourite s={s} /> })
    if (s.heaviest) list.push({ id: 'heavy', ms: 6000, node: <Heaviest s={s} /> })
    if (s.prs > 0 || s.bestProgress) list.push({ id: 'prs', ms: 6500, node: <Records s={s} /> })
    list.push({ id: 'rhythm', ms: 7000, node: <Rhythm s={s} /> })
    if (data.peers) list.push({ id: 'friends', ms: 7500, node: <Friends peers={data.peers} /> })
    list.push({ id: 'persona', ms: 7000, node: <PersonaSlide s={s} /> })
    list.push({ id: 'share', ms: 0, node: <ShareSlide s={s} user={user} onRestart={() => setIndex(1)} /> })
    return list
  }, [data, error, year, user, onClose, retry])

  const last = slides.length - 1
  const current = slides[Math.min(index, last)]
  const auto = !reduce && current.ms > 0 && index < last && !(index === 0 && !data)

  const go = useCallback((dir: 1 | -1) => {
    const n = Math.max(0, Math.min(last, index + dir))
    if (n === index) return
    haptic('tap')
    setIndex(n)
  }, [index, last])

  // het type-moment: een stevige tik
  useEffect(() => { if (current.id === 'persona') haptic('pr') }, [current.id])

  // toetsenbord
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(1) }
      else if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [go])

  // tikken: links terug, rechts verder; vasthouden pauzeert; omlaag vegen sluit
  const press = useRef<{ x: number; y: number; t: number; held: boolean; timer: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a, img')) return
    const timer = window.setTimeout(() => { if (press.current) { press.current.held = true; setPaused(true) } }, 220)
    press.current = { x: e.clientX, y: e.clientY, t: Date.now(), held: false, timer }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const p = press.current
    press.current = null
    if (!p) return
    window.clearTimeout(p.timer)
    if (p.held) { setPaused(false); return }
    const dy = e.clientY - p.y, dx = e.clientX - p.x
    if (dy > 90 && Math.abs(dy) > Math.abs(dx)) { onClose(); return }
    if (Math.abs(dx) > 60) { go(dx < 0 ? 1 : -1); return }
    const w = (e.currentTarget as HTMLElement).clientWidth
    go(e.clientX < w * 0.3 ? -1 : 1)
  }
  const onPointerCancel = () => {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
    setPaused(false)
  }

  const blobs = BLOBS[index % BLOBS.length]

  if (typeof document === 'undefined') return null
  return createPortal(
    <div
      className="wr"
      role="dialog"
      aria-modal="true"
      aria-label={`TITAN Wrapped ${year}`}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={e => e.preventDefault()}
    >
      <div className="wr-blob a" style={{ transform: blobs[0] }} />
      <div className="wr-blob b" style={{ transform: blobs[1] }} />

      <div className="wr-top">
        <div className="wr-bars-top" aria-hidden="true">
          {slides.map((sl, i) => (
            <span key={sl.id} className="wr-seg">
              <span
                key={i === index ? `on-${index}` : 'x'}
                className={`wr-seg-fill ${i < index ? 'done' : ''} ${i === index ? (auto ? 'run' : data ? 'done' : '') : ''}`}
                style={i === index && auto ? { animationDuration: `${current.ms}ms`, animationPlayState: paused ? 'paused' : 'running' } : undefined}
                onAnimationEnd={i === index && auto ? () => go(1) : undefined}
              />
            </span>
          ))}
        </div>
        <div className="wr-head">
          <TitanMark size={20} />
          <span className="wr-head-t">TITAN <span>Wrapped</span></span>
          <span className="wr-head-y">{year}</span>
          <button className="wr-x" onClick={onClose} aria-label="Sluiten"><Icon name="x" size={20} /></button>
        </div>
      </div>

      <div className="wr-stage" key={current.id} aria-live="polite">
        {current.node}
      </div>

      {index < last && index > 0 && (
        <p className="wr-hint" aria-hidden="true">{paused ? 'Gepauzeerd' : 'Tik voor verder'}</p>
      )}
    </div>,
    document.body,
  )
}
