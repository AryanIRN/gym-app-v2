'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { clearAll } from '@/lib/offline/idb'
import { useRouter } from 'next/navigation'
import { TitanMark } from '@/app/components/ui/titan'

export default function AuthPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    if (mode === 'signup') {
      if (password.length < 8) {
        alert('Kies een wachtwoord van minstens 8 tekens.')
        setLoading(false)
        return
      }
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/login` }
      })
      // zelfde melding of het adres al bestaat of niet: verraadt niet wie er een account heeft
      if (error && !/registered|exists/i.test(error.message)) alert('Aanmelden lukte niet. Probeer het opnieuw.')
      else alert('Check je e-mail voor de bevestigingslink!')
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        alert(/confirm/i.test(error.message) ? 'Bevestig eerst je e-mailadres via de link in je mail.' : 'E-mail of wachtwoord klopt niet.')
      } else {
        // ander account dan de vorige keer op dit toestel? Dan niets van die vorige laten zien.
        let lastUid: string | null = null
        try { lastUid = JSON.parse(localStorage.getItem('titan_last_user') || 'null')?.uid ?? null } catch { /* oud formaat */ }
        if (lastUid !== data.user?.id) await clearAll()
        router.push('/')
      }
    }
    setLoading(false)
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    height: 52,
    padding: '0 16px',
    background: 'var(--surface-2)',
    border: '1px solid var(--line)',
    borderRadius: 'var(--r-input)',
    color: 'var(--text)',
    fontFamily: 'var(--font-ui)',
    fontSize: 15,
    fontWeight: 500,
    outline: 'none',
    transition: 'border-color .2s var(--ease)',
  }

  const focusOn = (e: React.FocusEvent<HTMLInputElement>) => {
    e.currentTarget.style.borderColor = 'var(--accent-line)'
  }
  const focusOff = (e: React.FocusEvent<HTMLInputElement>) => {
    e.currentTarget.style.borderColor = 'var(--line)'
  }

  return (
    <main
      style={{
        minHeight: '100dvh',
        background: 'var(--bg)',
        color: 'var(--text)',
        fontFamily: 'var(--font-ui)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        WebkitFontSmoothing: 'antialiased',
      }}
    >
      <div style={{ width: '100%', maxWidth: 380 }}>
        {/* ── wordmark ─────────────────────────────────────────── */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
            marginBottom: 28,
            textAlign: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <TitanMark size={34} />
            <h1
              className="num"
              style={{
                fontSize: 34,
                letterSpacing: '0.22em',
                textTransform: 'uppercase',
                color: 'var(--text)',
                lineHeight: 1,
                margin: 0,
              }}
            >
              Titan
            </h1>
          </div>
          <p className="eyebrow">
            {mode === 'login' ? 'Welkom terug, Atleet' : 'Maak je account aan'}
          </p>
        </div>

        {/* ── form card ────────────────────────────────────────── */}
        <div className="card" style={{ boxShadow: 'var(--shadow-pop)' }}>
          <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <p className="eyebrow" style={{ marginBottom: 8 }}>E-mailadres</p>
              <input
                type="email"
                autoComplete="email"
                placeholder="naam@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={focusOn}
                onBlur={focusOff}
                style={inputStyle}
                required
              />
            </div>

            <div>
              <p className="eyebrow" style={{ marginBottom: 8 }}>Wachtwoord</p>
              <input
                type="password"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                placeholder="Je wachtwoord"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={focusOn}
                onBlur={focusOff}
                style={inputStyle}
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary btn-block btn-lg"
              style={{ marginTop: 6, opacity: loading ? 0.6 : 1 }}
            >
              {loading ? 'Bezig…' : (mode === 'login' ? 'Inloggen' : 'Registreren')}
            </button>
          </form>
        </div>

        {/* ── mode toggle ──────────────────────────────────────── */}
        <button
          type="button"
          onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
          style={{
            width: '100%',
            marginTop: 18,
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: 'var(--text-3)',
            fontFamily: 'var(--font-ui)',
            fontSize: 13,
            fontWeight: 600,
            transition: 'color .2s var(--ease)',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--text)' }}
          onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-3)' }}
        >
          {mode === 'login' ? 'Nog geen account? Registreer' : 'Al een account? Log in'}
        </button>
      </div>
    </main>
  )
}
