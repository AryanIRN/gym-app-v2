'use client'
import { useState, useEffect, useRef } from 'react'
import { chatWithTitan, verifyChatPassword } from '@/app/actions'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

// Een simpele functie om Markdown-achtige teksten om te zetten naar HTML elementen
const formatMessage = (text: string) => {
  return text.split('\n').map((line, i) => {
    // Headers (###) -> Text Primary
    if (line.startsWith('### ')) return <h3 key={i} className="text-primary font-black mt-4 mb-2 uppercase tracking-widest text-[12px]">{line.replace('### ', '')}</h3>
    // Bold (**text**)
    const boldFormatted = line.split(/(\*\*.*?\*\*)/g).map((part, j) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={j} className="text-white font-black">{part.slice(2, -2)}</strong>
      }
      return part
    })
    // Lijstjes (*)
    if (line.trim().startsWith('* ')) return <li key={i} className="ml-4 list-disc text-zinc-400 my-1">{boldFormatted}</li>
    
    return <p key={i} className="mb-2 leading-relaxed">{boldFormatted}</p>
  })
}

export default function TitanChat({ currentUser }: { currentUser: string }) {
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [password, setPassword] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  // Toegevoegd: cost in de state van berichten
  const [messages, setMessages] = useState<{role: 'user' | 'titan', content: string, usage?: any, cost?: number}[]>([
    { role: 'titan', content: `SYSTEM ONLINE. Welkom bij de interface, ${currentUser}. Wachtend op autorisatie-code...` }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auto-scroll effect
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    const authStatus = sessionStorage.getItem(`titan_auth_${currentUser}`)
    if (authStatus === 'true') {
        setIsAuthorized(true)
        setMessages([{ role: 'titan', content: `INTERFACE UNLOCKED. Ready for analysis, ${currentUser}.` }])
    }
  }, [currentUser])

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsVerifying(true)
    const success = await verifyChatPassword(password)
    if (success) {
      setIsAuthorized(true)
      sessionStorage.setItem(`titan_auth_${currentUser}`, 'true')
      setMessages([{ role: 'titan', content: `ACCESS GRANTED. Welkom terug, Titan. Hoe kan ik je training optimaliseren?` }])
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

    try {
        const { data: allLogs } = await supabase
            .from('logs')
            .select('*')
            .eq('username', currentUser)
            .order('datum', { ascending: false })
            .limit(30)

        const res = await chatWithTitan(userMsg, JSON.stringify(allLogs))
        // HIER WORDT DE COST OPGESLAGEN
        setMessages(prev => [...prev, { 
          role: 'titan', 
          content: res.text, 
          usage: res.usage, 
          cost: res.cost 
        }])
    } catch (error) {
        setMessages(prev => [...prev, { role: 'titan', content: "ERROR: Verbinding met Titan Core verbroken." }])
    } finally {
        setLoading(false)
    }
  }

  if (!isAuthorized) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] space-y-6">
        <div className="relative">
            <div className="text-4xl animate-pulse">🔒</div>
            {/* Glow is nu Theme Color */}
            <div className="absolute -inset-4 bg-primary/10 blur-xl rounded-full" />
        </div>
        <div className="text-center space-y-1">
            {/* Text is nu Theme Color */}
            <h2 className="text-[10px] font-black text-primary uppercase tracking-[0.3em]">Secure Interface</h2>
            <p className="text-[9px] text-zinc-600 uppercase italic">Encrypted Connection Required</p>
        </div>
        <form onSubmit={handleAuth} className="w-full max-w-[220px] space-y-3">
          <input 
            type="password" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            placeholder="ACCESS CODE..." 
            className={THEME.input + " text-center font-black tracking-[0.5em] border-white/5 bg-black/40"} 
            autoFocus 
          />
          <button 
            type="submit" 
            disabled={isVerifying}
            className={THEME.btnPrimary + " w-full"}
          >
            {isVerifying ? 'Verifying...' : 'Initialize Titan'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[75vh]">
      {/* Berichtenlijst */}
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-6 mb-4 px-1">
        {messages.map((m, i) => (
          <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start animate-in fade-in slide-in-from-left-4 duration-500'}`}>
            <div className={`max-w-[90%] p-4 rounded-2xl text-[12px] shadow-sm ${
                m.role === 'user' 
                ? 'bg-primary text-white rounded-tr-none shadow-lg shadow-primary/20' // USER BERICHT IS NU THEME KLEUR
                : 'bg-zinc-900/80 backdrop-blur-sm border border-white/5 text-zinc-300 rounded-tl-none'
            }`}>
               {m.role === 'titan' ? (
                 <div className="prose prose-invert prose-sm">
                    {formatMessage(m.content)}
                 </div>
               ) : (
                 <p>{m.content}</p>
               )}
            </div>
            {m.usage && (
                <div className="flex gap-2 mt-1 px-1">
                    <span className="text-[7px] text-zinc-700 uppercase font-black tracking-tighter">Titan v4.2</span>
                    <span className="text-[7px] text-zinc-700 uppercase font-black tracking-tighter">|</span>
                    <span className="text-[7px] text-zinc-700 uppercase font-black tracking-tighter">{m.usage.totalTokenCount} TKNS</span>
                    <span className="text-[7px] text-zinc-700 uppercase font-black tracking-tighter">|</span>
                    {/* COST TEXT IS NU THEME COLOR */}
                    <span className="text-[7px] text-primary uppercase font-black tracking-tighter">
                      ${m.cost?.toFixed(5) || '0.00000'}
                    </span>
                </div>
            )}
          </div>
        ))}

        {/* TYPING INDICATOR (THEME AWARE) */}
        {loading && (
          <div className="flex flex-col items-start animate-pulse">
            <div className="bg-zinc-900 border border-white/5 p-4 rounded-2xl rounded-tl-none flex gap-1">
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <span className="text-[7px] text-zinc-600 mt-1 uppercase font-black ml-1">Titan is analyzing logs...</span>
          </div>
        )}
        
        <div ref={scrollRef} className="h-4" />
      </div>

      {/* Inputveld */}
      <form onSubmit={sendMessage} className="relative group">
        <input 
          value={input} 
          onChange={e => setInput(e.target.value)} 
          placeholder="Ask Titan about your progress..." 
          disabled={loading}
          // Focus border is nu Theme Aware
          className={THEME.input + " pr-12 py-4 bg-zinc-900/50 border-white/5 focus:border-primary/50 transition-all"} 
        />
        <button 
          disabled={loading || !input.trim()}
          // Send knop is nu Theme Aware
          className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center bg-primary rounded-lg text-white font-bold disabled:opacity-30 disabled:grayscale transition-all hover:bg-accent"
        >
          {loading ? '...' : '→'}
        </button>
      </form>
    </div>
  )
}