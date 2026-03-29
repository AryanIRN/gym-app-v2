'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { CalendarClock, Zap, X, ChevronRight } from 'lucide-react'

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

      if (skipped) {
        setSchedule(null)
      } else {
        const parts = selectedDate.split('-')
        const dateObj = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]))
        const dayOfWeek = dateObj.getDay()
        const mappedDay = dayOfWeek === 0 ? 7 : dayOfWeek

        const { data: rec } = await supabase
          .from('recurring_schedule')
          .select('*, templates(*, template_oefeningen(*))')
          .eq('username', currentUser)
          .eq('day_of_week', mappedDay)
          .maybeSingle()

        if (rec && rec.templates) {
          setSchedule({ ...rec, is_recurring: true })
        } else {
          setSchedule(null)
        }
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    setIsPlanning(false) // Reset bij dag-wissel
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

    if (error) {
      console.error('Fout bij inplannen:', error)
      return
    }

    // Direct schedule zetten met de template-data die we al hebben
    setSchedule({
      ...inserted,
      templates: template
    })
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
        await supabase.from('workout_schedule').insert({
          username: currentUser,
          template_id: schedule.template_id,
          scheduled_date: selectedDate,
          is_completed: true
        })
      } else {
        await supabase.from('workout_schedule').update({ is_completed: true }).eq('id', schedule.id)
      }
      setSchedule(null)
      onApply(inserted)
    }

    setIsStarting(false)
  }

  const cancelSchedule = async () => {
    if (!confirm('Geplande sessie verwijderen?')) return
    if (schedule.is_recurring) {
      await supabase.from('workout_schedule').insert({
        username: currentUser,
        template_id: schedule.template_id,
        scheduled_date: selectedDate,
        is_completed: true
      })
    } else {
      await supabase.from('workout_schedule').update({ is_completed: true }).eq('id', schedule.id)
    }
    setSchedule(null)
  }

  if (loading) return null

  // Geen schedule? Toon de "Plan een Sessie In" knop voor deze specifieke dag
  if (!schedule) {
    if (isPlanning) {
      return (
        <div className="mx-2 mb-6 p-4 rounded-[2rem] bg-neutral-900 border border-white/10 shadow-xl animate-in fade-in zoom-in-95 duration-300">
          <div className="flex justify-between items-center mb-3 px-1">
            <h3 className="text-[10px] font-black uppercase tracking-widest flex items-center gap-2 text-primary">
              <CalendarClock size={14} /> Kies een Schema
            </h3>
            <button onClick={() => setIsPlanning(false)} className="w-6 h-6 rounded-lg bg-white/5 flex items-center justify-center text-neutral-500 hover:text-white transition-colors">
              <X size={12} />
            </button>
          </div>
          <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
            {templates.map(t => (
              <button
                key={t.id}
                onClick={() => planForDate(t)}
                className="w-full text-left p-3 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-primary/30 transition-all font-bold text-xs text-neutral-300 flex justify-between items-center group"
              >
                <div>
                  <span>{t.naam}</span>
                  <span className="text-[9px] text-neutral-600 ml-2">{t.template_oefeningen?.length || 0} oef.</span>
                </div>
                <ChevronRight size={14} className="text-neutral-700 group-hover:text-primary transition-colors" />
              </button>
            ))}
            {templates.length === 0 && (
              <p className="text-[10px] text-neutral-500 text-center py-4 uppercase font-bold tracking-widest">Geen schema's gevonden</p>
            )}
          </div>
        </div>
      )
    }

    return (
      <div className="mx-2 mb-4 flex justify-center animate-in fade-in slide-in-from-top-2 duration-500">
        <button
          onClick={() => { setIsPlanning(true); loadTemplates() }}
          className="flex items-center gap-2 text-[10px] font-black text-neutral-500 uppercase tracking-widest hover:text-primary transition-colors py-2 px-4 rounded-full border border-dashed border-neutral-700 hover:border-primary/50 bg-black/20 hover:bg-primary/5"
        >
          <CalendarClock size={12} /> Plan een Sessie In
        </button>
      </div>
    )
  }

  return (
    <div className="mx-2 mb-6 p-[2px] rounded-[2rem] bg-gradient-to-br from-primary/50 via-primary/10 to-transparent shadow-[0_0_30px_rgba(var(--primary),0.15)] animate-in fade-in slide-in-from-top-4 duration-500">
      <div className="bg-neutral-900 border border-t border-white/10 rounded-[2rem] overflow-hidden relative">
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 blur-[50px] rounded-full pointer-events-none" />

        <div className="p-5 flex justify-between items-center relative z-10">
          <div className="flex items-center gap-4 flex-1">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-inner">
              <CalendarClock size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[8px] font-black text-primary uppercase tracking-[0.2em] bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20">
                  {schedule.is_recurring ? 'Blueprint' : 'Gepland'}
                </span>
                <span className="text-[10px] text-neutral-400 font-bold uppercase tracking-widest">{schedule.templates.template_oefeningen?.length || 0} Oefeningen</span>
              </div>
              <h3 className="text-xl font-black text-white italic tracking-tighter uppercase">{schedule.templates.naam}</h3>
            </div>
          </div>
        </div>

        <div className="px-5 pb-5 grid grid-cols-2 gap-2 relative z-10">
          <button
            disabled={isStarting}
            onClick={startSession}
            className={`${THEME.btnPrimary} flex-1 py-3 text-xs flex justify-center items-center gap-2 shadow-[0_0_15px_rgba(var(--primary),0.3)] disabled:opacity-50`}
          >
            {isStarting ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <Zap size={14} /> Start Sessie
              </>
            )}
          </button>
          <button
            onClick={cancelSchedule}
            className="flex-1 py-3 rounded-xl border border-white/5 bg-white/5 text-neutral-400 text-[10px] font-black uppercase tracking-widest hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30 transition-all"
          >
            Annuleren
          </button>
        </div>
      </div>
    </div>
  )
}
