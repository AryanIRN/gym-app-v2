import { Type, type Content } from '@google/genai'
import { NextRequest } from 'next/server'
import { requireUser, clip, type AuthedUser } from '@/lib/server-auth'
import { checkDailyQuota, DAILY_LIMIT } from '@/lib/chat-quota'
import { loadCoachData } from '@/lib/coach/data'
import { buildContext, lookup, type CoachLog, type Lookup } from '@/lib/coach/context'
import { askCoach, CoachError, modelChain, type CoachEvent, type Failure, type Tool } from '@/lib/coach/engine'
import { coachPrompt } from '@/lib/coach/prompt'

export const maxDuration = 60

// Grenzen aan wat een verzoek mag meesturen (kosten en misbruik beperken).
const MAX_MESSAGE = 4000
const MAX_TURNS = 24
const MAX_TURN_CHARS = 4000
/** Zo oud mag een beurt zijn om nog bij dít gesprek te horen (zelfde grens als in de chat). */
const TALK_MS = 48 * 3600_000

const SORRY: Record<Failure, string> = {
  busy: 'De coach is nu te druk om te antwoorden. Probeer het over een minuut nog eens.',
  quota: 'De coach heeft zijn limiet voor nu bereikt. Probeer het over een minuut nog eens. Blijft dit zo, dan is het morgen weer op te lossen.',
  credit: 'De coach is nu niet bereikbaar: het tegoed is op.',
  setup: 'De coach is nu niet goed ingesteld.',
}

const searchTool = (logs: CoachLog[], today: string): Tool => ({
  declaration: {
    name: 'zoek_trainingen',
    description: 'Zoekt in alle gelogde trainingen van de atleet, vanaf de allereerste. Geeft per dag de oefeningen met sets, gevoel en notities. Gebruik dit voor alles wat ouder is dan vier weken, of voor de volledige geschiedenis van een oefening. Geef minstens een oefening of een periode.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        oefening: { type: Type.STRING, description: '(Deel van) de naam zoals in de logs, bijvoorbeeld "bench press". Leeg = alle oefeningen.' },
        van: { type: Type.STRING, description: 'Eerste dag, JJJJ-MM-DD' },
        tot: { type: Type.STRING, description: 'Laatste dag, JJJJ-MM-DD' },
      },
    },
  },
  status: a => (a.oefening ? `Zoekt ${clip(a.oefening, 40)} op in je logs` : 'Zoekt in je logs'),
  run: a => lookup(logs, a as Lookup, today),
})

/** Wat iemand in oudere gesprekken vertelde: blessures, voorkeuren, plannen. */
async function toldEarlier(me: AuthedUser): Promise<string[]> {
  const now = Date.now()
  const { data } = await me.db.from('chat_messages').select('content')
    .eq('username', me.username).eq('role', 'user')
    .lt('created_at', new Date(now - TALK_MS).toISOString())
    .gte('created_at', new Date(now - 60 * 86_400_000).toISOString())
    .order('created_at', { ascending: false }).limit(15)
  return ((data ?? []) as { content: string }[]).map(m => clip(m.content, 240).replace(/\s+/g, ' ').trim()).filter(m => m.length > 12)
}

export async function POST(req: NextRequest) {
  try {
    // Wie is dit? Alleen de gecontroleerde inlog telt, nooit een naam uit de body.
    const me = await requireUser(req)
    if (me instanceof Response) return me

    const body = await req.json().catch(() => null) as Record<string, unknown> | null
    if (!body || typeof body !== 'object') return new Response('Ongeldig verzoek', { status: 400 })
    const message = clip(body.message, MAX_MESSAGE).trim()
    if (!message) return new Response('message vereist', { status: 400 })
    // "vandaag" komt van de telefoon: de server staat in een andere tijdzone
    const today = /^\d{4}-\d{2}-\d{2}$/.test(String(body.today)) ? String(body.today) : new Date().toISOString().slice(0, 10)
    const time = /^\d{2}:\d{2}$/.test(String(body.time)) ? String(body.time) : undefined

    // Iedereen mag chatten, maar niet-eigenaren hebben een daglimiet zodat de
    // (gratis) API-quota niet door één gebruiker leeggetrokken wordt. De teller
    // staat in de database en kan niet gewist worden.
    if (!me.isOwner && !(await checkDailyQuota(me))) {
      return new Response(`Je hebt je ${DAILY_LIMIT} berichten van vandaag gebruikt. Morgen kun je weer verder.`, { status: 429 })
    }

    // Pro is alleen voor de eigenaar; anders het gratis spoor.
    const chain = modelChain(body.tier === 'paid' && me.isOwner ? 'paid' : 'free', /schema|\bsplit\b|\bmaak\b.*\bweek/i.test(message))
    if (!chain.length) return new Response(SORRY.setup, { status: 500 })

    const [data, earlier] = await Promise.all([loadCoachData(me.db, me.username, today), toldEarlier(me)])

    // Gemini wil dat het gesprek met de gebruiker begint en netjes om en om gaat.
    const contents: Content[] = []
    const turns: { role?: unknown; content?: unknown }[] = Array.isArray(body.history) ? body.history.slice(-MAX_TURNS) : []
    for (const t of [...turns, { role: 'user', content: message }]) {
      const role = t?.role === 'model' ? 'model' : 'user'
      const text = clip(t?.content, MAX_TURN_CHARS).trim()
      if (!text || (!contents.length && role !== 'user')) continue
      const last = contents[contents.length - 1]
      if (last?.role === role) last.parts!.push({ text })
      else contents.push({ role, parts: [{ text }] })
    }

    const events = askCoach({
      chain, contents, signal: req.signal,
      system: coachPrompt(buildContext(data, me.username, { date: today, time }), earlier),
      tools: [searchTool(data.logs, today)],
    })

    // Een app die nog openstond van vóór deze versie verwacht kale tekst.
    const plain = body.v !== 2
    const encoder = new TextEncoder()
    const line = (e: CoachEvent | { t: 'error'; v: string }) =>
      encoder.encode(plain ? (e.t === 'text' || e.t === 'error' ? e.v : '') : JSON.stringify(e) + '\n')
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const e of events) controller.enqueue(line(e))
        } catch (err) {
          if (!(err instanceof CoachError)) console.error('CHAT STREAM ERROR:', err)
          if (!req.signal.aborted) controller.enqueue(line({ t: 'error', v: SORRY[err instanceof CoachError ? err.reason : 'busy'] }))
        }
        try { controller.close() } catch { /* de gebruiker was al weg */ }
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': plain ? 'text/plain; charset=utf-8' : 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    })
  } catch (err) {
    console.error('CHAT ROUTE ERROR:', err)
    return new Response('Er ging iets mis bij je coach. Probeer het zo nog eens.', { status: 500 })
  }
}
