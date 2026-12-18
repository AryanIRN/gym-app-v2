'use client'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { cleanSettings, parseSettings, type MachineSetting } from '@/lib/machineSetup'

/**
 * Jouw afstelling voor één oefening.
 * `settings`: null zolang hij laadt óf als hij niet te lezen is (geen verbinding
 * zonder bewaarde kopie, of de tabel bestaat nog niet). Dan tonen we niets, in
 * plaats van "nog niks opgeslagen" — anders overschrijf je zo je echte stand.
 * `save` met een lege lijst wist de afstelling; het scherm volgt pas als de
 * database (of de offline-wachtrij) hem heeft.
 */
export function useMachineSetup(user: string, naam: string) {
  const key = `${user}|${naam}`
  const [res, setRes] = useState<{ key: string; list: MachineSetting[] | null } | null>(null)

  useEffect(() => {
    if (!user || !naam) return
    let live = true
    supabase.from('machine_settings').select('settings')
      .eq('username', user).eq('oefening_naam', naam).maybeSingle()
      .then(({ data, error }) => { if (live) setRes({ key, list: error ? null : parseSettings(data?.settings) }) })
    return () => { live = false }
  }, [user, naam, key])

  const save = useCallback(async (list: MachineSetting[]): Promise<boolean> => {
    const clean = cleanSettings(list)
    const { error } = clean.length
      ? await supabase.from('machine_settings').upsert(
          { username: user, oefening_naam: naam, settings: clean, updated_at: new Date().toISOString() },
          { onConflict: 'username,oefening_naam' })
      : await supabase.from('machine_settings').delete().eq('username', user).eq('oefening_naam', naam)
    if (error) return false
    setRes({ key, list: clean })
    return true
  }, [user, naam, key])

  return { settings: res?.key === key ? res.list : null, save }
}
