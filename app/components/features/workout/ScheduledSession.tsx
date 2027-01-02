'use client'
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { todayLocal } from '@/lib/date'
import { Icon, Eyebrow, IconBadge } from '@/app/components/ui/titan'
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
  const [templates, setTemplates] = useState<Template[] | null>(null) // null = laden
  const toast = useToast()

  /** Planning voor de gekozen dag ophalen — geeft het resultaat terug, zet zelf niets. */
  const loadSchedule = useCallback(async (): Promise<{ schedule: Schedule | null; rest: { next: { day: number; naam: string } | null } | null }> => {
    let schedule: Schedule | null = null
    let rest: { next: { day: number; naam: string } | null } | null = null
    const { data: oneOffs } = await supabase
      .from('workout_schedule')
      .select('*, templates(*, template_oefeningen(*))')
      .eq('username', currentUser)
      .eq('scheduled_date', selectedDate)
      .eq('is_completed', false)
      .order('id', { ascending: false })
      .limit(1)

    const oneOff = oneOffs?.[0]
    if (oneOff?.templates) {
      schedule = oneOff
    } else {
      // Al iets afgerond of overgeslagen vandaag? Dan is het weekschema klaar voor
      // deze dag. Er kunnen meer vinkjes staan (schema gewisseld, twee keer getraind).
      const { data: done } = await supabase
        .from('workout_schedule')
        .select('id')
        .eq('username', currentUser)
        .eq('scheduled_date', selectedDate)
        .eq('is_completed', true)
        .limit(1)

      if (!done?.length) {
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
            const { data: later } = await supabase
              .from('workout_schedule')
              .select('scheduled_date, templates(naam)')
              .eq('username', currentUser)
              .eq('is_completed', false)
              .gt('scheduled_date', selectedDate)
              .order('scheduled_date', { ascending: true })
              .limit(1)
            const first = (later ?? [])[0] as { scheduled_date: string; templates: { naam: string } | { naam: string }[] | null } | undefined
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

  /** Schema voor deze dag kiezen; stond er al iets los gepland, dan wordt dat gewisseld. */
  const planForDate = async (template: Template) => {
    const known = schedule && !schedule.is_recurring ? schedule.id : undefined
    const { data, error } = known !== undefined
      ? await supabase.from('workout_schedule').update({ template_id: template.id }).eq('id', known).select('*').single()
      : await supabase.from('workout_schedule').insert({
        username: currentUser, template_id: template.id, scheduled_date: selectedDate, is_completed: false,
      }).select('*').single()

    if (error) {
      console.error('Fout bij inplannen:', error)
      toast({ message: 'Inplannen mislukt. Probeer opnieuw' })
      return
    }
    setSchedule({ ...data, id: data?.id ?? known, template_id: template.id, templates: template })
    setIsPlanning(false)
  }

  // De planning wordt pas afgevinkt als je iets gelogd hebt (GuidedTemplateSession):
  // per ongeluk starten en weer sluiten kost je je planning dus niet.
  const startSession = () => {
    if (!schedule?.templates) return
    onStart(schedule.templates, { id: schedule.id, template_id: schedule.template_id ?? schedule.templates.id, recurring: !!schedule.is_recurring })
  }

  /** Vandaag niet: het weekschema zelf blijft gelijk. */
  const skipDay = async () => {
    if (!schedule) return
    const before = schedule
    const row = { username: currentUser, template_id: schedule.template_id, scheduled_date: selectedDate, is_completed: true }
    const { data, error } = schedule.is_recurring
      ? await supabase.from('workout_schedule').insert(row).select('id').single()
      : await supabase.from('workout_schedule').update({ is_completed: true }).eq('id', schedule.id).select('id').single()
    if (error) {
      console.error('Fout bij overslaan sessie:', error)
      toast({ message: 'Overslaan mislukt. Probeer opnieuw' })
      return
    }
    setIsPlanning(false)
    setSchedule(null)
    toast({
      message: `${before.templates.naam} overgeslagen`,
      onUndo: async () => {
        const id = data?.id ?? before.id
        const { error: undoErr } = before.is_recurring
          ? await supabase.from('workout_schedule').delete().eq('id', id)
          : await supabase.from('workout_schedule').update({ is_completed: false }).eq('id', id)
        if (!undoErr) setSchedule(before)
      },
    })
  }

  const openPicker = () => { setIsPlanning(true); loadTemplates() }

  const picker = (
        <div className="card anim-up d2">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 13 }}>
            <Eyebrow icon="calendar">{schedule ? 'Wissel van schema' : 'Kies een schema'}</Eyebrow>
            <button className="icon-btn" onClick={() => setIsPlanning(false)} style={{ width: 32, height: 32 }} aria-label="Sluiten">
              <Icon name="x" size={16} />
            </button>
          </div>
          <div className="stack plan-list" style={{ '--stack': '8px' } as React.CSSProperties}>
            {templates?.filter(t => t.id !== schedule?.templates.id).map(t => (
              <button key={t.id} onClick={() => planForDate(t)}>
                <span className="row-main">
                  <span className="row-title" style={{ fontSize: 14.5 }}>{t.naam}</span>
                  <span className="sub" style={{ color: 'var(--text-3)', marginLeft: 8 }}>{t.template_oefeningen?.length || 0} oef.</span>
                </span>
                <Icon name="chevR" size={16} color="var(--text-3)" />
              </button>
            ))}
            {templates === null && <div className="skel" style={{ height: 46 }} />}
            {templates !== null && templates.filter(t => t.id !== schedule?.templates.id).length === 0 && (
              <p className="sub" style={{ color: 'var(--text-3)', textAlign: 'center', padding: '16px 0' }}>{schedule ? 'Je hebt geen ander schema' : <>Geen schema&apos;s gevonden</>}</p>
            )}
          </div>
          {schedule && (
            <button className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 12 }} onClick={skipDay}>
              <Icon name="moon" size={15} /> {selectedDate === todayLocal() ? 'Vandaag overslaan' : 'Deze dag overslaan'}
            </button>
          )}
        </div>
  )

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
              <p className="row-meta">Ga verder waar je was</p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={onResume}>Verder</button>
          </div>
        </div>
      )
    }

    if (isPlanning) return picker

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
            <button className="btn btn-ghost btn-sm" onClick={openPicker}>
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
          <button className="btn btn-soft btn-sm" onClick={openPicker}>
            <Icon name="plus" size={14} stroke={2.2} /> Inplannen
          </button>
        </div>
      </div>
    )
  }

  if (isPlanning && !running) return picker

  const oefeningen = [...(schedule.templates.template_oefeningen || [])].sort((a, b) => (a.volgorde ?? 0) - (b.volgorde ?? 0))
  const when = schedule.is_recurring ? 'Weekschema' : selectedDate === todayLocal() ? 'Gepland · vandaag'
    : `Gepland · ${new Date(selectedDate + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'short' })}`

  return (
    <div className="card anim-up d2 plan-card">
      <Eyebrow icon="calendar">{when}</Eyebrow>
      <div className="plan-head">
        <h2>{schedule.templates.naam}</h2>
        <button className="btn btn-primary" onClick={running ? onResume : startSession} aria-label={running ? 'Verder met je sessie' : 'Start training'}>
          <Icon name="play" size={16} fill="var(--on-accent)" color="var(--on-accent)" /> {running ? 'Verder' : 'Start'}
        </button>
      </div>
      <div className="plan-foot">
        <p className="plan-ex two-lines">
          <b>{oefeningen.length} {oefeningen.length === 1 ? 'oefening' : 'oefeningen'}</b>{oefeningen.length > 0 && ` · ${oefeningen.map(e => e.oefening_naam).join(', ')}`}
        </p>
        {!running && (
          <button type="button" className="chip" onClick={openPicker} aria-label="Ander schema kiezen"><Icon name="swap" size={14} /> Wissel</button>
        )}
      </div>
    </div>
  )
}
