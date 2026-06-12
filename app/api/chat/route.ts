import { GoogleGenerativeAI } from '@google/generative-ai'
import { NextRequest } from 'next/server'

const apiKey = process.env.GEMINI_API_KEY
const genAI = new GoogleGenerativeAI(apiKey || '')

const SYSTEM = (userContext: string) => `Je bent Titan, een ervaren personal trainer AI in een fitness-app. Je praat in het Nederlands, kort en krachtig. Je kent de gebruiker goed.

Hier is alles wat je weet over deze atleet:
${userContext}

Regels:
- Antwoord altijd in het Nederlands.
- Wees kort, motiverend en to-the-point (max 3-4 zinnen tenzij ze om detail vragen).
- Verwijs naar hun echte data: gewicht, PR's, schema, recente workouts.
- Baseer uitspraken over gelogde sessies, datums en PR's UITSLUITEND op de meegegeven trainingsgeschiedenis hierboven. Verzin nooit data en ontken nooit dat iets gelogd is zonder de geschiedenis te checken; staat iets er echt niet in, zeg dan dat je het niet in de data terugvindt.
- Als ze vragen over voeding, training of herstel stellen, geef praktisch advies.
- Gebruik hun naam als je ze aanspreekt.
- Gebruik markdown formatting: **bold** voor belangrijke dingen, ### voor koppen, * voor lijstjes.`

export async function POST(req: NextRequest) {
  try {
    if (!apiKey) {
      return new Response('GEMINI_API_KEY ontbreekt', { status: 500 })
    }
    const { message, context, username } = await req.json()
    if (!message) return new Response('message vereist', { status: 400 })

    // Server-side gate: AI is owner-only (cost control). Frontend hides the
    // chat already, this is the airtight check so a non-Aryan client can't
    // hit the endpoint directly.
    if (username !== 'Aryan') {
      return new Response('AI is alleen beschikbaar voor de eigenaar.', { status: 403 })
    }

    const model = genAI.getGenerativeModel({
      model: 'gemini-3.1-flash-lite-preview',
      systemInstruction: SYSTEM(context || '')
    })

    const result = await model.generateContentStream(message)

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
        'X-Accel-Buffering': 'no'
      }
    })
  } catch (err) {
    console.error('CHAT ROUTE ERROR:', err)
    return new Response('Interne fout', { status: 500 })
  }
}
