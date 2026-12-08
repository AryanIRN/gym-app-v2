import { useState, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { LogEntry } from '@/app/types'
import { nameMatch } from '@/lib/logs'

export function useWorkoutData(currentUser: string) {
  const [logs, setLogs] = useState<LogEntry[]>([])
  // volgnummer per opvraging: snel van dag wisselen → alleen het láátste antwoord telt
  const seq = useRef(0)

  const fetchSessionLogs = useCallback(async (date: string) => {
    if (!currentUser) return []
    const mine = ++seq.current
    const { data, error } = await supabase
      .from('logs')
      .select('*')
      .eq('datum', date)
      .eq('username', currentUser)
      .order('created_at', { ascending: false })
      
    if (data && !error && mine === seq.current) {
      setLogs(data)
    }
    return data || []
  }, [currentUser])

  /**
   * Optimistically remove a log and delete it from the DB.
   * Returns the deleted log entry so callers can offer "undo" — pass it
   * back to restoreLog() to re-insert.
   */
  const removeLog = async (id: string): Promise<LogEntry | null> => {
    // ids uit de database zijn getallen, de aanroeper geeft een string: vergelijk als tekst
    const snapshot = logs.find(log => String(log.id) === String(id)) || null
    setLogs(curr => curr.filter(log => String(log.id) !== String(id)))

    // via de data-client, zodat verwijderen ook offline werkt (komt in de wachtrij)
    const { error } = await supabase.from('logs').delete().eq('id', id)

    if (error) {
      console.error('Log verwijderen mislukt:', error.message)
      // DB delete failed — restore in UI
      if (snapshot) setLogs(curr => [snapshot, ...curr])
      return null
    }
    return snapshot
  }

  /** Re-insert a previously deleted log (for undo). Returns true on success. */
  const restoreLog = async (log: LogEntry, date: string): Promise<boolean> => {
    // Strip server-managed fields (id/created_at) before re-inserting; they're regenerated.
    const rest: Partial<LogEntry> = { ...log }
    delete rest.id
    delete rest.created_at
    const { data, error } = await supabase.from('logs').insert([rest]).select('*').single()
    if (error || !data) return false
    if (log.datum === date) setLogs(curr => [data, ...curr])
    return true
  }

  const fetchGhostRecord = useCallback(async (exerciseName: string, selectedDate: string) => {
    const { data } = await supabase
      .from('logs')
      .select('sets_data, notitie, datum')
      .ilike('oefening_naam', nameMatch(exerciseName))
      .eq('username', currentUser)
      .neq('datum', selectedDate)
      .order('datum', { ascending: false })
      .limit(1)

    return data?.[0] || null
  }, [currentUser])

  const fetchRecentSessions = useCallback(async (exerciseName: string, selectedDate: string, limit = 5) => {
    const { data } = await supabase
      .from('logs')
      .select('sets_data, datum')
      .ilike('oefening_naam', nameMatch(exerciseName))
      .eq('username', currentUser)
      .neq('datum', selectedDate)
      .order('datum', { ascending: false })
      .limit(limit)
    return data || []
  }, [currentUser])

  const saveLog = async (payload: Omit<Partial<LogEntry>, 'categorie'> & { categorie?: string | null }, initialLogId?: string) => {
    if (initialLogId) {
      const res = await supabase.from('logs').update(payload).eq('id', initialLogId)
      return { error: res.error, id: initialLogId as string | number | undefined }
    } else {
      // select het id terug zodat callers (guided session) een vervolg-save
      // als update kunnen doen in plaats van een duplicaat te inserten
      const res = await supabase.from('logs').insert([payload]).select('id').single()
      return { error: res.error, id: res.data?.id as string | number | undefined }
    }
  }

  const fetchTodayExerciseSets = useCallback(async (exerciseName: string, selectedDate: string) => {
    const { data } = await supabase
       .from('logs')
       .select('sets_data')
       .ilike('oefening_naam', nameMatch(exerciseName))
       .eq('username', currentUser)
       .eq('datum', selectedDate)
    return data || []
  }, [currentUser])

  const fetchAllTimeMax = useCallback(async (exerciseName: string): Promise<number> => {
    const { data } = await supabase
      .from('logs')
      .select('sets_data')
      .ilike('oefening_naam', nameMatch(exerciseName))
      .eq('username', currentUser)
    if (!data) return 0
    let max = 0
    data.forEach(log => {
      log.sets_data?.forEach((s: { gewicht: number; type?: string; status?: string }) => {
        // A failed PR attempt never counts toward the all-time max.
        if (s.type !== 'warmup' && s.type !== 'opwarmset' && s.status !== 'failed' && (s.gewicht || 0) > max) max = s.gewicht
      })
    })
    return max
  }, [currentUser])

  const fetchExercises = useCallback(async () => {
    const { data } = await supabase.from('oefeningen').select('naam, categorie').order('naam')
    return data || []
  }, [])

  return {
    logs,
    setLogs,
    fetchSessionLogs,
    removeLog,
    restoreLog,
    fetchGhostRecord,
    fetchRecentSessions,
    saveLog,
    fetchTodayExerciseSets,
    fetchAllTimeMax,
    fetchExercises
  }
}
