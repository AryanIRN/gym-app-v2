'use client'
import { useState, useEffect, useRef } from 'react'
import { chatWithTitan, verifyChatPassword } from '@/app/actions'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

export default function TitanChat({ currentUser }: { currentUser: string }) {
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [password, setPassword] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [messages, setMessages] = useState<{role: 'user' | 'titan', content: string, usage?: any}[]>([
    { role: 'titan', content: `COMMAND CENTER ONLINE. Voer autorisatiecode in voor toegang, ${currentUser}.` }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const authStatus = sessionStorage.getItem(`titan_auth_${currentUser}`)
    if (authStatus === 'true') setIsAuthorized(true)
  }, [currentUser])

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsVerifying(true)
    const success = await verifyChatPassword(password)
    if (success) {
      setIsAuthorized(true)
      sessionStorage.setItem(`titan_auth_${currentUser}`, 'true')
    } else {
      alert("TOEGANG GEWEIGERD")
      setPassword('')
    }
    setIsVerifying(false)
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || loading) return
    const userMsg = input
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: userMsg }])
    setLoading(true)

    const { data: allLogs } = await supabase.from('logs').select('*').eq('username', currentUser).order('datum', { ascending: false }).limit(30)
    const res = await chatWithTitan(userMsg, JSON.stringify(allLogs))
    setMessages(prev => [...prev, { role: 'titan', content: res.text, usage: res.usage }])
    setLoading(false)
  }

  if (!isAuthorized) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] space-y-4">
        <div className="text-2xl animate-bounce">🔒</div>
        <form onSubmit={handleAuth} className="w-full max-w-[200px] space-y-2">
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="CODE..." className={THEME.input + " text-center font-black tracking-widest"} autoFocus />
          <button type="submit" className="w-full bg-blue-600 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest text-white shadow-lg shadow-blue-500/20">
            {isVerifying ? 'Verifying...' : 'Unlock Chat'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[70vh]">
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 mb-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[85%] p-4 rounded-2xl text-[11px] ${m.role === 'user' ? 'bg-blue-600 text-white' : 'bg-zinc-900 border border-white/5 text-zinc-300'}`}>
               {m.content}
            </div>
            {m.usage && <span className="text-[7px] text-zinc-600 mt-1 uppercase">Tokens: {m.usage.totalTokenCount}</span>}
          </div>
        ))}
        <div ref={scrollRef} />
      </div>
      <form onSubmit={sendMessage} className="relative">
        <input value={input} onChange={e => setInput(e.target.value)} placeholder="Bericht..." className={THEME.input + " pr-12"} />
        <button className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-500 font-bold">→</button>
      </form>
    </div>
  )
}