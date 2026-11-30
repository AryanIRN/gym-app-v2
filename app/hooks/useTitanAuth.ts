'use client'
import { useState, useEffect, useMemo } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from 'next/navigation'

const LAST_USER_KEY = 'titan_last_user'

/** E-mail → gebruikersnaam (bestaande koppelingen behouden: zo blijft je data gekoppeld). */
function nameFromEmail(raw: string): string {
  const email = raw.toLowerCase()
  if (email === 'aryanimanipours@gmail.com') return 'Aryan'
  if (email === 'noaklaassen1404@gmail.com') return 'Noa'
  const namePart = email.split('@')[0]
  return namePart.charAt(0).toUpperCase() + namePart.slice(1)
}

export function useTitanAuth() {
  const [currentUser, setCurrentUser] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  const supabase = useMemo(() => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ), [])

  useEffect(() => {
    let cancelled = false
    const goLogin = () => { if (!cancelled) router.push('/login') }

    const init = async () => {
      // 1. Lokaal: de bewaarde sessie (geen netwerk nodig) → app staat meteen klaar
      let email: string | null = null
      try {
        const { data: { session } } = await supabase.auth.getSession()
        email = session?.user?.email ?? null
      } catch { /* bv. offline token-refresh mislukt */ }

      if (email) {
        const name = nameFromEmail(email)
        try { localStorage.setItem(LAST_USER_KEY, name) } catch { /* ignore */ }
        if (!cancelled) { setCurrentUser(name); setLoading(false) }
      } else {
        // geen (geldige) sessie: offline mag de laatst ingelogde gebruiker door
        const last = (() => { try { return localStorage.getItem(LAST_USER_KEY) } catch { return null } })()
        if (!navigator.onLine && last) {
          if (!cancelled) { setCurrentUser(last); setLoading(false) }
          return
        }
        if (!cancelled) setLoading(false)
        goLogin()
        return
      }

      // 2. Online: op de achtergrond bevestigen dat de sessie nog geldig is
      if (!navigator.onLine) return
      try {
        const { data: { user }, error } = await supabase.auth.getUser()
        const rejected = error && 'status' in error && (error.status === 401 || error.status === 403)
        if (!user && rejected) {
          try { localStorage.removeItem(LAST_USER_KEY) } catch { /* ignore */ }
          goLogin()
        }
      } catch { /* netwerkfout: lokaal blijven werken */ }
    }

    init()
    return () => { cancelled = true }
  }, [supabase, router])

  const logout = async () => {
    try { localStorage.removeItem(LAST_USER_KEY) } catch { /* ignore */ }
    await supabase.auth.signOut()
    router.refresh()
    router.push('/login')
  }

  return { currentUser, loading, logout, supabase }
}