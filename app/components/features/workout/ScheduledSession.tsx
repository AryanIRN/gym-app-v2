'use client'
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { todayLocal } from '@/lib/date'
import { Icon, Eyebrow, IconBadge } from '@/app/components/ui/titan'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { useToast } from '@/app/components/ui/Toast'
import type { PlanRef } from '@/lib/session'

interface TemplateOefening {
  id?: number
  oefening_naam: string
  categorie?: string | null
  volgorde?: number
}

interface Template {
  id: number
  naam: string
  template_oefeningen?: TemplateOefening[]
}

interface Schedule {
  id?: number
  template_id?: number
  templates: Template
  is_recurring?: boolean
}

interface ScheduledSessionProps {
  currentUser: string
  selectedDate: string
  refreshTrigger: number
  /** er loopt al een sessie (geminimaliseerd) */
  running: boolean
  onResume: () => void
  onStart: (template: Template, plan?: PlanRef) => void
}

export default function ScheduledSession({ currentUser, selectedDate, refreshTrigger, running, onResume, onStart }: ScheduledSessionProps) {
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [loading, setLoading] = useState(true)
  const [isPlanning, setIsPlanning] = useState(false)
  // rustdag volgens je Weekschema (+ wanneer de volgende training is)
  const [rest, setRest] = useState<{ next: { day: number; naam: string } | null } | null>(null)
  const [templates, setTemplates] = useState<Template[]>([])
  const confirm = useConfirm()
  const toast = useToast()

  /** Planning voor de gekozen dag ophalen — geeft het resultaat terug, zet zelf niets. */
  const loadSchedule = useCallback(async (): Promise<{ schedule: Schedule | null; rest: { next: { day: number; naam: string } | null } | null }> => {
    let schedule: Schedule | null = null
    let rest: { next: { day: number; naam: string } | null } | null = null
    const { data: oneOff } = await supabase
      .from('workout_schedule')
      .select('*, templates(*, template_oefeningen(*))')
      .eq('username', currentUser)
      .eq('scheduled_date', selectedDate)
      .eq('is_completed', false)
      .maybeSingle()

    if (oneOff?.templates) {
      schedule = oneOff
    } else {
      const { data: skipped } = await supabase
        .from('workout_schedule')
        .select('id')
        .eq('username', currentUser)
        .eq('scheduled_date', selectedDate)
        .eq('is_completed', true)
        .maybeSingle()

      if (!skipped) {
        const parts = selectedDate.split('-')
        const dateObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]))
        const dayOfWeek = dateObj.getDay()
        const mappedDay = dayOfWeek === 0 ? 7 : dayOfWeek

        const { data: rec, error: recError } = await supabase
          .from('recurring_schedule')
          .select('*, templates(*, template_oefeningen(*))')
          .eq('username', currentUser)
          .eq('day_of_week', mappedDay)
          .maybeSingle()

        if (!recError && rec && rec.templates) schedule = { ...rec, is_recurring: true }
        else {
          // Lege dag in een ingevuld Weekschema = rustdag. Geen Weekschema = gewoon 'niets gepland'.
          const { data: week } = await supabase
            .from('recurring_schedule')
            .select('day_of_week, templates(naam)')
            .eq('username', currentUser)
          const planned = ((week ?? []) as { day_of_week: number; templates: { naam: string } | { naam: string }[] | null }[])
            .map(w => ({ day: w.day_of_week, naam: (Array.isArray(w.templates) ? w.templates[0]?.naam : w.templates?.naam) ?? '' }))
            .filter(w => w.naam)
          if (planned.length) {
            let next: { day: number; naam: string } | null = null
            for (let i = 1; i <= 7 && !next; i++) {
              const d = ((mappedDay - 1 + i) % 7) + 1
              const hit = planned.find(w => w.day === d)
              if (hit) next = { day: i, naam: hit.naam }
            }
            // een losse inplanning die eerder valt, gaat voor
            const { data: oneOffs } = await supabase
              .from('workout_schedule')
              .select('scheduled_date, templates(naam)')
              .eq('username', currentUser)
              .eq('is_completed', false)
              .gt('scheduled_date', selectedDate)
              .order('scheduled_date', { ascending: true })
              .limit(1)
            const first = (oneOffs ?? [])[0] as { scheduled_date: string; templates: { naam: string } | { naam: string }[] | null } | undefined
            if (first) {
              const [fy, fm, fd] = first.scheduled_date.split('-').map(Number)
              const offset = Math.round((new Date(fy, fm - 1, fd).getTime() - dateObj.getTime()) / 86400000)
              const naam = (Array.isArray(first.templates) ? first.templates[0]?.naam : first.templates?.naam) ?? ''
              if (naam && offset >= 1 && (!next || offset <= next.day)) next = { day: offset, naam }
            }
            rest = { next }
          }
        }
      }
    }
    return { schedule, rest }
  }, [currentUser, selectedDate])

  // Andere dag/gebruiker: meteen terug naar 'laden' (tijdens renderen, geen extra effect-ronde)
  const dayKey = `${currentUser}|${selectedDate}`
  const [prevDayKey, setPrevDayKey] = useState(dayKey)
  if (dayKey !== prevDayKey) {
    setPrevDayKey(dayKey)
    setLoading(true)
    setRest(null)
    setIsPlanning(false)
  }

  useEffect(() => {
    // live: een trage reactie van een vorige dag mag de nieuwe niet overschrijven
    let live = true
    loadSchedule().then(r => {
      if (!live) return
      setSchedule(r.schedule)
      setRest(r.rest)
      setLoading(false)
    })
    return () => { live = false }
  }, [loadSchedule, refreshTrigger])

  const loadTemplates = async () => {
    const { data } = await supabase.from('templates').select('*, template_oefeningen(*)').eq('username', currentUser).order('naam')
    if (data) setTemplates(data)
  }

  const planForDate = async (template: Template) => {
    const { data: inserted, error } = await supabase.from('workout_schedule').insert({
      username: currentUser,
      template_id: template.id,
      scheduled_date: selectedDate,
      is_completed: false
    }).select('*').single()

    if (error) {
      console.error('Fout bij inplannen:', error)
      toast({ message: 'Inplannen mislukt. Probeer opnieuw' })
      return
    }
    setSchedule({ ...inserted, templates: template })
    setIsPlanning(false)
  }

  // De planning wordt pas afgevinkt als je iets gelogd hebt (GuidedTemplateSession):
  // per ongeluk starten en weer sluiten kost je je planning dus niet.
  const startSession = () => {
    if (!schedule?.templates) return
    onStart(schedule.templates, { id: schedule.id, template_id: schedule.template_id ?? schedule.templates.id, recurring: !!schedule.is_recurring })
  }

  const cancelSchedule = async () => {
    if (!schedule) return
    const ok = await confirm({ title: 'Geplande sessie verwijderen?', destructive: true, confirmLabel: 'Verwijder' })
    if (!ok) return
    let error
    if (schedule.is_recurring) {
      ;({ error } = await supabase.from('workout_schedule').insert({ username: currentUser, template_id: schedule.template_id, scheduled_date: selectedDate, is_completed: true }))
    } else {
      ;({ error } = await supabase.from('workout_schedule').update({ is_completed: true }).eq('id', schedule.id))
    }
    if (!error) setSchedule(null)
    else {
      console.error('Fout bij annuleren sessie:', error)
      toast({ message: 'Verwijderen mislukt. Probeer opnieuw' })
    }
  }

  // Laden: een lege kaart met exact dezelfde maat als 'Niets gepland', zodat de
  // rest van het scherm niet verspringt als de planning binnenkomt.
  if (loading) {
    return (
      <div className="card skel anim-up d2" aria-hidden="true">
        <div className="row" style={{ visibility: 'hidden' }}>
          <IconBadge icon="calendar" />
          <div className="row-main">
            <p className="row-title">Niets gepland</p>
            <p className="row-meta">Kies een schema</p>
          </div>
          <span className="btn btn-soft btn-sm"><Icon name="plus" size={14} stroke={2.2} /> Inplannen</span>
        </div>
      </div>
    )
  }

  if (!schedule) {
    if (running) {
      return (
        <div className="card anim-up d2">
          <div className="row">
            <IconBadge icon="dumbbell" tone="accent" />
            <div className="row-main">
              <p className="row-title">Je sessie loopt</p>
              <p className="row-meta">Je sets staan klaar</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={onResume}>Verder</button>
          </div>
        </div>
      )
    }

    if (isPlanning) {
      return (
        <div className="card anim-up d2" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 13 }}>
            <Eyebrow icon="calendar">Kies een schema</Eyebrow>
            <button
              className="icon-btn"
              onClick={() => setIsPlanning(false)}
              style={{ width: 32, height: 32 }}
              aria-label="Sluiten"
            >
              <Icon name="x" size={16} />
            </button>
          </div>
          <div className="stack" style={{ '--stack': '8px', maxHeight: 240, overflowY: 'auto' } as React.CSSProperties}>
            {templates.map(t => (
              <button
                key={t.id}
                onClick={() => planForDate(t)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 11,
                  background: 'var(--surface-2)', border: '1px solid var(--line)',
                  borderRadius: 12, padding: '12px 14px', cursor: 'pointer', textAlign: 'left',
                  fontFamily: 'var(--font-ui)',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text)' }}>{t.naam}</span>
                  <span className="sub" style={{ color: 'var(--text-3)', marginLeft: 8 }}>{t.template_oefeningen?.length || 0} oef.</span>
                </div>
                <Icon name="chevR" size={16} color="var(--text-3)" />
              </button>
            ))}
            {templates.length === 0 && (
              <p className="sub" style={{ color: 'var(--text-3)', textAlign: 'center', padding: '16px 0' }}>Geen schema&apos;s gevonden</p>
            )}
          </div>
        </div>
      )
    }

    if (rest) {
      const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
      const [y, m, d] = selectedDate.split('-').map(Number)
      const when = (offset: number) => {
        if (offset === 1) return 'Morgen'
        if (offset === 2) return 'Overmorgen'
        const dag = DAGEN[new Date(y, m - 1, d + offset).getDay()]
        return offset === 7 ? `Volgende week ${dag}` : dag.charAt(0).toUpperCase() + dag.slice(1)
      }
      return (
        <div className="card anim-up d2 rest-card">
          <div className="row">
            <IconBadge icon="moon" tone="accent" />
            <div className="row-main">
              <p className="row-title">Rustdag</p>
              <p className="row-meta">
                {rest.next ? <>{when(rest.next.day)}: <strong style={{ color: 'var(--text-2)', fontWeight: 600 }}>{rest.next.naam}</strong></> : 'Herstel is ook training'}
              </p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => { setIsPlanning(true); loadTemplates() }}>
              Toch trainen
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="card anim-up d2">
        <div className="row">
          <IconBadge icon="calendar" />
          <div className="row-main">
            <p className="row-title">Niets gepland</p>
            <p className="row-meta">Kies een schema</p>
          </div>
          <button className="btn btn-soft btn-sm" onClick={() => { setIsPlanning(true); loadTemplates() }}>
            <Icon name="plus" size={14} stroke={2.2} /> Inplannen
          </button>
        </div>
      </div>
    )
  }

  const oefeningen: TemplateOefening[] = schedule.templates.template_oefeningen || []

  return (
    <div className="card anim-up d2" style={{ overflow: 'hidden', padding: 0 }}>
      <div style={{ padding: 'var(--cardpad)', paddingBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <Eyebrow icon="calendar">{schedule.is_recurring ? 'Wekelijks · gepland' : selectedDate === todayLocal() ? 'Gepland · vandaag' : `Gepland · ${new Date(selectedDate + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'short' })}`}</Eyebrow>
            <h2 style={{ fontSize: 21, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 9, lineHeight: 1.1 }}>{schedule.templates.naam}</h2>
            <p className="sub" style={{ marginTop: 4, color: 'var(--text-3)' }}>{schedule.is_recurring ? 'Wekelijks schema' : 'Schema'} · {oefeningen.length} oefeningen</p>
          </div>
          <div style={{ width: 46, height: 46, borderRadius: 13, flexShrink: 0, background: 'var(--accent-soft)', border: '1px solid var(--accent-line)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="dumbbell" size={22} color="var(--accent-text)" />
          </div>
        </div>
        {oefeningen.length > 0 && (
          <div style={{ display: 'flex', gap: 6, marginTop: 14, flexWrap: 'wrap' }}>
            {oefeningen.slice(0, 4).map((e: TemplateOefening, i: number) => (
              <span key={i} style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-2)', background: 'var(--surface-2)', padding: '5px 10px', borderRadius: 8 }}>{e.oefening_naam}</span>
            ))}
            {oefeningen.length > 4 && (
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-3)', padding: '5px 4px' }}>+{oefeningen.length - 4}</span>
            )}
          </div>
        )}
      </div>
      <div className="plan-actions">
        <button className="btn btn-primary btn-lg" onClick={running ? onResume : startSession}>
          <Icon name="play" size={18} fill="var(--on-accent)" color="var(--on-accent)" /> {running ? 'Verder met je sessie' : 'Start training'}
        </button>
        <button className="icon-btn" onClick={cancelSchedule} aria-label="Geplande sessie verwijderen"><Icon name="x" size={17} /></button>
      </div>
    </div>
  )
}
