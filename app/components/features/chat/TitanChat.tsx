'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { Trash2 } from 'lucide-react'
import PageHeader from '@/app/components/ui/PageHeader'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'

// Markdown formatter
const formatMessage = (text: string) => {
  return text.split('\n').map((line, i) => {
    if (line.startsWith('### ')) return <h3 key={i} className="text-primary font-black mt-4 mb-2 uppercase tracking-widest text-[12px]">{line.replace('### ', '')}</h3>
    const boldFormatted = line.split(/(\*\*.*?\*\*)/g).map((part, j) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={j} className="text-white font-black">{part.slice(2, -2)}</strong>
      }
      return part
    })
    if (line.trim().startsWith('* ')) return <li key={i} className="ml-4 list-disc text-neutral-400 my-1">{boldFormatted}</li>
    return <p key={i} className="mb-2 leading-relaxed">{boldFormatted}</p>
  })
}

interface ChatMessage {
  role: 'user' | 'titan'
  content: string
  usage?: any
  cost?: number
}

export default function TitanChat({ currentUser }: { currentUser: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)
  const confirm = useConfirm()

  // Chat history laden bij opstart
  useEffect(() => {
    const loadHistory = async () => {
      setLoadingHistory(true)
      const { data } = await supabase
        .from('chat_messages')
        .select('role, content')
        .eq('username', currentUser)
        .order('created_at', { ascending: true })
        .limit(50)

      if (data && data.length > 0) {
        setMessages(data.map(m => ({ role: m.role as 'user' | 'titan', content: m.content })))
      } else {
        setMessages([{ role: 'titan', content: `SYSTEM ONLINE. Welkom, ${currentUser}. Wat kan ik voor je doen?` }])
      }
      setLoadingHistory(false)
    }
    loadHistory()
  }, [currentUser])

  // Auto-scroll
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  // Bericht opslaan in Supabase
  const saveMessage = async (role: 'user' | 'titan', content: string) => {
    await supabase.from('chat_messages').insert({
      username: currentUser,
      role,
      content
    })
  }

  // Chat history wissen
  const clearHistory = async () => {
    const ok = await confirm({
      title: 'Alle chatgeschiedenis wissen?',
      message: 'Dit kan niet ongedaan gemaakt worden — alle eerdere berichten met Titan zijn weg.',
      destructive: true,
      confirmLabel: 'Wis alles'
    })
    if (!ok) return
    await supabase.from('chat_messages').delete().eq('username', currentUser)
    setMessages([{ role: 'titan', content: `Geheugen gewist. Wat kan ik voor je doen, ${currentUser}?` }])
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || loading) return
    const userMsg = input
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: userMsg }])
    setLoading(true)

    // Bericht opslaan
    await saveMessage('user', userMsg)

    try {
      // --- RIJKE CONTEXT OPHALEN ---
      const [logsRes, bioRes, blueprintRes, chatHistoryRes] = await Promise.all([
        supabase.from('logs').select('oefening_naam, categorie, datum, sets_data').eq('username', currentUser).order('datum', { ascending: false }),
        supabase.from('user_bio').select('current_weight, weekly_goal').eq('username', currentUser).maybeSingle(),
        supabase.from('recurring_schedule').select('day_of_week, templates(naam)').eq('username', currentUser),
        supabase.from('chat_messages').select('role, content').eq('username', currentUser).order('created_at', { ascending: false }).limit(20)
      ])

      const bio = bioRes.data
      const blueprint = blueprintRes.data
      const logs = logsRes.data || []
      const recentChat = chatHistoryRes.data?.reverse() || []

      const dagNamen: Record<number, string> = { 1: 'Ma', 2: 'Di', 3: 'Wo', 4: 'Do', 5: 'Vr', 6: 'Za', 7: 'Zo' }
      const blueprintStr = blueprint?.map((b: any) => `${dagNamen[b.day_of_week]}: ${b.templates?.naam || 'Onbekend'}`).join(', ') || 'Geen'

      // All-time PR's per oefening
      const prMap: Record<string, { gewicht: number, reps: number, datum: string }> = {}
      logs.forEach(log => {
        if (!Array.isArray(log.sets_data)) return
        log.sets_data.forEach((s: any) => {
          const w = Number(s.gewicht) || 0
          if (w > 0 && (!prMap[log.oefening_naam] || w > prMap[log.oefening_naam].gewicht)) {
            prMap[log.oefening_naam] = { gewicht: w, reps: s.reps || 0, datum: log.datum }
          }
        })
      })
      const prStr = Object.entries(prMap).map(([naam, pr]) => `${naam}: ${pr.gewicht}kg x${pr.reps} (${pr.datum})`).join(', ')

      // Laatste 14 dagen workouts
      const recentLogs = logs.filter(l => {
        const d = new Date(l.datum)
        const now = new Date()
        return (now.getTime() - d.getTime()) < 14 * 24 * 60 * 60 * 1000
      })
      const recentByDate: Record<string, string[]> = {}
      recentLogs.forEach(l => {
        if (!recentByDate[l.datum]) recentByDate[l.datum] = []
        const topSet = Array.isArray(l.sets_data) ? l.sets_data.reduce((best: any, s: any) => (Number(s.gewicht) || 0) > (Number(best.gewicht) || 0) ? s : best, { gewicht: 0, reps: 0 }) : null
        recentByDate[l.datum].push(topSet ? `${l.oefening_naam} ${topSet.gewicht}kg x${topSet.reps}` : l.oefening_naam)
      })
      const historyStr = Object.entries(recentByDate).slice(0, 7).map(([datum, oefs]) => `${datum}: ${oefs.join(', ')}`).join(' | ')

      // Recente chatgeschiedenis meesturen
      const chatHistoryStr = recentChat.map(m => `${m.role === 'user' ? 'Gebruiker' : 'Titan'}: ${m.content}`).join('\n')

      const contextSummary = [
        `Gebruiker: ${currentUser}`,
        bio?.current_weight ? `Huidig gewicht: ${bio.current_weight}kg` : null,
        bio?.weekly_goal ? `Week doel: ${bio.weekly_goal} sessies` : null,
        `Weekschema: ${blueprintStr}`,
        `All-time PR's per oefening: ${prStr || 'Nog geen data'}`,
        `Recente workouts (laatste 14 dagen): ${historyStr || 'Geen'}`,
        recentChat.length > 0 ? `\nEerdere chatberichten:\n${chatHistoryStr}` : null,
      ].filter(Boolean).join('\n')

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, context: contextSummary, username: currentUser })
      })

      if (!response.ok || !response.body) throw new Error('Stream failed')

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let fullText = ''
      let started = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        fullText += decoder.decode(value, { stream: true })
        if (!started) {
          // First chunk — replace typing indicator with real message
          started = true
          setMessages(prev => [...prev, { role: 'titan', content: fullText }])
        } else {
          setMessages(prev => {
            const next = [...prev]
            const last = next[next.length - 1]
            if (last?.role === 'titan') next[next.length - 1] = { ...last, content: fullText }
            return next
          })
        }
      }

      await saveMessage('titan', fullText)
    } catch (error) {
      setMessages(prev => [...prev, { role: 'titan', content: 'ERROR: Verbinding met Titan Core verbroken.' }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-[650px] sm:h-[600px]">

      <div className="mb-4">
        <PageHeader
          title="Titan"
          accent="AI"
          subtitle="Krachtsanalyse Module"
          highlight={`${messages.filter(m => m.role === 'user').length} berichten`}
        />
      </div>

      <div className="flex justify-end -mt-3 mb-2 px-1">
        <button
          onClick={clearHistory}
          className="text-neutral-600 hover:text-red-500 transition-colors p-1 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider"
          title="Chat wissen"
        >
          <Trash2 size={12} /> Wissen
        </button>
      </div>

      {/* Berichtenlijst */}
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-6 mb-4 px-1">
        {loadingHistory ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-[9px] text-neutral-600 uppercase font-bold tracking-widest animate-pulse">Chat laden...</span>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start animate-in fade-in slide-in-from-left-4 duration-500'}`}>
              <div className={`max-w-[90%] p-4 rounded-2xl text-[12px] shadow-sm ${m.role === 'user'
                ? 'bg-primary text-white rounded-tr-none shadow-lg shadow-primary/20'
                : 'bg-neutral-900/80 backdrop-blur-sm border border-white/5 text-neutral-300 rounded-tl-none'
                }`}>
                {m.role === 'titan' ? (
                  <div className="prose prose-invert prose-sm">
                    {formatMessage(m.content)}
                  </div>
                ) : (
                  <p>{m.content}</p>
                )}
              </div>
            </div>
          ))
        )}

        {/* TYPING INDICATOR (only while waiting for first stream chunk) */}
        {loading && messages[messages.length - 1]?.role === 'user' && (
          <div className="flex flex-col items-start animate-pulse">
            <div className="bg-neutral-900 border border-white/5 p-4 rounded-2xl rounded-tl-none flex gap-1">
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <span className="text-[7px] text-neutral-600 mt-1 uppercase font-black ml-1">Titan is analyzing...</span>
          </div>
        )}

        <div ref={scrollRef} className="h-4" />
      </div>

      {/* Inputveld */}
      <form onSubmit={sendMessage} className="relative group">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Vraag Titan iets..."
          disabled={loading}
          className={THEME.input + " pr-12 py-4 bg-neutral-900/50 border-white/5 focus:border-primary/50 transition-all"}
        />
        <button
          disabled={loading || !input.trim()}
          className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center bg-primary rounded-lg text-white font-bold disabled:opacity-30 disabled:grayscale transition-all hover:bg-accent"
        >
          {loading ? '...' : '→'}
        </button>
      </form>
    </div>
  )
}