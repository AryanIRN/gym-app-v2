'use client'
import { useState, useEffect, useRef } from 'react'
import { chatWithTitan } from '@/app/actions'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

export default function TitanChat({ currentUser }: { currentUser: string }) {
  // Update state type om usage te ondersteunen
  const [messages, setMessages] = useState<{role: 'user' | 'titan', content: string, usage?: any}[]>([
    { role: 'titan', content: `COMMAND CENTER ONLINE. Hoe gaan we jouw data vandaag optimaliseren, ${currentUser}?` }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const formatTitanText = (text: string) => {
    return text.split(/(\*\*.*?\*\*)/g).map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="text-blue-500 font-black">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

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
        
      const context = JSON.stringify(allLogs)
      const res = await chatWithTitan(userMsg, context) // Dit is nu een object {text, usage}
      
      setMessages(prev => [...prev, { 
        role: 'titan', 
        content: res.text, // <--- Fix: pak de .text
        usage: res.usage   // <--- Bewaar de tokens
      }])
    } catch (err) {
      setMessages(prev => [...prev, { role: 'titan', content: 'FOUT: Verbinding verbroken.' }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-[70vh] animate-in fade-in slide-in-from-right-4 duration-500">
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-4 mb-4 p-2">
        {messages.map((m, i) => (
          <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div className={`max-w-[85%] p-4 rounded-2xl text-[11px] leading-relaxed ${
              m.role === 'user' 
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/10' 
                : 'bg-zinc-900 border border-white/5 text-zinc-300'
            }`}>
              {m.role === 'titan' && (
                <span className="block text-[8px] font-black text-blue-500 mb-1 tracking-widest uppercase italic">Titan Strategist</span>
              )}
              <div className="whitespace-pre-wrap">
                {formatTitanText(m.content)}
              </div>
            </div>
            
            {/* TOKEN INDICATOR ONDER HET BERICHT */}
            {m.usage && (
              <span className="text-[7px] font-mono text-zinc-600 mt-1 px-2 uppercase">
                Tokens: {m.usage.totalTokenCount} • Est. Cost: ${((m.usage.promptTokenCount / 1000000 * 0.50) + (m.usage.candidatesTokenCount / 1000000 * 3.00)).toFixed(5)}
              </span>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-zinc-900 border border-white/5 p-4 rounded-2xl animate-pulse">
              <div className="flex gap-1">
                <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" />
                <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:0.4s]" />
              </div>
            </div>
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      <form onSubmit={sendMessage} className="relative">
        <input 
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Bericht naar Titan (${currentUser})...`}
          className={`${THEME.input} pr-12`}
        />
        <button disabled={loading} className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white">
          →
        </button>
      </form>
    </div>
  )
}