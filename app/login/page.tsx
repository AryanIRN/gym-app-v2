'use client'
import { useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from 'next/navigation'
import { THEME } from '@/lib/theme'

export default function AuthPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    if (mode === 'signup') {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` }
      })
      if (error) alert(error.message)
      else alert('Check je email voor de bevestigingslink!')
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) alert(error.message)
      else router.push('/')
    }
    setLoading(false)
  }

  return (
    <div className={`min-h-screen ${THEME.bg} flex items-center justify-center p-4`}>
      <div className={`${THEME.card} ${THEME.surface} w-full max-w-sm space-y-6 border border-white/5 p-8`}>
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-black tracking-[0.3em] text-white">TITAN <span className="text-blue-500">CORE</span></h1>
          <p className="text-[10px] text-neutral-500 uppercase font-bold tracking-widest">
            {mode === 'login' ? 'Welcome back, Athlete' : 'Create your Titan account'}
          </p>
        </div>

        <form onSubmit={handleAuth} className="space-y-4">
          <input 
            type="email" 
            placeholder="EMAIL ADDRESS" 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            className={THEME.input} 
            required 
          />
          <input 
            type="password" 
            placeholder="PASSWORD" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            className={THEME.input} 
            required 
          />
          <button 
            type="submit" 
            disabled={loading} 
            className={`${THEME.btnPrimary} w-full py-4 text-xs`}
          >
            {loading ? 'PROCESSING...' : (mode === 'login' ? 'INITIALIZE LOGIN' : 'START REGISTRATION')}
          </button>
        </form>

        <button 
          onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
          className="w-full text-[10px] text-neutral-500 hover:text-white uppercase font-black tracking-widest transition-colors"
        >
          {mode === 'login' ? 'Need an account? Sign Up' : 'Already a Titan? Log In'}
        </button>
      </div>
    </div>
  )
}