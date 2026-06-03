'use client'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { Icon, ScreenTitle } from '@/app/components/ui/titan'

// Markdown formatter
const formatMessage = (text: string) => {
  return text.split('\n').map((line, i) => {
    if (line.startsWith('### ')) return <h3 key={i} style={{ fontFamily: 'var(--font-num)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: 12, color: 'var(--text)', margin: '14px 0 6px' }}>{line.replace('### ', '')}</h3>
    const boldFormatted = line.split(/(\*\*.*?\*\*)/g).map((part, j) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={j} style={{ fontWeight: 700, color: 'var(--text)' }}>{part.slice(2, -2)}</strong>
      }
      return part
    })
    if (line.trim().startsWith('* ')) return <li key={i} style={{ marginLeft: 16, listStyle: 'disc', color: 'var(--text-2)', margin: '4px 0 4px 16px' }}>{boldFormatted}</li>
    return <p key={i} style={{ margin: '0 0 6px', lineHeight: 1.5 }}>{boldFormatted}</p>
  })
}

interface ChatMessage {
  role: 'user' | 'titan'
  content: string
  usage?: unknown
  cost?: number
}

const SUGGESTIONS = ['Maak een push schema', 'Hoe forceer ik bench progressie?', 'Analyseer mijn week']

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

  const sendMessage = async (text?: string) => {
    const userMsg = (text ?? input).trim()
    if (!userMsg || loading) return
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
      const blueprintStr = blueprint?.map((b: { day_of_week: number; templates: { naam: string } | { naam: string }[] | null }) => {
        const tpl = Array.isArray(b.templates) ? b.templates[0] : b.templates
        return `${dagNamen[b.day_of_week]}: ${tpl?.naam || 'Onbekend'}`
      }).join(', ') || 'Geen'

      // All-time PR's per oefening
      const prMap: Record<string, { gewicht: number, reps: number, datum: string }> = {}
      logs.forEach(log => {
        if (!Array.isArray(log.sets_data)) return
        log.sets_data.forEach((s: { gewicht?: number | string; reps?: number }) => {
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
        const topSet = Array.isArray(l.sets_data) ? l.sets_data.reduce((best: { gewicht: number | string; reps: number }, s: { gewicht?: number | string; reps?: number }) => (Number(s.gewicht) || 0) > (Number(best.gewicht) || 0) ? { gewicht: s.gewicht ?? 0, reps: s.reps ?? 0 } : best, { gewicht: 0, reps: 0 }) : null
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
    } catch {
      setMessages(prev => [...prev, { role: 'titan', content: 'ERROR: Verbinding met Titan Core verbroken.' }])
    } finally {
      setLoading(false)
    }
  }

  const showTyping = loading && messages[messages.length - 1]?.role === 'user'

  return (
    <div className="page" style={{ paddingBottom: 150, minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <ScreenTitle
        eyebrow="Jouw coach"
        title="TITAN AI"
        right={
          <button
            onClick={clearHistory}
            className="avatar anim-up"
            title="Chat wissen"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-line)' }}
          >
            <Icon name="sparkles" size={18} color="var(--accent-2)" />
          </button>
        }
      />

      <div className="stack" style={{ ['--stack' as string]: '12px', flex: 1 }}>
        {loadingHistory ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 0' }}>
            <span className="eyebrow" style={{ color: 'var(--text-3)' }}>Chat laden…</span>
          </div>
        ) : (
          messages.map((m, i) => {
            const mine = m.role === 'user'
            return (
              <div key={i} className="anim-up" style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start' }}>
                <div
                  style={{
                    maxWidth: '82%',
                    padding: '12px 15px',
                    borderRadius: 18,
                    fontSize: 14.5,
                    lineHeight: 1.5,
                    background: mine ? 'var(--accent)' : 'var(--surface)',
                    color: mine ? 'var(--on-accent)' : 'var(--text)',
                    border: mine ? 'none' : '1px solid var(--line)',
                    borderBottomRightRadius: mine ? 5 : 18,
                    borderBottomLeftRadius: mine ? 18 : 5,
                  }}
                >
                  {mine ? m.content : <div>{formatMessage(m.content)}</div>}
                </div>
              </div>
            )
          })
        )}

        {/* TYPING INDICATOR (only while waiting for first stream chunk) */}
        {showTyping && (
          <div style={{ display: 'flex' }}>
            <div style={{ padding: '14px 16px', borderRadius: 18, borderBottomLeftRadius: 5, background: 'var(--surface)', border: '1px solid var(--line)', display: 'flex', gap: 5 }}>
              {[0, 1, 2].map(i => (
                <span key={i} style={{ width: 7, height: 7, borderRadius: 99, background: 'var(--text-3)', animation: `pulse-dot 1s ${i * 0.2}s infinite` }} />
              ))}
            </div>
          </div>
        )}

        <div ref={scrollRef} />
      </div>

      {/* Suggestiechips bij korte/lege conversatie */}
      {!loadingHistory && messages.length <= 1 && (
        <div className="anim-up d2" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
          {SUGGESTIONS.map((s, i) => (
            <button
              key={i}
              className="chip"
              onClick={() => sendMessage(s)}
              disabled={loading}
              style={{ background: 'var(--surface)', border: '1px solid var(--line)', color: 'var(--text-2)', padding: '9px 13px' }}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Inputbalk */}
      <div style={{ position: 'absolute', left: 'var(--gut)', right: 'var(--gut)', bottom: 96, display: 'flex', gap: 9 }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', background: 'var(--surface)', border: '1px solid var(--line-strong)', borderRadius: 999, padding: '5px 6px 5px 18px' }}>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') sendMessage() }}
            placeholder="Vraag je coach…"
            disabled={loading}
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)', fontSize: 15, fontFamily: 'var(--font-ui)' }}
          />
          <button
            className="fab"
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            style={{ width: 40, height: 40, margin: 0, border: 'none', boxShadow: 'none', opacity: loading || !input.trim() ? 0.4 : 1 }}
          >
            <Icon name="send" size={18} color="var(--on-accent)" />
          </button>
        </div>
      </div>
    </div>
  )
}
