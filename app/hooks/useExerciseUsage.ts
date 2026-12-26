import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { toLocalDateString } from '@/lib/date'
import { countUsage, type Usage } from '@/lib/exerciseSearch'

const NONE: Usage = new Map()

/** Hoe vaak je elke oefening de laatste vier maanden deed, om lijsten op te sorteren. */
export function useExerciseUsage(currentUser: string): Usage {
  const [usage, setUsage] = useState<Usage>(NONE)
  useEffect(() => {
    let live = true
    const from = new Date()
    from.setDate(from.getDate() - 120)
    supabase.from('logs').select('oefening_naam').eq('username', currentUser).gte('datum', toLocalDateString(from)).limit(1000)
      .then(({ data }) => { if (live && data) setUsage(countUsage(data)) })
    return () => { live = false }
  }, [currentUser])
  return usage
}
