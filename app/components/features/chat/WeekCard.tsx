'use client'
import { useEffect, useMemo, useState } from 'react'
import { DAYS, weekSets, type CoachDay } from '@/lib/coachSchema'
import { applyWeek, isActive, loadWeekState, planDays, undoWeek, type Undo, type WeekState } from '@/lib/weekPlan'
import { useToast } from '@/app/components/ui/Toast'
import { Icon } from '@/app/components/ui/titan'

/** Hele week uit een antwoord van de coach, met een knop die hem echt in je app zet. */
export default function WeekCard({ days, currentUser }: { days: CoachDay[]; currentUser: string }) {
  const [state, setState] = useState<WeekState | null | 'error'>(null)
  const [open, setOpen] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [undo, setUndo] = useState<Undo | null>(null)
  const toast = useToast()

  // de tekst van het bericht verandert niet meer, maar `days` is elke keer een nieuwe lijst
  const key = JSON.stringify(days)
  useEffect(() => {
    let live = true
    loadWeekState(currentUser).then(s => { if (live) setState(s ?? 'error') })
    return () => { live = false }
  }, [currentUser])

  const ready = state && state !== 'error' ? state : null
  const plan = useMemo(() => (ready ? planDays(JSON.parse(key) as CoachDay[], ready) : null), [ready, key])
  const active = !!ready && !!plan && isActive(plan, ready)
  const missing = [...new Set(plan?.flatMap(p => p.missing) ?? [])]
  const sets = weekSets(plan ? plan.map(p => ({ items: p.rows })) : days)
  const rest = DAYS.filter((_, i) => !days.some(d => d.day === i + 1))
  const fresh = plan?.filter(p => !p.existing).length ?? 0

  const reload = async () => { const s = await loadWeekState(currentUser); if (s) setState(s); return s }

  const save = async () => {
    setBusy(true)
    // net voor het opslaan opnieuw kijken: je week kan intussen veranderd zijn
    const now = await reload()
    const p = now && planDays(days, now)
    const res = now && p?.length ? await applyWeek(currentUser, p, now) : null
    if (res) { setUndo(res); await reload() }
    setBusy(false)
    toast({ message: res ? 'Je nieuwe week staat klaar' : navigator.onLine ? 'Opslaan mislukt. Je oude week staat er nog' : 'Hiervoor heb je internet nodig' })
  }
  const revert = async () => {
    if (!undo) return
    setBusy(true)
    const ok = await undoWeek(currentUser, undo)
    if (ok) { setUndo(null); await reload() }
    setBusy(false)
    toast({ message: ok ? 'Je oude week staat er weer' : 'Terugzetten mislukt. Probeer opnieuw' })
  }

  return (
    <div className="coach-schema coach-week">
      <div className="cw-strip" aria-hidden="true">
        {DAYS.map((d, i) => <span key={d} className={days.some(x => x.day === i + 1) ? 'on' : undefined}>{d.slice(0, 2)}</span>)}
      </div>
      {days.map(d => {
        const p = plan?.find(x => x.day === d.day)
        const items = p ? p.rows : d.items
        const isOpen = open === d.day
        return (
          <div key={d.day} className="cw-day">
            <button type="button" onClick={() => setOpen(isOpen ? null : d.day)} aria-expanded={isOpen}>
              <span className="cw-text">
                <small>{DAYS[d.day - 1]}</small>
                <b>{d.naam}</b>
              </span>
              <span className="cw-count">{items.length} {items.length === 1 ? 'oefening' : 'oefeningen'}</span>
              <Icon name="chevD" size={15} color="var(--text-3)" style={{ transform: isOpen ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} />
            </button>
            {isOpen && p?.existing && p.existing.naam !== d.naam && <p className="cw-note" style={{ margin: '0 0 2px' }}>Dit is je eigen schema &ldquo;{p.existing.naam}&rdquo;.</p>}
            {isOpen && <ul className="cw-items">{items.map(o => <li key={o.naam}><span>{o.naam}</span>{o.doel && <b className="num">{o.doel}</b>}</li>)}</ul>}
          </div>
        )
      })}
      {rest.length > 0 && <p className="cw-note">Rust op {rest.length > 1 ? `${rest.slice(0, -1).join(', ')} en ${rest.at(-1)}` : rest[0]}.</p>}
      {sets && <p className="cw-head">Sets per spier, per week</p>}
      {sets && (
        <dl className="cw-sets" aria-label="Sets per spier per week">
          {sets.map(s => <div key={s.label} className={s.sets ? undefined : 'zero'}><dt>{s.label}</dt><dd className="num">{s.sets}</dd></div>)}
        </dl>
      )}
      {missing.length > 0 && <p className="cw-note warn">Staat niet in de app en doet niet mee: {missing.join(', ')}.</p>}

      {state === 'error' ? (
        <button type="button" className="btn btn-soft btn-block btn-sm" onClick={() => { setState(null); loadWeekState(currentUser).then(s => setState(s ?? 'error')) }}>
          <Icon name="refresh" size={14} /> Je week laden mislukt. Opnieuw
        </button>
      ) : active ? (
        <div className="cw-done">
          <span><Icon name="checkCircle" size={16} /> Dit is je week</span>
          {undo && <button type="button" className="btn btn-ghost btn-sm" onClick={revert} disabled={busy}><Icon name="undo" size={14} /> {busy ? 'Bezig…' : 'Maak ongedaan'}</button>}
        </div>
      ) : (
        <>
          <button type="button" className="btn btn-primary btn-block" onClick={save} disabled={busy || !plan?.length}>
            <Icon name="calendar" size={16} /> {busy ? 'Opslaan…' : 'Zet in mijn week'}
          </button>
          {ready && ready.week.length > 0 && (
            <p className="cw-note">Vervangt je huidige week.{fresh > 0 ? ' Je oude schema\u2019s blijven bewaard.' : ''}</p>
          )}
        </>
      )}
    </div>
  )
}
