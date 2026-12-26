'use client'
import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { supabase, authHeaders } from '@/lib/supabase'
import { buildAiContext } from '@/lib/aiContext'
import { splitSchemas } from '@/lib/coachSchema'
import SchemaCard from './SchemaCard'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { Icon, ScreenTitle, TitanMark } from '@/app/components/ui/titan'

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
  /** Debug (owner-only weergave): via welk spoor/model/key dit antwoord kwam. */
  debug?: string
}

const SUGGESTIONS: { text: string; icon: string }[] = [
  { text: 'Maak een push schema', icon: 'layers' },
  { text: 'Hoe forceer ik bench progressie?', icon: 'trendUp' },
  { text: 'Analyseer mijn week', icon: 'chart' },
]

export default function TitanChat({ currentUser }: { currentUser: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(true)
  // Owner-only keuze: gratis of betaalde Gemini-key. De kennis (geschiedenis
  // + trainingscontext) is voor beide identiek — alleen het spoor verschilt.
  const [tier, setTier] = useState<'free' | 'paid'>(() => {
    if (typeof window === 'undefined') return 'free'
    return localStorage.getItem('titan_ai_tier') === 'paid' ? 'paid' : 'free'
  })
  const chooseTier = (t: 'free' | 'paid') => {
    setTier(t)
    if (typeof window !== 'undefined') localStorage.setItem('titan_ai_tier', t)
  }
  const scrollRef = useRef<HTMLDivElement>(null)
  const confirm = useConfirm()

  // Chat history laden bij opstart
  useEffect(() => {
    const loadHistory = async () => {
      setLoadingHistory(true)
      // nieuwste 50 ophalen en omdraaien voor weergave — oplopend + limit
      // pakte de oudste 50 ooit, waardoor nieuwe berichten 'verdwenen'
      const { data, error } = await supabase
        .from('chat_messages')
        .select('role, content')
        .eq('username', currentUser)
        .order('created_at', { ascending: false })
        .limit(50)

      if (error) console.error('Chatgeschiedenis laden mislukt:', error)
      if (data && data.length > 0) {
        setMessages([...data].reverse().map(m => ({ role: m.role as 'user' | 'titan', content: m.content })))
      } else {
        setMessages([{ role: 'titan', content: `Hoi ${currentUser}! Ik ken je trainingen. Vraag me om een schema, advies over je progressie of een analyse van je week.` }])
      }
      setLoadingHistory(false)
    }
    loadHistory()
  }, [currentUser])

  // Auto-scroll: bij het openen direct (zonder zichtbaar scrollen) onderaan
  // staan; daarna soepel meescrollen met nieuwe berichten.
  const didInitialScroll = useRef(false)
  useEffect(() => {
    if (loadingHistory) return
    scrollRef.current?.scrollIntoView({ behavior: didInitialScroll.current ? 'smooth' : 'auto' })
    didInitialScroll.current = true
  }, [messages, loading, loadingHistory])

  // Bericht opslaan in Supabase
  const saveMessage = async (role: 'user' | 'titan', content: string) => {
    const { error } = await supabase.from('chat_messages').insert({
      username: currentUser,
      role,
      content
    })
    if (error) console.error('Chatbericht opslaan mislukt:', error)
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
    // Gespreksbeurten tot nu toe (zonder dit nieuwe bericht) als echte
    // user/model-history voor de AI — maakt vervolgvragen veel slimmer.
    const priorTurns = messages
      .slice(-16)
      .map(m => ({ role: m.role === 'user' ? 'user' : 'model', content: m.content }))
    setMessages(prev => [...prev, { role: 'user', content: userMsg }])
    setLoading(true)

    // Bericht opslaan
    await saveMessage('user', userMsg)

    try {
      // Rijke, gestructureerde context (status, trends, balans, PR's) uit
      // de volledige geschiedenis — voorbij de 1000-rij cap van Supabase.
      const contextSummary = await buildAiContext(currentUser)

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ message: userMsg, context: contextSummary, tier, history: priorTurns })
      })

      if (!response.ok) {
        // bv. daglimiet bereikt (429) — toon de servertekst als Titan-bericht
        const errText = await response.text().catch(() => '')
        setMessages(prev => [...prev, { role: 'titan', content: errText || 'Er ging iets mis bij je coach. Probeer het zo nog eens.' }])
        return
      }
      if (!response.body) throw new Error('Stream failed')

      // Debug-headers van de server: welk spoor/model dit antwoord geeft
      const dbgTier = response.headers.get('X-Titan-Tier')
      const dbgModel = response.headers.get('X-Titan-Model')
      const debug = dbgTier ? `${dbgTier === 'paid' ? 'Pro' : 'Gratis'} · ${dbgModel}` : undefined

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
          setMessages(prev => [...prev, { role: 'titan', content: fullText, debug }])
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
      setMessages(prev => [...prev, { role: 'titan', content: navigator.onLine ? 'De verbinding viel weg. Stuur je bericht nog eens.' : 'Je hebt geen internet. Je coach antwoordt weer zodra je verbinding hebt.' }])
    } finally {
      setLoading(false)
    }
  }

  const showTyping = loading && messages[messages.length - 1]?.role === 'user'

  return (
    <div className="page" style={{ paddingBottom: 220, minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <ScreenTitle
        eyebrow="TITAN AI"
        title="Coach"
        right={
          <button onClick={clearHistory} className="btn btn-ghost btn-sm anim-up" aria-label="Nieuw gesprek (chat wissen)">
            <Icon name="refresh" size={14} /> Nieuw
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
            const { text, schemas } = mine ? { text: m.content, schemas: [] } : splitSchemas(m.content)
            return (
              <div key={i} className="anim-up" style={{ display: 'flex', flexDirection: 'column', alignItems: mine ? 'flex-end' : 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, maxWidth: '100%', flexDirection: mine ? 'row-reverse' : 'row' }}>
                {!mine && (
                  <span className="coach-avatar" aria-hidden="true"><TitanMark size={15} glow={false} /></span>
                )}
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
                  {mine ? text : <div>{formatMessage(text)}{schemas.map((s, k) => <SchemaCard key={k} schema={s} currentUser={currentUser} />)}</div>}
                </div>
                </div>
                {/* debug-label (alleen eigenaar): welk spoor/model/key dit antwoord gaf */}
                {!mine && m.debug && currentUser === 'Aryan' && (
                  <span className="sub" style={{ fontSize: 9.5, color: 'var(--text-3)', marginTop: 4, paddingLeft: 6, letterSpacing: '0.04em' }}>
                    {m.debug}
                  </span>
                )}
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
        <div className="anim-up d2" style={{ marginTop: 'var(--s-5)' }}>
          <p className="form-label" style={{ marginTop: 0 }}>Probeer bijvoorbeeld</p>
          <div className="card list">
            {SUGGESTIONS.map((sg, i) => (
              <button key={i} className="list-row" onClick={() => sendMessage(sg.text)} disabled={loading}>
                <span className="icon-badge sm accent"><Icon name={sg.icon} size={15} /></span>
                <span className="row-main row-title" style={{ fontSize: 14.5, fontWeight: 500 }}>{sg.text}</span>
                <Icon name="arrowR" size={16} color="var(--text-3)" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Invoerbalk: via een portal in de app-shell, zodat hij echt onderaan
          vast staat (in het scrollgebied werkt position:fixed niet door de animatie). */}
      {typeof document !== 'undefined' && document.querySelector('.titan') && createPortal(
        <div className="chat-dock" role="region" aria-label="Bericht aan je coach">
          {currentUser === 'Aryan' && (
            <div className="seg" style={{ width: 132, padding: 2, marginBottom: 'var(--s-2)' }}>
              <button className={tier === 'free' ? 'on' : ''} onClick={() => chooseTier('free')} disabled={loading} style={{ fontSize: 11, padding: '5px 6px' }}>Gratis</button>
              <button
                className={tier === 'paid' ? 'on' : ''}
                onClick={() => chooseTier('paid')}
                disabled={loading}
                style={{ fontSize: 11, padding: '5px 6px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 3, ...(tier === 'paid' ? { background: 'var(--gold-soft)', color: 'var(--gold-text)' } : {}) }}
              >
                <Icon name="zap" size={10} /> Pro
              </button>
            </div>
          )}
          <div className="chat-input">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') sendMessage() }}
              placeholder="Vraag je coach…"
              disabled={loading}
              aria-label="Bericht aan je coach"
            />
            <button className="chat-send" onClick={() => sendMessage()} disabled={loading || !input.trim()} aria-label="Versturen">
              <Icon name="send" size={16} />
            </button>
          </div>
        </div>,
        document.querySelector('.titan')!,
      )}
    </div>
  )
}
