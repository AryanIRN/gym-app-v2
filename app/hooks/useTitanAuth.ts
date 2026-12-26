'use client'
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { clearAll, outboxCount } from '@/lib/offline/idb'
import { flush } from '@/lib/offline/sync'
import { clearDrafts, hasDraft } from '@/lib/drafts'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'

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

/** Gebruikersnaam van dit account volgens de database; null = geen profiel, 'error' = niet te bereiken. */
async function resolveUsername(user: User): Promise<string | null | 'error'> {
  const { data, error } = await supabase.from('profiles').select('username').eq('user_id', user.id).maybeSingle()
  if (data?.username) return data.username
  return error ? 'error' : null
}

export function useTitanAuth() {
  const confirm = useConfirm()
  const [currentUser, setCurrentUser] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  // ingelogd, maar we weten (nog) niet wie je bent. Nooit een naam raden: onder
  // een verkeerde naam lijkt je geschiedenis leeg en worden nieuwe sets geweigerd.
  const [problem, setProblem] = useState<'offline' | 'no-profile' | null>(null)
  const [attempt, setAttempt] = useState(0)
  const router = useRouter()

  useEffect(() => {
    let cancelled = false
    const goLogin = () => { if (!cancelled) router.push('/login') }
    const setUser = (name: string) => { if (!cancelled) { setCurrentUser(name); setProblem(null); setLoading(false) } }
    const stuck = (p: 'offline' | 'no-profile') => { if (!cancelled) { setProblem(p); setLoading(false) } }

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
        if (!known) stuck('offline')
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
        if (name && name !== 'error') {
          writeLastUser({ uid: user.id, name })
          if (name !== known) setUser(name)
        } else if (!known) {
          stuck(name === 'error' ? 'offline' : 'no-profile')
        }
      } catch {
        if (!known) stuck('offline') // netwerkfout
      }
    }

    init()
    return () => { cancelled = true }
  }, [router, attempt])

  const retry = useCallback(() => { setLoading(true); setProblem(null); setAttempt(a => a + 1) }, [])

  // verbinding terug? Dan vanzelf opnieuw proberen.
  useEffect(() => {
    if (problem !== 'offline') return
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [problem, retry])

  const logout = async () => {
    // eerst nog openstaande wijzigingen versturen, daarna niets van dit account
    // op het toestel achterlaten (gedeelde telefoon/tablet)
    let waiting = await outboxCount().catch(() => 0)
    if (waiting && navigator.onLine) {
      await Promise.race([flush(), new Promise(r => setTimeout(r, 4000))]).catch(() => {})
      waiting = await outboxCount().catch(() => 0)
    }
    const busy = !!currentUser && (hasDraft('session', currentUser) || hasDraft('warroom', currentUser))
    const lost = [
      waiting > 0 && (waiting === 1 ? 'Er staat nog 1 wijziging alleen op dit toestel' : `Er staan nog ${waiting} wijzigingen alleen op dit toestel`),
      busy && 'Je training loopt nog en is niet afgerond',
    ].filter(Boolean).join('. ')
    const ok = await confirm(lost
      ? { title: waiting ? 'Nog niet alles verstuurd' : 'Je training loopt nog', message: `${lost}. Log je nu uit, dan ben je dat kwijt.${waiting ? ' Wacht liever tot je internet hebt.' : ''}`, cancelLabel: 'Blijf ingelogd', confirmLabel: 'Toch uitloggen', destructive: true }
      : { title: 'Uitloggen uit TITAN?', confirmLabel: 'Uitloggen', destructive: true })
    if (!ok) return
    writeLastUser(null)
    clearDrafts()
    await clearAll()
    await supabase.auth.signOut()
    router.refresh()
    router.push('/login')
  }

  return { currentUser, loading, problem, retry, logout, supabase }
}
