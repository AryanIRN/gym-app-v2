'use client'
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase, authHeaders } from '@/lib/supabase'
import { shortDate, todayLocal, toLocalDateString } from '@/lib/date'
import { splitSchemas } from '@/lib/coachSchema'
import { shiftDay } from '@/lib/coach/context'
import { suggestionsFor, type RecentLog, type Suggestion } from '@/lib/coach/suggestions'
import type { CoachEvent } from '@/lib/coach/engine'
import ChatText from './ChatText'
import SchemaCard from './SchemaCard'
import WeekCard from './WeekCard'
import WeekForm from './WeekForm'
import { usualDays } from '@/lib/coach/weekQuestion'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { Icon, ScreenTitle, TitanMark } from '@/app/components/ui/titan'

interface ChatMessage {
  role: 'user' | 'titan'
  content: string
  /** tijdstip in ms; 0 = begroeting, hoort niet bij het gesprek */
  at: number
  /** Alleen voor de eigenaar: welk model dit antwoord gaf. */
  debug?: string
  /** mislukt: niet bewaren; 'retry' = opnieuw proberen heeft zin */
  failed?: 'retry' | 'final'
}

/** Ouder dan dit hoort niet meer bij het gesprek van nu (zelfde grens als op de server). */
const TALK_MS = 48 * 3600_000

const dayLabel = (at: number) => {
  const iso = toLocalDateString(new Date(at)), today = todayLocal()
  return iso === today ? 'Vandaag' : iso === shiftDay(today, -1) ? 'Gisteren' : shortDate(iso, iso.slice(0, 4) !== today.slice(0, 4))
}

/** Leest het antwoord regel voor regel (NDJSON). */
async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<CoachEvent | { t: 'error'; v: string }> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let rest = ''
  for (;;) {
    const { done, value } = await reader.read()
    rest += decoder.decode(value, { stream: !done })
    const lines = rest.split('\n')
    rest = done ? '' : lines.pop()!
    for (const l of lines) if (l.trim()) yield JSON.parse(l)
    if (done) return
  }
}

