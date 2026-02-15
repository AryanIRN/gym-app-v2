'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'

interface Message {
  id: string
  created_at: string
  username: string
  content: string
  type: 'chat' | 'pr' | 'workout'
}

export default function WarRoomChat({ currentUser }: { currentUser: string }) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  // 1. Initial Load & Realtime Setup
  useEffect(() => {
    // Haal de eerste 50 berichten op
    const fetchInitial = async () => {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50)
      
      if (data) setMessages(data.reverse())
    }
    fetchInitial()

    // Realtime Kanaal (Versimpelde versie)
    const channel = supabase
      .channel('public:messages') // Simpele naamgeving
      .on(
        'postgres_changes',
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'messages' 
        },
        (payload) => {
          const newMessage = payload.new as Message
          // Voorkom dubbele berichten (als we het zelf al hebben toegevoegd)
          setMessages((current) => {
            if (current.some(msg => msg.id === newMessage.id)) return current
            return [...current, newMessage]
          })
        }
      )
      .subscribe((status) => {
        // Dit helpt ons debuggen in de console (F12)
        console.log('TITAN WAR ROOM STATUS:', status)
      })

    // Opruimen bij verlaten pagina
    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  // 2. Auto-scroll naar beneden bij nieuw bericht
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  // 3. Versturen (Met Optimistic Update)
  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim()) return

    const content = input.trim()
    // Maak invoerveld direct leeg voor snelheid
    setInput('') 

    // A. OPTIMISTIC UPDATE: Toon bericht DIRECT aan jezelf
    const tempId = Math.random().toString() // Tijdelijk ID
    const optimisticMsg: Message = {
        id: tempId,
        created_at: new Date().toISOString(),
        username: currentUser,
        content: content,
        type: 'chat'
    }
    setMessages((prev) => [...prev, optimisticMsg])

    // B. Stuur naar Database
    const { error } = await supabase
        .from('messages')
        .insert([{ username: currentUser, content, type: 'chat' }])

    // Als er een error is, verwijder het bericht weer (of toon foutmelding)
    if (error) {
        console.error('Fout bij versturen:', error)
        alert("Bericht kon niet worden verzonden")
        setMessages((prev) => prev.filter(m => m.id !== tempId))
    }
  }

  return (
    <div className="flex flex-col h-[75vh] bg-black border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="p-4 bg-zinc-900/50 border-b border-white/5 flex justify-between items-center">
        <div>
          <h2 className="text-[10px] font-black text-primary uppercase tracking-[0.3em]">War Room</h2>
          <div className="flex items-center gap-1.5">
             <div className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
             <p className="text-[7px] text-zinc-500 uppercase font-bold">Live Feed</p>
          </div>
        </div>
        <span className="text-xl">⚔️</span>
      </div>

      {/* Berichten Lijst */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-zinc-900/20 to-black">
        {messages.map((msg) => {
          const isMe = msg.username === currentUser
          const isSystem = msg.type !== 'chat'

          // Systeem berichten (PR's etc)
          if (isSystem) {
            return (
              <div key={msg.id} className="flex justify-center py-2 animate-in fade-in zoom-in duration-700">
                <p className="bg-primary/5 border border-primary/20 px-4 py-1.5 rounded-full text-[8px] font-black text-primary uppercase tracking-tighter shadow-[0_0_15px_rgba(var(--primary),0.1)]">
                  {msg.content}
                </p>
              </div>
            )
          }

          // Chat berichten
          return (
            <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} animate-in slide-in-from-bottom-2 duration-300`}>
              <span className="text-[7px] font-black text-zinc-600 uppercase mb-1 px-2">{msg.username}</span>
              <div className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-xs font-medium ${
                isMe 
                  ? 'bg-primary text-white rounded-tr-none shadow-[0_0_15px_rgba(var(--primary),0.2)]' 
                  : 'bg-zinc-900 text-zinc-200 rounded-tl-none border border-white/5'
              }`}>
                {msg.content}
              </div>
              <span className="text-[6px] text-zinc-700 mt-1 px-1 opacity-50">
                {new Date(msg.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
              </span>
            </div>
          )
        })}
      </div>

      {/* Input Veld */}
      <form onSubmit={send} className="p-4 bg-zinc-900/50 border-t border-white/5 flex gap-2">
        <input 
            value={input} 
            onChange={e => setInput(e.target.value)} 
            placeholder="DROP A LINE..." 
            className="flex-1 bg-black border border-white/10 rounded-xl px-4 py-3 text-[10px] font-bold text-white focus:outline-none focus:border-primary uppercase tracking-wider transition-colors" 
        />
        <button type="submit" className="bg-primary text-white w-12 h-12 rounded-xl flex items-center justify-center font-black hover:scale-105 active:scale-95 transition-all shadow-lg shadow-primary/20">
            ➔
        </button>
      </form>
    </div>
  )
}