import { useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { LogEntry } from '@/app/types'
import { deleteLog } from '@/app/actions'

export function useWorkoutData(currentUser: string) {
  const [logs, setLogs] = useState<LogEntry[]>([])

  const fetchSessionLogs = useCallback(async (date: string) => {
    if (!currentUser) return []
    const { data, error } = await supabase
      .from('logs')
      .select('*')
      .eq('datum', date)
      .eq('username', currentUser)
      .order('created_at', { ascending: false })
      
    if (data && !error) {
      setLogs(data)
    }
    return data || []
  }, [currentUser])

  const removeLog = async (id: string, date: string) => {
    const snapshot = logs.filter(log => log.id === id)
    setLogs(curr => curr.filter(log => log.id !== id))

    const result = await deleteLog(id)

    if (!result.success) {
      // Restore the item if the delete failed
      setLogs(curr => [...snapshot, ...curr])
    } else {
      fetchSessionLogs(date)
    }
  }

  const fetchGhostRecord = useCallback(async (exerciseName: string, selectedDate: string) => {
    const { data } = await supabase
      .from('logs')
      .select('sets_data, notitie, datum')
      .eq('oefening_naam', exerciseName)
      .eq('username', currentUser)
      .neq('datum', selectedDate)
      .order('datum', { ascending: false })
      .limit(1)
      
    return data?.[0] || null
  }, [currentUser])

  const saveLog = async (payload: any, initialLogId?: string) => {
    if (initialLogId) {
      const res = await supabase.from('logs').update(payload).eq('id', initialLogId)
      return { error: res.error }
    } else {
      const res = await supabase.from('logs').insert([payload])
      return { error: res.error }
    }
  }

  const fetchTodayExerciseSets = async (exerciseName: string, selectedDate: string) => {
    const { data } = await supabase
       .from('logs')
       .select('sets_data')
       .eq('oefening_naam', exerciseName)
       .eq('username', currentUser)
       .eq('datum', selectedDate)
    return data || []
  }

  const fetchAllTimeMax = async (exerciseName: string): Promise<number> => {
    const { data } = await supabase
      .from('logs')
      .select('sets_data')
      .eq('oefening_naam', exerciseName)
      .eq('username', currentUser)
    if (!data) return 0
    let max = 0
    data.forEach(log => {
      log.sets_data?.forEach((s: { gewicht: number; type?: string }) => {
        if (s.type !== 'warmup' && s.type !== 'opwarmset' && (s.gewicht || 0) > max) max = s.gewicht
      })
    })
    return max
  }

  const fetchExercises = async () => {
    const { data } = await supabase.from('oefeningen').select('naam, categorie').order('naam')
    return data || []
  }

  return {
    logs,
    setLogs,
    fetchSessionLogs,
    removeLog,
    fetchGhostRecord,
    saveLog,
    fetchTodayExerciseSets,
    fetchAllTimeMax,
    fetchExercises
  }
}
