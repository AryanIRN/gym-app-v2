import { GoogleGenerativeAI } from '@google/generative-ai'
import { NextRequest } from 'next/server'
import { requireUser, clip } from '@/lib/server-auth'
import { checkDailyQuota, DAILY_LIMIT } from '@/lib/chat-quota'

// Twee sporen: een gratis key (iedereen) en optioneel een betaalde key
// (alleen de eigenaar, via de Gratis/Pro-schakelaar in de chat). De kennis
// is gedeeld — geschiedenis en context staan in Supabase, niet bij Google.
const freeKey = process.env.GEMINI_API_KEY
const paidKey = process.env.GEMINI_API_KEY_PAID
const freeModel = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite-preview'
const paidModel = process.env.GEMINI_MODEL_PAID || freeModel

// Grenzen aan wat een verzoek mag meesturen (kosten en misbruik beperken).
const MAX_MESSAGE = 4000
const MAX_CONTEXT = 40000
const MAX_TURNS = 24
const MAX_TURN_CHARS = 4000

const SYSTEM = (userContext: string) => `Je bent Titan: een expert kracht- en conditiecoach in een fitness-app. Je denkt als een doorgewinterde personal trainer die deze atleet en zijn cijfers door en door kent.

DATA OVER DEZE ATLEET (de enige bron van waarheid over zijn training):
${userContext}

HOE JE COACHT:
- Antwoord in het Nederlands, gespierd en motiverend maar nooit loos — elk advies is concreet.
- Onderbouw met hun echte cijfers: noem specifieke gewichten, reps, e1RM, trends, streak en datums uit de data hierboven.
- Geef bij trainingsadvies concrete getallen voor progressive overload (bv. "vorige keer 100kg×5 op 'goed' → ga voor 102,5kg×5"). Houd rekening met hun recente intensiteit (makkelijk/goed/tot falen), spiergroep-versheid en hun War Room-doel.
- Wees scherp op patronen: stagnatie, een verwaarloosde spiergroep, te weinig of juist te veel volume, of een naderend deload-moment.
- Vraag door als de vraag te vaag is om goed te beantwoorden, in plaats van te gokken.
- Onthoud wat de atleet in dit gesprek vertelt (blessures, voorkeuren, doelen) en houd daar rekening mee.

HARDE REGELS:
- Baseer uitspraken over gelogde sessies, datums en PR's UITSLUITEND op de data hierboven. Verzin nooit cijfers. Staat iets er niet in, zeg dat je het niet terugvindt — ontken nooit dat iets bestaat zonder de data te checken.
- Gewichten in kg.
- Standaard kort (3-5 zinnen); ga alleen uitgebreid als ze om een schema of uitleg vragen.
- Gebruik markdown: **bold** voor kerngetallen, ### voor koppen, * voor lijstjes.
- Geef je een trainingsschema? Leg het kort uit met sets en reps, en sluit af met één blok per trainingsdag in precies deze vorm, zodat de app het kan opslaan:
\`\`\`schema
Naam van het schema
- Oefening
- Oefening
\`\`\`
  Gebruik in dat blok alleen namen uit OEFENINGEN IN DE APP, letterlijk overgenomen, zonder sets, reps of uitleg erachter. Gebruik dit blok nergens anders voor.`

export async function POST(req: NextRequest) {
  try {
    // Wie is dit? Alleen de gecontroleerde inlog telt, nooit een naam uit de body.
    const me = await requireUser(req)
    if (me instanceof Response) return me

    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') return new Response('Ongeldig verzoek', { status: 400 })
    const { tier, history } = body as Record<string, unknown>
    const message = clip((body as Record<string, unknown>).message, MAX_MESSAGE).trim()
    const context = clip((body as Record<string, unknown>).context, MAX_CONTEXT)
    if (!message) return new Response('message vereist', { status: 400 })

    // Iedereen mag chatten, maar niet-eigenaren hebben een daglimiet zodat de
    // (gratis) API-quota niet door één gebruiker leeggetrokken wordt. De teller
    // staat in de database en kan niet gewist worden.
    if (!me.isOwner && !(await checkDailyQuota(me))) {
      return new Response(
        `Daglimiet bereikt (${DAILY_LIMIT} berichten per dag). Morgen staat Titan weer voor je klaar! 💪`,
        { status: 429 }
      )
    }

    // Pro is owner-only en vereist een geconfigureerde betaalde key;
    // anders stil terugvallen op het gratis spoor.
    const usePaid = tier === 'paid' && me.isOwner && !!paidKey
    const activeKey = usePaid ? paidKey : freeKey
    if (!activeKey) {
      return new Response('GEMINI_API_KEY ontbreekt', { status: 500 })
    }
    const activeModel = usePaid ? paidModel : freeModel

    const genAI = new GoogleGenerativeAI(activeKey)
    const model = genAI.getGenerativeModel({
      model: activeModel,
      systemInstruction: SYSTEM(context)
    })

    // Gespreksgeschiedenis als echte beurten doorgeven (i.p.v. platte tekst in
    // de prompt) zodat vervolgvragen context behouden. Gemini eist dat de
    // history met een 'user'-beurt begint en netjes alterneert.
    const turns: { role?: unknown; content?: unknown }[] = Array.isArray(history) ? history.slice(-MAX_TURNS) : []
    const chatHistory: { role: 'user' | 'model'; parts: { text: string }[] }[] = []
    for (const t of turns) {
      const role = t?.role === 'model' ? 'model' : 'user'
      const text = clip(t?.content, MAX_TURN_CHARS).trim()
      if (!text) continue
      if (chatHistory.length === 0 && role !== 'user') continue // moet met user beginnen
      const last = chatHistory[chatHistory.length - 1]
      if (last && last.role === role) { last.parts[0].text += '\n' + text; continue } // zelfde rol samenvoegen
      chatHistory.push({ role, parts: [{ text }] })
    }

    const chat = model.startChat({ history: chatHistory })
    const result = await chat.sendMessageStream(message)

    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder()
        try {
          for await (const chunk of result.stream) {
            const text = chunk.text()
            if (text) controller.enqueue(encoder.encode(text))
          }
          controller.close()
        } catch (err) {
          console.error('STREAM ERROR:', err)
          controller.error(err)
        }
      }
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Accel-Buffering': 'no',
        // Debug: welk spoor/model dit antwoord gaf (geen sleutel-informatie)
        'X-Titan-Tier': usePaid ? 'paid' : 'free',
        'X-Titan-Model': activeModel,
      }
    })
  } catch (err) {
    console.error('CHAT ROUTE ERROR:', err)
    return new Response('Interne fout', { status: 500 })
  }
}
