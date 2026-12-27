/**
 * Praat met Gemini. Eén model is niet genoeg: de slimme modellen zijn op de
 * gratis sleutel soms overbelast of hangen gewoon. Daarom een rijtje, van slim
 * naar snel. Geeft een model een fout of blijft het te lang stil, dan neemt het
 * volgende het over, zolang er nog geen tekst naar de gebruiker is gegaan.
 */
import { GoogleGenAI, FunctionCallingConfigMode, ThinkingLevel, type Content, type FunctionDeclaration, type GenerateContentConfig, type Part } from '@google/genai'

export type Tier = 'free' | 'paid'
export interface Step { tier: Tier; key: string; model: string; thinking: ThinkingLevel }

const list = (v: string | undefined, fallback: string[]) => {
  const own = (v ?? '').split(',').map(s => s.trim()).filter(Boolean)
  return own.length ? own : fallback
}

// Gemeten in december 2026 op de gratis sleutel: 3.8 is het slimst maar vaak vol,
// 3-flash antwoordt vlot maar mag 20 keer per dag (alle gebruikers samen). De
// lichte modellen vangen de rest op.
const FREE = ['gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']
const PAID = ['gemini-helium', 'gemini-3.8-flash']

/** Welke modellen, in welke volgorde. Pro valt terug op gratis (bijvoorbeeld als het tegoed op is). */
/** `deep`: iets waar goed over nagedacht moet worden, zoals een week maken. */
export function modelChain(tier: Tier, deep = false, env: Record<string, string | undefined> = process.env): Step[] {
  const steps = (t: Tier, key: string | undefined, models: string[]): Step[] => key ? models.map(model => ({
    tier: t, key, model,
    // het lichte model denkt standaard nauwelijks na; dat merk je aan het antwoord
    thinking: model.includes('lite') ? ThinkingLevel.HIGH : t === 'free' && !deep ? ThinkingLevel.LOW : ThinkingLevel.MEDIUM,
  })) : []
  const free = steps('free', env.GEMINI_API_KEY, list(env.COACH_MODELS, FREE))
  return tier === 'paid' ? [...steps('paid', env.GEMINI_API_KEY_PAID, list(env.COACH_MODELS_PAID, PAID)), ...free] : free
}

export type Failure = 'busy' | 'quota' | 'credit' | 'setup'
export class CoachError extends Error {
  constructor(public reason: Failure) { super(reason) }
}

function reasonOf(err: unknown): Failure {
  const status = (err as { status?: number } | null)?.status
  if (status === 402) return 'credit'
  if (status === 429) return 'quota'
  if (status === 400 || status === 401 || status === 403 || status === 404) return 'setup'
  return 'busy'
}

export type CoachEvent =
  | { t: 'model'; tier: Tier; model: string; skipped?: Failure }
  | { t: 'status'; v: string }
  | { t: 'text'; v: string }

export interface Tool {
  declaration: FunctionDeclaration
  /** wat de gebruiker ziet terwijl de coach zoekt */
  status: (args: Record<string, unknown>) => string
  run: (args: Record<string, unknown>) => string
}

export interface Ask {
  chain: Step[]
  system: string
  contents: Content[]
  tools?: Tool[]
  json?: boolean
  signal?: AbortSignal
  /** ms zonder teken van leven voordat het volgende model het probeert (standaard: kort voor het eerste gratis model, daarna ruimer) */
  firstByte?: number
  /** ms wachten voor de tweede kans als alles te druk is */
  pause?: number
  /** voor tests */
  client?: (key: string) => Pick<GoogleGenAI, 'models'>
}

const MAX_LOOKUPS = 3
const IDLE = 25_000

/** Modellen die net vastliepen slaan we even over (per server-instantie). */
const resting = new Map<string, { until: number; why: Failure }>()
const REST_MS: Record<Failure, number> = { busy: 3 * 60_000, quota: 60_000, credit: 10 * 60_000, setup: 10 * 60_000 }
const idOf = (s: Step) => `${s.tier}:${s.model}`
export const clearResting = () => resting.clear()

