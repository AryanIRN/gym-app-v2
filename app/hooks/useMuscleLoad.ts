'use client'
import { useEffect, useState } from 'react'
import { fetchAllLogs } from '@/lib/logs'
import { muscleLoad, type MuscleId, type MuscleLog, type MuscleStat } from '@/lib/muscles'
import { todayLocal, toLocalDateString } from '@/lib/date'

/** Spierbelasting van de afgelopen 7 dagen (en "laatst getraind" over 4 weken). */
export function useMuscleLoad(user: string, refresh?: number): Record<MuscleId, MuscleStat> | null {
  const [load, setLoad] = useState<Record<MuscleId, MuscleStat> | null>(null)
  useEffect(() => {
    let alive = true
    const from = new Date()
    from.setDate(from.getDate() - 27)
    fetchAllLogs<MuscleLog>(user, 'oefening_naam, categorie, datum, sets_data', q => q.gte('datum', toLocalDateString(from)))
      .then(logs => { if (alive) setLoad(muscleLoad(logs, todayLocal())) })
      .catch(() => { if (alive) setLoad(muscleLoad([], todayLocal())) })
    return () => { alive = false }
  }, [user, refresh])
  return load
}
