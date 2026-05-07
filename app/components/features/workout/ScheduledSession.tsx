'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { CalendarClock, ChevronRight, X } from 'lucide-react'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'

interface ScheduledSessionProps {
  currentUser: string
  selectedDate: string
  onApply: (logs: any[]) => void
}

export default function ScheduledSession({ currentUser, selectedDate, onApply }: ScheduledSessionProps) {
  const [schedule, setSchedule] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [isStarting, setIsStarting] = useState(false)
  const [isPlanning, setIsPlanning] = useState(false)
  const [templates, setTemplates] = useState<any[]>([])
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

  const planForDate = async (template: any) => {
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

    const sortedOefeningen = [...schedule.templates.template_oefeningen].sort((a: any, b: any) => a.volgorde - b.volgorde)
    const logsToInsert = sortedOefeningen.map((oef: any) => ({
      oefening_naam: oef.oefening_naam,
      categorie: oef.categorie,
      datum: selectedDate,
      username: currentUser,
      sets_data: [{ gewicht: 0, reps: 0 }]
    }))

    const { data: inserted, error } = await supabase.from('logs').insert(logsToInsert).select('*')

    if (!error && inserted) {
      if (schedule.is_recurring) {
        await supabase.from('workout_schedule').insert({ username: currentUser, template_id: schedule.template_id, scheduled_date: selectedDate, is_completed: true })
      } else {
        await supabase.from('workout_schedule').update({ is_completed: true }).eq('id', schedule.id)
      }
      setSchedule(null)
      onApply(inserted)
    }
    setIsStarting(false)
  }

  const cancelSchedule = async () => {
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
        <div className="bg-neutral-900/50 border border-white/[0.06] rounded-2xl p-4 mb-4">
          <div className="flex justify-between items-center mb-3">
            <p className="text-sm font-medium text-white">Kies een schema</p>
            <button onClick={() => setIsPlanning(false)} className="text-neutral-500 hover:text-white transition-colors">
              <X size={16} />
            </button>
          </div>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {templates.map(t => (
              <button
                key={t.id}
                onClick={() => planForDate(t)}
                className="w-full text-left p-3 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all flex justify-between items-center"
              >
                <div>
                  <span className="text-sm text-neutral-200">{t.naam}</span>
                  <span className="text-xs text-neutral-600 ml-2">{t.template_oefeningen?.length || 0} oef.</span>
                </div>
                <ChevronRight size={14} className="text-neutral-600" />
              </button>
            ))}
            {templates.length === 0 && (
              <p className="text-sm text-neutral-600 text-center py-4">Geen schema's gevonden</p>
            )}
          </div>
        </div>
      )
    }

    return (
      <div className="flex justify-center mb-4">
        <button
          onClick={() => { setIsPlanning(true); loadTemplates() }}
          className="flex items-center gap-2 text-xs text-neutral-600 hover:text-neutral-300 transition-colors py-2 px-4 rounded-full border border-dashed border-neutral-800 hover:border-neutral-600"
        >
          <CalendarClock size={12} /> Sessie inplannen
        </button>
      </div>
    )
  }

  return (
    <div className="bg-neutral-900/50 border border-white/[0.06] rounded-2xl p-4 mb-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-xs text-neutral-500 mb-0.5">{schedule.is_recurring ? 'Wekelijks schema' : 'Ingepland'}</p>
          <p className="text-base font-semibold text-white">{schedule.templates.naam}</p>
          <p className="text-xs text-neutral-600 mt-0.5">{schedule.templates.template_oefeningen?.length || 0} oefeningen</p>
        </div>
        <CalendarClock size={18} className="text-neutral-600" />
      </div>
      <div className="flex gap-2">
        <button
          disabled={isStarting}
          onClick={startSession}
          className={THEME.btnPrimary + " flex-1 py-3 flex justify-center items-center gap-2 disabled:opacity-50"}
        >
          {isStarting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Start sessie'}
        </button>
        <button
          onClick={cancelSchedule}
          className="px-4 py-3 rounded-xl border border-white/5 bg-white/5 text-neutral-500 text-sm hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/20 transition-all"
        >
          Annuleer
        </button>
      </div>
    </div>
  )
}