export default function TitanChat({ currentUser }: { currentUser: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [ideas, setIdeas] = useState<Suggestion[]>([])
  const [fresh, setFresh] = useState(true) // geen gesprek van de laatste twee dagen
  const [weekForm, setWeekForm] = useState(false)
  const [usual, setUsual] = useState<number[]>([])
  const isOwner = currentUser === 'Aryan'
  // Alleen de eigenaar kiest: gratis of betaald. De kennis is voor beide gelijk.
  const [tier, setTier] = useState<'free' | 'paid'>(() => {
    if (typeof window === 'undefined') return 'free'
    return localStorage.getItem('titan_ai_tier') === 'paid' ? 'paid' : 'free'
  })
  const chooseTier = (t: 'free' | 'paid') => {
    setTier(t)
    localStorage.setItem('titan_ai_tier', t)
  }
  const endRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLTextAreaElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const confirm = useConfirm()

  useEffect(() => {
    const load = async () => {
      setLoadingHistory(true)
      // nieuwste 50 ophalen en omdraaien voor weergave
      const { data, error } = await supabase
        .from('chat_messages')
        .select('role, content, created_at')
        .eq('username', currentUser)
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) console.error('Chatgeschiedenis laden mislukt:', error)
      const old = [...(data ?? [])].reverse().map(m => ({ role: m.role as 'user' | 'titan', content: m.content as string, at: Date.parse(m.created_at) || 1 }))
      setMessages(old.length ? old : [{ role: 'titan', content: `Hoi ${currentUser}. Ik heb je logs en notities gelezen. Waar kan ik mee helpen?`, at: 0 }])
      setFresh(!old.some(m => Date.now() - m.at < TALK_MS))
      setLoadingHistory(false)
    }
    load()
  }, [currentUser])

  // vragen die nu zinvol zijn
  useEffect(() => {
    const load = async () => {
      const today = todayLocal()
      const day = new Date().getDay() || 7
      const [logs, own, week] = await Promise.all([
        supabase.from('logs').select('oefening_naam, datum, notitie').eq('username', currentUser).gte('datum', shiftDay(today, -14)).limit(300),
        supabase.from('workout_schedule').select('is_completed, templates(naam)').eq('username', currentUser).eq('scheduled_date', today),
        supabase.from('recurring_schedule').select('day_of_week, templates(naam)').eq('username', currentUser),
      ])
      type Named = { templates?: { naam?: string } | { naam?: string }[] | null; is_completed?: boolean; day_of_week?: number }
      const naam = (r: Named | null | undefined) => (Array.isArray(r?.templates) ? r.templates[0]?.naam : r?.templates?.naam) ?? null
      const mine = (own.data ?? []) as Named[]
      const routine = (week.data ?? []) as Named[]
      setUsual(usualDays(routine.map(r => r.day_of_week!), (logs.data ?? []).map(l => l.datum as string)))
      const plan = naam(mine.find(p => !p.is_completed)) ?? (mine.length ? null : naam(routine.find(r => r.day_of_week === day)))
      setIdeas(suggestionsFor((logs.data ?? []) as RecentLog[], today, plan))
    }
    load()
  }, [currentUser])

  // Bij het openen direct onderaan staan. Daarna meescrollen tot je zelf omhoog
  // gaat, maar nooit verder dan het begin van het antwoord: dat wil je lezen.
  const placed = useRef(false)
  const stick = useRef(true)
  useEffect(() => {
    const box = endRef.current?.closest('.scroll')
    if (!box) return
    let last = box.scrollTop
    const onScroll = () => {
      if (box.scrollTop < last - 2) stick.current = false
      last = box.scrollTop
    }
    box.addEventListener('scroll', onScroll, { passive: true })
    return () => box.removeEventListener('scroll', onScroll)
  }, [])
  const follow = useCallback((force = false) => {
    const end = endRef.current, box = end?.closest('.scroll')
    if (!end || !box) return
    const view = box.getBoundingClientRect()
    const under = end.getBoundingClientRect().bottom + 200 - view.bottom
    if (force) stick.current = true
    if (under <= 0 || !stick.current) return
    const rows = box.querySelectorAll('.chat-row')
    const start = (rows[rows.length - 1]?.getBoundingClientRect().top ?? Infinity) - view.top - 124
    const by = force ? under : Math.min(under, start)
    if (by > 0) box.scrollBy({ top: by, behavior: placed.current ? 'smooth' : 'auto' })
  }, [])
  useEffect(() => {
    if (loadingHistory) return
    follow(!placed.current)
    placed.current = true
  }, [messages, status, ideas, loadingHistory, follow])

  // het invoerveld groeit mee, tot vijf regels
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`
  }, [input])

  const saveMessage = async (role: 'user' | 'titan', content: string) => {
    const { error } = await supabase.from('chat_messages').insert({ username: currentUser, role, content })
    if (error) console.error('Chatbericht opslaan mislukt:', error)
  }

  const clearHistory = async () => {
    const ok = await confirm({
      title: 'Alle berichten wissen?',
      message: 'De coach vergeet dan ook wat je hem verteld hebt. Je trainingen en notities blijven gewoon staan.',
      destructive: true,
      confirmLabel: 'Wis alles',
    })
    if (!ok) return
    abortRef.current?.abort()
    await supabase.from('chat_messages').delete().eq('username', currentUser)
    setMessages([{ role: 'titan', content: 'Alles gewist. Waar kan ik mee helpen?', at: 0 }])
    setFresh(true)
  }

  /** Vraagt een antwoord op `question`; `before` is het gesprek daarvoor. */
  const ask = async (question: string, before: ChatMessage[]) => {
    setLoading(true)
    setStatus('')
    const ctl = new AbortController()
    abortRef.current = ctl
    const at = Date.now()
    let text = '', debug: string | undefined, problem = '', again = true
    const show = () => setMessages(prev => {
      const last = prev[prev.length - 1]
      const msg: ChatMessage = { role: 'titan', content: text, at, debug }
      return last?.role === 'titan' && last.at === at ? [...prev.slice(0, -1), msg] : [...prev, msg]
    })
    try {
      const now = new Date()
      const response = await fetch('/api/chat', {
        method: 'POST',
        signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({
          v: 2, message: question, tier, today: todayLocal(),
          time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
          history: before.filter(m => !m.failed && m.at > at - TALK_MS).slice(-16).map(m => ({ role: m.role === 'user' ? 'user' : 'model', content: m.content })),
        }),
      })
      if (response.status === 429) again = false // daglimiet
      if (!response.ok || !response.body) problem = (await response.text().catch(() => '')) || 'Er ging iets mis bij je coach. Probeer het zo nog eens.'
      else for await (const e of readEvents(response.body)) {
        if (e.t === 'status') setStatus(e.v)
        else if (e.t === 'model') debug = `${e.tier === 'paid' ? 'Pro' : 'Gratis'} · ${e.model}${tier === 'paid' && e.tier === 'free' ? (e.skipped === 'credit' ? ' · Pro-tegoed is op' : ' · Pro lukte niet') : ''}`
        else if (e.t === 'text') { text += e.v; show() }
        else problem = e.v
      }
    } catch {
      if (!ctl.signal.aborted) problem = navigator.onLine ? 'De verbinding viel weg.' : 'Je hebt geen internet. Je coach antwoordt weer zodra je verbinding hebt.'
    }
    if (text.trim()) await saveMessage('titan', text)
    else if (!problem && !ctl.signal.aborted) problem = 'Er kwam geen antwoord. Probeer het nog eens.'
    if (problem) setMessages(prev => [...prev, { role: 'titan', content: problem, at: Date.now(), failed: again ? 'retry' : 'final' }])
    if (abortRef.current === ctl) abortRef.current = null
    setStatus('')
    setLoading(false)
  }

  const send = async (idea?: string) => {
    const question = (idea ?? input).trim()
    if (!question || loading) return
    if (!idea) setInput('')
    setFresh(false)
    const before = messages.filter(m => !m.failed)
    setMessages([...before, { role: 'user', content: question, at: Date.now() }])
    requestAnimationFrame(() => follow(true))
    setLoading(true)
    await saveMessage('user', question)
    await ask(question, before)
  }

  /** Laatste vraag nog eens, zonder hem dubbel te bewaren. */
  const retry = () => {
    const i = messages.findLastIndex(m => m.role === 'user')
    if (i < 0 || loading) return
    const keep = messages.filter(m => !m.failed)
    setMessages(keep)
    ask(messages[i].content, messages.slice(0, i).filter(m => !m.failed))
  }

  const waiting = loading && messages[messages.length - 1]?.role === 'user'
  const shell = typeof document !== 'undefined' ? document.querySelector('.titan') : null

  return (
    <div className="page" style={{ paddingBottom: 220, minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <ScreenTitle
        eyebrow="TITAN AI"
        title="Coach"
        right={messages.some(m => m.at > 0) && (
          <button onClick={clearHistory} className="btn btn-ghost btn-sm anim-up" aria-label="Alle berichten wissen">
            <Icon name="trash" size={14} /> Wis
          </button>
        )}
      />

      <div className="stack" style={{ ['--stack' as string]: '12px', flex: 1 }} aria-busy={loading}>
        {loadingHistory ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px 0' }}>
            <span className="eyebrow" style={{ color: 'var(--text-3)' }}>Chat laden…</span>
          </div>
        ) : messages.map((m, i) => {
          const mine = m.role === 'user'
          const { text, schemas, weeks } = mine ? { text: m.content, schemas: [], weeks: [] } : splitSchemas(m.content)
          // het blok met het schema is nog niet af: laten zien dat er iets komt
          const building = loading && !mine && (m.content.match(/```/g)?.length ?? 0) % 2 === 1
          const label = m.at > 1 ? dayLabel(m.at) : null
          const prev = messages[i - 1]
          return (
            <Fragment key={i}>
              {label && (!prev || prev.at <= 1 || dayLabel(prev.at) !== label) && <p className="chat-day">{label}</p>}
              <div className={`chat-row anim-up${mine ? ' mine' : ''}`}>
                {!mine && <span className="coach-avatar" aria-hidden="true"><TitanMark size={15} glow={false} /></span>}
                <div className={`chat-bubble${m.failed ? ' failed' : ''}${weeks.length || schemas.length ? ' wide' : ''}`}>
                  {mine ? text : <ChatText text={text} />}
                  {schemas.map((s, k) => <SchemaCard key={k} schema={s} currentUser={currentUser} />)}
                  {weeks.map((w, k) => <WeekCard key={k} days={w} currentUser={currentUser} />)}
                  {building && i === messages.length - 1 && <p className="chat-building"><span className="chat-dots" aria-hidden="true"><i /><i /><i /></span> Schema wordt gemaakt</p>}
                  {m.failed === 'retry' && i === messages.length - 1 && (
                    <button type="button" className="btn btn-soft btn-sm" onClick={retry} style={{ marginTop: 10 }}>
                      <Icon name="refresh" size={14} /> Opnieuw proberen
                    </button>
                  )}
                </div>
              </div>
              {!mine && m.debug && isOwner && <p className="chat-model">{m.debug}</p>}
            </Fragment>
          )
        })}

        {waiting && (
          <div className="chat-row" role="status">
            <span className="coach-avatar" aria-hidden="true"><TitanMark size={15} glow={false} /></span>
            <div className="chat-bubble chat-wait">
              <span className="chat-dots" aria-hidden="true"><i /><i /><i /></span>
              <span className={status ? 'sub' : 'sr-only'}>{status || 'Je coach denkt na'}</span>
            </div>
          </div>
        )}

        {!loadingHistory && fresh && !loading && (
          <div className="card list anim-up" style={{ marginTop: 'var(--s-4)' }}>
            <button className="list-row" onClick={() => setWeekForm(true)}>
              <span className="icon-badge sm accent"><Icon name="calendar" size={15} /></span>
              <span className="row-main" style={{ fontSize: 14.5, fontWeight: 600, lineHeight: 1.35 }}>
                Maak mijn week
                <small className="chat-idea-sub">Schema’s op maat, direct in je app</small>
              </span>
              <Icon name="arrowR" size={16} color="var(--text-3)" />
            </button>
            {ideas.map(s => (
              <button key={s.text} className="list-row" onClick={() => send(s.text)}>
                <span className="icon-badge sm accent"><Icon name={s.icon} size={15} /></span>
                <span className="row-main" style={{ fontSize: 14.5, fontWeight: 500, lineHeight: 1.35 }}>{s.text}</span>
                <Icon name="arrowR" size={16} color="var(--text-3)" />
              </button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Invoerbalk: via een portal in de app-shell, zodat hij echt onderaan
          vast staat (in het scrollgebied werkt position:fixed niet door de animatie). */}
      {shell && createPortal(
        <div className="chat-dock" role="region" aria-label="Bericht aan je coach">
          {isOwner && (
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
            <button type="button" className="chat-week" onClick={() => setWeekForm(true)} disabled={loading} aria-label="Weekschema maken"><Icon name="calendar" size={19} /></button>
            <textarea
              ref={boxRef}
              rows={1}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send() } }}
              placeholder="Vraag je coach…"
              enterKeyHint="send"
              maxLength={4000}
              aria-label="Bericht aan je coach"
            />
            {loading ? (
              <button className="chat-send" onClick={() => abortRef.current?.abort()} aria-label="Stoppen"><i className="chat-stop" /></button>
            ) : (
              <button className="chat-send" onClick={() => send()} disabled={!input.trim()} aria-label="Versturen"><Icon name="send" size={16} /></button>
            )}
          </div>
        </div>,
        shell,
      )}
      {weekForm && <WeekForm usual={usual} onClose={() => setWeekForm(false)} onAsk={q => { setWeekForm(false); send(q) }} />}
    </div>
  )
}
