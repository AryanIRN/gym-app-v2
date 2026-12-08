'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { clearAll } from '@/lib/offline/idb'
import { flush } from '@/lib/offline/sync'

/** Laatst bekende gebruiker op dit toestel: { uid, name } — voor snel en offline opstarten. */
const LAST_USER_KEY = 'titan_last_user'

interface LastUser { uid: string; name: string }

function readLastUser(): LastUser | null {
  try {
    const raw = localStorage.getItem(LAST_USER_KEY)
    if (!raw) return null
    const v = JSON.parse(raw)
    return v && typeof v.uid === 'string' && typeof v.name === 'string' ? v : null
  } catch { return null } // ook oude waarden (alleen een naam) tellen niet meer
}

function writeLastUser(v: LastUser | null) {
  try {
    if (v) localStorage.setItem(LAST_USER_KEY, JSON.stringify(v))
    else localStorage.removeItem(LAST_USER_KEY)
  } catch { /* ignore */ }
}

/**
 * Oude koppeling e-mail → naam. Alleen nog gebruikt zolang de database-migratie
 * (supabase/migrations/20261208_security_rls.sql) niet gedraaid is: daarna
 * bepaalt de database je naam (tabel profiles) en kan niemand een ander zijn.
 */
function legacyNameFromEmail(raw: string): string {
  const email = raw.toLowerCase()
  if (email === 'aryanimanipours@gmail.com') return 'Aryan'
  if (email === 'noaklaassen1404@gmail.com') return 'Noa'
  const namePart = email.split('@')[0]
  return namePart.charAt(0).toUpperCase() + namePart.slice(1)
}

/** Gebruikersnaam van dit account volgens de database. */
async function resolveUsername(user: User): Promise<string | null> {
  const { data, error } = await supabase.from('profiles').select('username').eq('user_id', user.id).maybeSingle()
  if (data?.username) return data.username
  // tabel bestaat nog niet → migratie nog niet gedraaid → oude koppeling
  const missingTable = error && (error.code === 'PGRST205' || error.code === '42P01' || /profiles/.test(error.message ?? '') && /exist|find/.test(error.message ?? ''))
  if (missingTable && user.email) return legacyNameFromEmail(user.email)
  return null
}

export function useTitanAuth() {
  const [currentUser, setCurrentUser] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    let cancelled = false
    const goLogin = () => { if (!cancelled) router.push('/login') }
    const setUser = (name: string) => { if (!cancelled) { setCurrentUser(name); setLoading(false) } }

    const init = async () => {
      // 1. Lokaal: de bewaarde sessie (geen netwerk nodig)
      let user: User | null = null
      try {
        const { data: { session } } = await supabase.auth.getSession()
        user = session?.user ?? null
      } catch { /* bv. offline token-refresh mislukt */ }

      const last = readLastUser()

      if (!user) {
        // geen (geldige) sessie: offline mag de laatst ingelogde gebruiker door
        if (!navigator.onLine && last) return setUser(last.name)
        if (!cancelled) setLoading(false)
        goLogin()
        return
      }

      // naam van dit account al bekend op dit toestel → meteen starten
      const known = last?.uid === user.id ? last.name : null
      if (known) setUser(known)

      if (!navigator.onLine) {
        if (!known) setUser(user.email ? legacyNameFromEmail(user.email) : 'Atleet')
        return
      }

      // 2. Online: sessie bevestigen en de naam uit de database halen
      try {
        const { data: { user: verified }, error } = await supabase.auth.getUser()
        const rejected = error && 'status' in error && (error.status === 401 || error.status === 403)
        if (!verified && rejected) {
          writeLastUser(null)
          goLogin()
          return
        }
        const name = await resolveUsername(verified ?? user)
        if (cancelled) return
        if (name) {
          writeLastUser({ uid: user.id, name })
          if (name !== known) setUser(name)
        } else if (!known) {
          // ingelogd, maar geen profiel: laat de database het zeggen (RLS laat dan niets zien)
          setUser(user.email ? legacyNameFromEmail(user.email) : 'Atleet')
        }
      } catch {
        if (!known) setUser(user.email ? legacyNameFromEmail(user.email) : 'Atleet') // netwerkfout: lokaal door
      }
    }

    init()
    return () => { cancelled = true }
  }, [router])

  const logout = async () => {
    // eerst nog openstaande wijzigingen versturen, daarna niets van dit account
    // op het toestel achterlaten (gedeelde telefoon/tablet)
    try { if (navigator.onLine) await Promise.race([flush(), new Promise(r => setTimeout(r, 4000))]) } catch { /* ignore */ }
    writeLastUser(null)
    await clearAll()
    await supabase.auth.signOut()
    router.refresh()
    router.push('/login')
  }

  return { currentUser, loading, logout, supabase }
}
