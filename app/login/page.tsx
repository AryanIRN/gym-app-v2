'use client'
import { useState } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const router = useRouter()
  // Maak de client aan met de nieuwe SSR methode
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setError("TOEGANG GEWEIGERD: Check je codes.")
      setLoading(false)
    } else {
      router.refresh()
      router.push('/')
    }
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-black text-white tracking-tighter italic uppercase">Titan <span className="text-blue-500">Core</span></h1>
          <div className="h-1 w-12 bg-blue-600 mx-auto mt-2 rounded-full shadow-[0_0_15px_#2563eb]" />
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <input 
            type="email" 
            placeholder="IDENTIFICATION EMAIL" 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-zinc-900 border border-white/5 p-4 rounded-2xl text-white text-[10px] font-bold outline-none focus:border-blue-500/50 transition-all uppercase tracking-widest"
          />
          <input 
            type="password" 
            placeholder="ACCESS CODE" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-zinc-900 border border-white/5 p-4 rounded-2xl text-white text-[10px] font-bold outline-none focus:border-blue-500/50 transition-all uppercase tracking-widest"
          />
          {error && <p className="text-[9px] text-red-500 font-black text-center uppercase tracking-[0.2em]">{error}</p>}
          <button disabled={loading} className="w-full py-5 bg-blue-600 text-white font-black text-[10px] uppercase tracking-[0.3em] rounded-2xl active:scale-95 transition-all">
            {loading ? "AUTHORIZING..." : "INITIALIZE SESSION"}
          </button>
        </form>
      </div>
    </div>
  )
}