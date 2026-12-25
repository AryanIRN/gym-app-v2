'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { clearAll } from '@/lib/offline/idb'
import { useRouter } from 'next/navigation'
import { Icon, TitanMark } from '@/app/components/ui/titan'

type Mode = 'login' | 'signup' | 'forgot' | 'newpass'

/** Wat er achter de # stond toen de pagina opende: daar zet de herstelmail de sleutel in. */
const openedWith = typeof window === 'undefined' ? '' : window.location.hash

/**
 * Aparte client voor wachtwoordherstel. De mail open je vaak in een andere
 * browser dan de app; met deze instelling werkt de link daar ook. Hij bewaart niks.
 */
const recovery = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'titan-recovery' },
})

const TITLES: Record<Mode, string> = {
  login: 'Welkom terug, Atleet', signup: 'Maak je account aan', forgot: 'Wachtwoord vergeten', newpass: 'Kies een nieuw wachtwoord',
}

export default function AuthPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<Mode>('login')
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null)
  const [tokens, setTokens] = useState<{ access_token: string; refresh_token: string } | null>(null)
  const router = useRouter()

  const go = (m: Mode, n: typeof notice = null) => { setMode(m); setNotice(n); setPassword('') }

  // Terug via de link in de herstelmail
  useEffect(() => {
    const p = new URLSearchParams(openedWith.slice(1))
    const at = p.get('access_token'), rt = p.get('refresh_token')
    if (!(p.get('type') === 'recovery' && at && rt) && !p.get('error_code')) return
    window.history.replaceState(null, '', window.location.pathname) // sleutel niet in de adresbalk laten staan
    const id = setTimeout(() => {
      if (at && rt) { setTokens({ access_token: at, refresh_token: rt }); setMode('newpass') }
      else { setMode('forgot'); setNotice({ ok: false, text: 'Deze link is verlopen of al gebruikt. Vraag hieronder een nieuwe aan.' }) }
    }, 0)
    return () => clearTimeout(id)
  }, [])

  const submit = async () => {
    if ((mode === 'signup' || mode === 'newpass') && password.length < 8) {
      return setNotice({ ok: false, text: 'Kies een wachtwoord van minstens 8 tekens.' })
    }

    if (mode === 'forgot') {
      const { error } = await recovery().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/login` })
      if (error?.status === 429) return setNotice({ ok: false, text: 'Even wachten: er is net al een mail verstuurd. Probeer het over een paar minuten.' })
      if (error && !error.status) return setNotice({ ok: false, text: 'Geen verbinding. Probeer het zo opnieuw.' })
      if (error) return setNotice({ ok: false, text: 'De mail versturen lukte niet. Probeer het later opnieuw.' })
      // zelfde melding of het adres bestaat of niet: verraadt niet wie er een account heeft
      return setNotice({ ok: true, text: 'Als dit adres een account heeft, krijg je een mail met een link. Kijk ook bij je spam.' })
    }

    if (mode === 'newpass') {
      if (!tokens) return
      const client = recovery()
      const { data, error } = await client.auth.setSession(tokens)
      if (error || !data.user) return go('forgot', { ok: false, text: 'Deze link is verlopen of al gebruikt. Vraag hieronder een nieuwe aan.' })
      const { error: updateError } = await client.auth.updateUser({ password })
      if (updateError) {
        return setNotice({ ok: false, text: updateError.code === 'same_password' ? 'Dit is je oude wachtwoord. Kies een ander.' : 'Opslaan lukte niet. Probeer een ander, sterker wachtwoord.' })
      }
      setTokens(null)
      setEmail(data.user.email ?? '')
      return go('login', { ok: true, text: 'Je wachtwoord is gewijzigd. Log in met je nieuwe wachtwoord, hier of in de app.' })
    }

    if (mode === 'signup') {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/login` }
      })
      if (error && !/registered|exists/i.test(error.message)) return setNotice({ ok: false, text: 'Aanmelden lukte niet. Probeer het opnieuw.' })
      return go('login', { ok: true, text: 'Check je e-mail voor de bevestigingslink.' })
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      return setNotice({
        ok: false,
        text: /confirm/i.test(error.message) ? 'Bevestig eerst je e-mailadres via de link in je mail.'
          : !error.status ? 'Geen verbinding. Probeer het zo opnieuw.'
          : 'E-mail of wachtwoord klopt niet.',
      })
    }
    // ander account dan de vorige keer op dit toestel? Dan niets van die vorige laten zien.
    let lastUid: string | null = null
    try { lastUid = JSON.parse(localStorage.getItem('titan_last_user') || 'null')?.uid ?? null } catch { /* oud formaat */ }
    if (lastUid !== data.user?.id) await clearAll()
    router.push('/')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setNotice(null)
    try { await submit() } catch { setNotice({ ok: false, text: 'Er ging iets mis. Probeer het opnieuw.' }) }
    setLoading(false)
  }

  return (
    <main className="auth">
      <div style={{ width: '100%', maxWidth: 380 }}>
        <div className="auth-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <TitanMark size={34} />
            <h1 className="num">Titan</h1>
          </div>
          <p className="eyebrow">{TITLES[mode]}</p>
        </div>

        <div className="card" style={{ boxShadow: 'var(--shadow-pop)' }}>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {mode === 'forgot' && !notice?.ok && (
              <p className="sub" style={{ color: 'var(--text-2)', lineHeight: 1.45 }}>Vul je e-mailadres in. Je krijgt een link om een nieuw wachtwoord te kiezen.</p>
            )}

            {mode !== 'newpass' && (
              <label className="auth-field">
                <span className="eyebrow">E-mailadres</span>
                <input type="email" autoComplete="email" placeholder="naam@email.com" value={email} onChange={e => setEmail(e.target.value)} required />
              </label>
            )}

            {mode !== 'forgot' && (
              <label className="auth-field">
                <span className="eyebrow">{mode === 'newpass' ? 'Nieuw wachtwoord' : 'Wachtwoord'}</span>
                <input
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  placeholder={mode === 'login' ? 'Je wachtwoord' : 'Minstens 8 tekens'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
              </label>
            )}

            {notice && (
              <p className={`auth-notice ${notice.ok ? 'ok' : 'err'}`} role={notice.ok ? 'status' : 'alert'}>
                <Icon name={notice.ok ? 'checkCircle' : 'x'} size={16} />
                <span>{notice.text}</span>
              </p>
            )}

            <button type="submit" disabled={loading} className="btn btn-primary btn-block btn-lg" style={{ marginTop: 6 }}>
              {loading ? 'Bezig…' : { login: 'Inloggen', signup: 'Registreren', forgot: notice?.ok ? 'Opnieuw versturen' : 'Stuur link', newpass: 'Wachtwoord opslaan' }[mode]}
            </button>

            {mode === 'login' && (
              <button type="button" className="auth-link" onClick={() => go('forgot')}>Wachtwoord vergeten?</button>
            )}
          </form>
        </div>

        <button type="button" className="auth-link" style={{ marginTop: 12 }} onClick={() => go(mode === 'login' ? 'signup' : 'login')}>
          {mode === 'login' ? 'Nog geen account? Registreer' : mode === 'signup' ? 'Al een account? Log in' : 'Terug naar inloggen'}
        </button>
      </div>
    </main>
  )
}
