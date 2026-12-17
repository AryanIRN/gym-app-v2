'use client'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { cleanSettings, parseSettings, type MachineSetting } from '@/lib/machineSetup'

/**
 * Jouw afstelling voor één oefening. `settings` is null zolang hij laadt.
 * `save` met een lege lijst wist de afstelling.
 */
export function useMachineSetup(user: string, naam: string) {
  const key = `${user}|${naam}`
  const [res, setRes] = useState<{ key: string; list: MachineSetting[] } | null>(null)

  useEffect(() => {
    if (!user || !naam) return
    let live = true
    supabase.from('machine_settings').select('settings')
      .eq('username', user).eq('oefening_naam', naam).maybeSingle()
      .then(({ data }) => { if (live) setRes({ key, list: parseSettings(data?.settings) }) })
    return () => { live = false }
  }, [user, naam, key])

  const save = useCallback(async (list: MachineSetting[]): Promise<boolean> => {
    const clean = cleanSettings(list)
    setRes({ key, list: clean })
    const { error } = clean.length
      ? await supabase.from('machine_settings').upsert(
          { username: user, oefening_naam: naam, settings: clean, updated_at: new Date().toISOString() },
          { onConflict: 'username,oefening_naam' })
      : await supabase.from('machine_settings').delete().eq('username', user).eq('oefening_naam', naam)
    return !error
  }, [user, naam, key])

  return { settings: res?.key === key ? res.list : null, save }
}
