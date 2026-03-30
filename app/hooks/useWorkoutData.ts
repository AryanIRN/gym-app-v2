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
    // Optimistic UI Removal
    setLogs(curr => curr.filter(log => log.id !== id))
    
    // Server Execution
    await deleteLog(id)
    
    // Background Sync
    fetchSessionLogs(date)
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
    fetchExercises
  }
}