/** Leest een stream, en breekt af als er te lang niets komt. */
async function* withTimeout<T>(open: () => Promise<AsyncIterable<T>>, first: number, idle: number, stop: () => void): AsyncGenerator<T> {
  const wait = <R>(p: Promise<R>, ms: number): Promise<R> => {
    let timer: ReturnType<typeof setTimeout>
    const late = new Promise<never>((_, no) => { timer = setTimeout(() => { stop(); no(new CoachError('busy')) }, ms) })
    return Promise.race([p, late]).finally(() => clearTimeout(timer))
  }
  const deadline = Date.now() + first
  const it = (await wait(open(), first))[Symbol.asyncIterator]()
  for (let ms = Math.max(1, deadline - Date.now()); ; ms = idle) {
    const r = await wait(it.next(), ms)
    if (r.done) return
    yield r.value
  }
}

async function* attempt(step: Step, ask: Ask): AsyncGenerator<CoachEvent> {
  // v1beta: preview-modellen bestaan niet in v1
  const ai = (ask.client ?? (key => new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: 'v1beta' } })))(step.key)
  const contents = [...ask.contents]
  const tools = ask.tools ?? []
  for (let round = 0; ; round++) {
    const ctl = new AbortController()
    const config: GenerateContentConfig = {
      systemInstruction: ask.system,
      // gedachten tonen we niet, maar ze zijn het eerste teken van leven
      thinkingConfig: { thinkingLevel: step.thinking, includeThoughts: true },
      abortSignal: ask.signal ? AbortSignal.any([ask.signal, ctl.signal]) : ctl.signal,
      ...(ask.json ? { responseMimeType: 'application/json' } : {}),
      ...(tools.length ? {
        tools: [{ functionDeclarations: tools.map(t => t.declaration) }],
        toolConfig: { functionCallingConfig: { mode: round < MAX_LOOKUPS ? FunctionCallingConfigMode.AUTO : FunctionCallingConfigMode.NONE } },
      } : {}),
    }
    const parts: Part[] = []
    for await (const chunk of withTimeout(() => ai.models.generateContentStream({ model: step.model, contents, config }), ask.firstByte ?? (step === ask.chain.find(s => s.tier === 'free') ? 6_000 : 15_000), IDLE, () => ctl.abort())) {
      for (const p of chunk.candidates?.[0]?.content?.parts ?? []) {
        parts.push(p)
        if (p.text && !p.thought) yield { t: 'text', v: p.text }
      }
    }
    const calls = parts.flatMap(p => p.functionCall ?? [])
    if (!calls.length || round >= MAX_LOOKUPS) return
    // de beurt van het model ongewijzigd terugsturen: daar zit zijn denkwerk in
    contents.push({ role: 'model', parts })
    const answers: Part[] = []
    for (const c of calls) {
      const tool = tools.find(t => t.declaration.name === c.name)
      const args = c.args ?? {}
      if (tool) yield { t: 'status', v: tool.status(args) }
      answers.push({ functionResponse: { id: c.id, name: c.name, response: { result: tool ? tool.run(args) : 'Deze functie bestaat niet.' } } })
    }
    contents.push({ role: 'user', parts: answers })
  }
}

export async function* askCoach(ask: Ask): AsyncGenerator<CoachEvent> {
  if (!ask.chain.length) throw new CoachError('setup')
  const rests = (s: Step) => { const r = resting.get(idOf(s)); return r && r.until > Date.now() ? r.why : undefined }
  const fresh = ask.chain.filter(s => !rests(s))
  let why: Failure | undefined
  let skipped = rests(ask.chain[0])
  const order = fresh.length ? fresh : ask.chain
  // "te druk" duurt vaak maar een tel: de laatste twee krijgen een tweede kans
  for (const [i, step] of [...order, ...order.slice(-2)].entries()) {
    if (i >= order.length && why !== 'busy') break
    if (i === order.length) await new Promise(r => setTimeout(r, ask.pause ?? 1_200))
    let said = false
    try {
      for await (const e of attempt(step, ask)) {
        if (e.t === 'text' && !said) { said = true; yield { t: 'model', tier: step.tier, model: step.model, ...(skipped ? { skipped } : {}) } }
        yield e
      }
      if (said) { resting.delete(idOf(step)); return }
      why = 'busy' // leeg antwoord
    } catch (err) {
      if (ask.signal?.aborted) return
      why = err instanceof CoachError ? err.reason : reasonOf(err)
      console.error('COACH MODEL', step.tier, step.model, why, (err as Error)?.message?.slice(0, 300))
      if (said) throw new CoachError(why)
    }
    skipped ??= why
    resting.set(idOf(step), { until: Date.now() + REST_MS[why], why })
  }
  throw new CoachError(why ?? 'busy')
}
