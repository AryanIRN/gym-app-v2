import { GoogleGenerativeAI } from '@google/generative-ai'
import { NextRequest } from 'next/server'
import { requireUser, clip } from '@/lib/server-auth'
import { checkDailyQuota } from '@/lib/chat-quota'

// Iedereen genereert op de gratis key; alleen de eigenaar kan expliciet het
// betaalde spoor kiezen (tier: 'paid') als GEMINI_API_KEY_PAID bestaat.
const freeKey = process.env.GEMINI_API_KEY
const paidKey = process.env.GEMINI_API_KEY_PAID
const freeModel = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite-preview'
const paidModel = process.env.GEMINI_MODEL_PAID || freeModel

const PROMPT = (
  exercise: string,
  goal: number,
  targetDate: string,
  currentPR: number,
  today: string,
  history: string[],
) => `Je bent Titan, een ervaren krachtcoach. Bouw een realistisch peaking-programma voor één hoofdlift.

GEGEVENS
- Oefening: ${exercise}
- Huidige PR (zwaarste geslaagde set): ${currentPR > 0 ? `${currentPR}kg` : 'onbekend'}
- Doel: ${goal}kg x 1 op ${targetDate} (D-day)
- Vandaag: ${today}
- Progressie-historie (datum: zwaarste geslaagde set van die dag, chronologisch):
${history.length > 0 ? history.join('\n') : 'Geen eerdere sessies gelogd voor deze oefening.'}

OPDRACHT
Analyseer eerst hoe snel deze atleet daadwerkelijk groeit in kg (kijk naar de historie: hoeveel kg per week/maand kwam er echt bij, en waar stokte het). Bouw daarop een realistisch programma van vandaag tot en met de doeldatum:
- 3 tot 6 fases die de periode aaneengesloten opvullen (de startdatum van een fase = de dag na de einddatum van de vorige).
- De eerste fase start op ${today}.
- De laatste fase is ALTIJD kind "boss" met startDate en endDate exact ${targetDate}, topSingle ${goal}.
- Plan een "deload"-fase van ±1 week direct vóór de boss-fase als de tijdlijn dat toelaat (minimaal 6 weken totaal).
- topSingle per fase moet logisch opbouwen van net boven de huidige PR naar het doel, in stappen die passen bij de gemeten groeisnelheid. Wees eerlijk: als het doel onrealistisch snel is, maak de opbouw zo agressief als verantwoord kan, maar zeg dat in de focus-tekst van fase 1.
- Alle gewichten deelbaar door 2.5.
- workReps is een tekst zoals "5-8", "3-5" of "2".
- focus: max 2 korte zinnen Nederlands, tactisch/motiverend.
- accessory: één passende assistentie-oefening per fase, met accSets (bv. "3 sets x 8 reps") en accDesc (1 korte zin).

ANTWOORD
Geef UITSLUITEND geldige JSON, exact dit formaat:
{
  "baseWeight": <getal: startpunt van de progressiebalk, iets onder de huidige PR, deelbaar door 5>,
  "phases": [
    {
      "name": "Fase 1: <korte naam>",
      "kind": "normal" | "deload" | "boss",
      "startDate": "YYYY-MM-DD",
      "endDate": "YYYY-MM-DD",
      "topSingle": <getal>,
      "workWeight": <getal>,
      "workSets": <getal>,
      "workReps": "<tekst>",
      "focus": "<tekst>",
      "accessory": "<oefening>",
      "accSets": "<tekst>",
      "accDesc": "<tekst>"
    }
  ]
}`

export async function POST(req: NextRequest) {
  try {
    const me = await requireUser(req)
    if (me instanceof Response) return me

    const body = await req.json().catch(() => null)
    if (!body || typeof body !== 'object') return new Response('Ongeldig verzoek', { status: 400 })
    const { exercise, goal, targetDate, currentPR, today, history, tier } = body as Record<string, unknown>

    const goalNum = Number(goal)
    const prNum = Number(currentPR) || 0
    const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
    if (!exercise || !isDate(targetDate) || !(goalNum > 0 && goalNum <= 1000) || prNum < 0 || prNum > 1000) {
      return new Response('exercise, goal en targetDate vereist', { status: 400 })
    }

    // telt mee in de daglimiet (anders kan iemand de gratis AI-quota leegtrekken)
    if (!me.isOwner && !(await checkDailyQuota(me))) {
      return new Response('Daglimiet bereikt. Morgen kun je weer een plan laten maken.', { status: 429 })
    }

    // Het betaalde spoor is alleen voor de eigenaar; iedereen anders (of zonder
    // betaalde key) draait op de gratis key.
    const usePaid = tier === 'paid' && me.isOwner && !!paidKey
    const activeKey = usePaid ? paidKey : freeKey
    if (!activeKey) {
      return new Response('GEMINI_API_KEY ontbreekt', { status: 500 })
    }

    const genAI = new GoogleGenerativeAI(activeKey)
    const model = genAI.getGenerativeModel({
      model: usePaid ? paidModel : freeModel,
      generationConfig: { responseMimeType: 'application/json' },
    })

    const result = await model.generateContent(PROMPT(
      clip(exercise, 80),
      goalNum,
      String(targetDate),
      prNum,
      isDate(today) ? String(today) : new Date().toISOString().slice(0, 10),
      Array.isArray(history) ? history.slice(-120).map(h => clip(h, 80)) : [],
    ))

    let plan: unknown
    try {
      plan = JSON.parse(result.response.text())
    } catch {
      return new Response('AI gaf geen geldige JSON terug', { status: 502 })
    }
    const phases = (plan as { phases?: unknown })?.phases
    if (!Array.isArray(phases) || phases.length === 0) {
      return new Response('AI-plan bevat geen fases', { status: 502 })
    }
    return Response.json({
      ...(plan as Record<string, unknown>),
      // Debug: welk spoor/model dit plan maakte (geen sleutel-informatie meer)
      meta: {
        tier: usePaid ? 'paid' : 'free',
        model: usePaid ? paidModel : freeModel,
      },
    })
  } catch (err) {
    console.error('WAR ROOM PLAN ERROR:', err)
    return new Response('Interne fout', { status: 500 })
  }
}
