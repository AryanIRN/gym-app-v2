'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'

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
  onStart: (template: Template) => void
}

export default function ScheduledSession({ currentUser, selectedDate, onStart }: ScheduledSessionProps) {
  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [loading, setLoading] = useState(true)
  const [isStarting, setIsStarting] = useState(false)
  const [isPlanning, setIsPlanning] = useState(false)
  const [templates, setTemplates] = useState<Template[]>([])
  const confirm = useConfirm()

  const fetchSchedule = async () => {
    setLoading(true)
    const { data: oneOff } = await supabase
      .from('workout_schedule')
      .select('*, templates(*, template_oefeningen(*))')
      .eq('username', currentUser)
      .eq('scheduled_date', selectedDate)
      .eq('is_completed', false)
      .maybeSingle()

    if (oneOff) {
      setSchedule(oneOff)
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

        if (!recError && rec && rec.templates) setSchedule({ ...rec, is_recurring: true })
        else setSchedule(null)
      } else {
        setSchedule(null)
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    setIsPlanning(false)
    fetchSchedule()
  }, [selectedDate, currentUser])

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

    if (error) { console.error('Fout bij inplannen:', error); return }
    setSchedule({ ...inserted, templates: template })
    setIsPlanning(false)
  }

  const startSession = async () => {
    if (isStarting || !schedule || !schedule.templates) return
    setIsStarting(true)

    if (schedule.is_recurring) {
      await supabase.from('workout_schedule').insert({ username: currentUser, template_id: schedule.template_id, scheduled_date: selectedDate, is_completed: true })
    } else {
      await supabase.from('workout_schedule').update({ is_completed: true }).eq('id', schedule.id)
    }

    const template = schedule.templates
    setSchedule(null)
    onStart(template)
    setIsStarting(false)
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
    else console.error('Fout bij annuleren sessie:', error)
  }

  if (loading) return null

  if (!schedule) {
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
                <Icon name="chevR" size={16} color="var(--text-4)" />
              </button>
            ))}
            {templates.length === 0 && (
              <p className="sub" style={{ color: 'var(--text-3)', textAlign: 'center', padding: '16px 0' }}>Geen schema&apos;s gevonden</p>
            )}
          </div>
        </div>
      )
    }

    return (
      <div className="card anim-up d2" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <Eyebrow icon="calendar">Geen sessie · vandaag</Eyebrow>
            <p className="sub" style={{ color: 'var(--text-3)', marginTop: 6 }}>Niets gepland voor deze dag.</p>
          </div>
          <button
            className="btn btn-ghost"
            onClick={() => { setIsPlanning(true); loadTemplates() }}
            style={{ flexShrink: 0 }}
          >
            <Icon name="calendar" size={16} /> Inplannen
          </button>
        </div>
      </div>
    )
  }

  const oefeningen: TemplateOefening[] = schedule.templates.template_oefeningen || []

  return (
    <div className="card anim-up d2" style={{ overflow: 'hidden', padding: 0, marginBottom: 16 }}>
      <div style={{ padding: 'var(--cardpad)', paddingBottom: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <Eyebrow icon="calendar">{schedule.is_recurring ? 'Wekelijks · gepland' : 'Gepland · vandaag'}</Eyebrow>
            <h2 style={{ fontSize: 21, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 9, lineHeight: 1.1 }}>{schedule.templates.naam}</h2>
            <p className="sub" style={{ marginTop: 4, color: 'var(--text-3)' }}>{schedule.is_recurring ? 'Wekelijks schema' : 'Schema'} · {oefeningen.length} oefeningen</p>
          </div>
          <div style={{ width: 46, height: 46, borderRadius: 13, flexShrink: 0, background: 'var(--accent-soft)', border: '1px solid var(--accent-line)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="dumbbell" size={22} color="var(--accent-2)" />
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
        <div style={{ marginTop: 14 }}>
          <button
            className="chip"
            onClick={cancelSchedule}
            style={{ background: 'var(--surface-2)', color: 'var(--text-3)' }}
          >
            <Icon name="x" size={13} /> Annuleer
          </button>
        </div>
      </div>
      <button
        className="btn btn-primary btn-block btn-lg"
        disabled={isStarting}
        onClick={startSession}
        style={{ borderRadius: 0, padding: '17px', opacity: isStarting ? 0.6 : 1 }}
      >
        {isStarting ? (
          <span className="animate-spin" style={{ width: 18, height: 18, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: 'var(--on-accent)', borderRadius: '50%', display: 'inline-block' }} />
        ) : (
          <>
            <Icon name="play" size={18} fill="var(--on-accent)" color="var(--on-accent)" /> Start geplande sessie
          </>
        )}
      </button>
    </div>
  )
}
