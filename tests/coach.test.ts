import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ThinkingLevel } from '@google/genai'
import { buildContext, hurts, logLine, lookup, planFor, type CoachData, type CoachLog } from '@/lib/coach/context'
import { askCoach, clearResting, CoachError, modelChain, type Ask, type CoachEvent, type Step } from '@/lib/coach/engine'
import { parseBlocks, parseInline } from '@/lib/coach/markdown'
import { suggestionsFor } from '@/lib/coach/suggestions'

const log = (datum: string, oefening_naam: string, sets: [number, number, string?, string?][], notitie = '', categorie = 'Chest'): CoachLog =>
  ({ datum, oefening_naam, categorie, notitie, sets_data: sets.map(([gewicht, reps, type, status]) => ({ gewicht, reps, ...(type ? { type } : {}), ...(status ? { status } : {}) })) as CoachLog['sets_data'] })
const base: CoachData = {
  logs: [], bodyweight: 80, weeklyGoal: 4, week: [{ day: 1, templateId: 1 }, { day: 3, templateId: 2 }], planned: [], warRoom: null, cardio: [], weights: [],
  templates: [{ id: 1, naam: 'Borst', oefeningen: ['Bench Press', 'Cable Fly'] }, { id: 2, naam: 'Benen', oefeningen: ['Squat'] }], exercises: [{ naam: 'Bench Press', categorie: 'Chest' }, { naam: 'Squat', categorie: 'Legs' }],
}
const MA = '2026-12-28' // maandag
const ctx = (d: Partial<CoachData>, date = MA) => buildContext({ ...base, ...d }, 'Sam', { date, time: '17:40' })

describe('wat de coach weet', () => {
  it('notities, gevoel, mislukte sets en opwarmen staan in elke regel', () => {
    expect(logLine(log(MA, 'Bench Press', [[60, 5, 'warmup'], [100, 5], [102.5, 1, 'pr', 'failed']], '[FAIL] pols risky')))
      .toBe('Bench Press: 100×5, 102,5×1 (mislukt) [tot falen], opgewarmd tot 60×5, notitie: "pols risky"')
    expect(logLine(log(MA, 'Pull Up', [[0, 10]]))).toBe('Pull Up: 10 reps')
  })
  it('kent het schema van vandaag met de vorige keer erbij', () => {
    const t = ctx({ logs: [log('2026-12-21', 'Bench Press', [[100, 5]], '[SOLID]')] })
    expect(t).toContain('maandag 28 dec 2026, 17:40 uur')
    expect(t).toContain('Gepland vandaag: Borst')
    expect(t).toContain('Bench Press: 100×5 [goed] (7 dagen geleden). Rekenvoorstel van de app: 102,5 kg × 5')
    expect(t).toContain('- Cable Fly: nog nooit gelogd')
  })
  it('na een klacht geen rekenvoorstel maar een waarschuwing', () => {
    const t = ctx({ logs: [log('2026-12-21', 'Bench Press', [[100, 5]], '[SOLID] pols deed pijn')] })
    expect(t).toContain('LET OP: vorige keer een klacht')
    expect(t).not.toContain('Rekenvoorstel')
    expect(t).toContain('21 dec (7 dagen geleden), bij Bench Press: "pols deed pijn"')
  })
  it('goed nieuws over een blessure is geen klacht', () => {
    expect(hurts({ notitie: 'pols niet zeer meer' })).toBe(false)
    expect(hurts({ notitie: 'geen last van mijn knie' })).toBe(false)
    expect(hurts({ notitie: 'Skip pols is dood' })).toBe(true)
    expect(hurts({ notitie: 'ging lekker' })).toBe(false)
  })
  it('volgt dezelfde regels als de kaart op home', () => {
    expect(planFor(base, MA)?.naam).toBe('Borst')
    expect(planFor(base, '2026-12-29')).toBeNull()
    expect(planFor({ ...base, planned: [{ date: MA, templateId: 2, done: false }] }, MA)?.naam).toBe('Benen')
    expect(planFor({ ...base, planned: [{ date: MA, templateId: 1, done: true }] }, MA)).toBeNull()
    expect(ctx({}, '2026-12-29')).toContain('Volgende training: Benen op woensdag.')
  })
  it('werkt ook zonder enige training', () => {
    expect(ctx({ templates: [], week: [] })).toContain('Nog niets gelogd vandaag.')
  })
})

describe('opzoeken', () => {
  const logs = [log('2026-08-10', 'Romanian Deadlift', [[80, 8]]), log('2026-11-02', 'Bench Press (Barbell)', [[90, 5]]), log('2026-12-21', 'Bench Press (Barbell)', [[100, 5]])]
  it('op losse woorden en periode', () => {
    expect(lookup(logs, { oefening: 'barbell bench' }, MA)).toMatch(/^2 gevonden:/)
    expect(lookup(logs, { oefening: 'bench', van: '2026-12-01' }, MA)).toMatch(/^1 gevonden:/)
    expect(lookup(logs, { van: '2026-08-01', tot: '2026-08-31' }, MA)).toContain('Romanian Deadlift: 80×8')
  })
  it('geeft bij de eerste en laatste keer de hele training mee', () => {
    const many = Array.from({ length: 9 }, (_, i) => `2026-11-0${i + 1}`).flatMap(d => [log(d, 'Squat', [[100, 5]]), log(d, 'Leg Curl', [[40, 10]])])
    const out = lookup(many, { oefening: 'squat' }, MA)
    expect(out.match(/Leg Curl/g)).toHaveLength(6)
    expect(out).toContain('Zoek op de datum')
  })
  it('noemt wat erop lijkt als de naam niet klopt', () => {
    expect(lookup(logs, { oefening: 'Deadlift (Barbell)' }, MA)).toContain('Wel in de logs: Romanian Deadlift.')
    expect(lookup(logs, { oefening: 'zwemmen' }, MA)).toContain('De logs lopen van 2026-08-10 tot 2026-12-21')
    expect(lookup([], {}, MA)).toContain('Niets gevonden')
  })
})

/* ── modellen ─────────────────────────────────────────────────────────── */
type Chunk = { candidates: { content: { parts: object[] } }[] }
const say = (...parts: object[]): Chunk => ({ candidates: [{ content: { parts } }] })
type Reply = Chunk[] | Error | 'hang'
const step = (model: string, tier: 'free' | 'paid' = 'free'): Step => ({ tier, key: 'k', model, thinking: ThinkingLevel.LOW })

function fake(replies: Record<string, Reply[]>) {
  const calls: { model: string; contents: unknown[]; mode?: string }[] = []
  const client = () => ({ models: { generateContentStream: async (req: { model: string; contents: unknown[]; config: { toolConfig?: { functionCallingConfig: { mode: string } } } }) => {
    calls.push({ model: req.model, contents: req.contents, mode: req.config.toolConfig?.functionCallingConfig.mode })
    const r = replies[req.model].shift()
    if (r === 'hang') return new Promise(() => {})
    if (r instanceof Error || !r) throw r ?? new Error('op')
    return (async function* () { yield* r })()
  } } }) as unknown as ReturnType<NonNullable<Ask['client']>>
  return { calls, client }
}
const run = async (ask: Omit<Ask, 'system' | 'contents'>) => {
  const out: CoachEvent[] = []
  for await (const e of askCoach({ system: '', contents: [{ role: 'user', parts: [{ text: 'hoi' }] }], ...ask })) out.push(e)
  return out
}
const http = (status: number) => Object.assign(new Error(`http ${status}`), { status })

describe('modellen', () => {
  beforeEach(() => { clearResting(); vi.spyOn(console, 'error').mockImplementation(() => {}) })

  it('Pro valt terug op gratis, gratis gebruikt nooit de betaalde sleutel', () => {
    const env = { GEMINI_API_KEY: 'g', GEMINI_API_KEY_PAID: 'p', COACH_MODELS: 'a, b', COACH_MODELS_PAID: 'c' }
    expect(modelChain('paid', false, env).map(s => [s.key, s.model])).toEqual([['p', 'c'], ['g', 'a'], ['g', 'b']])
    expect(modelChain('free', false, env).every(s => s.key === 'g')).toBe(true)
    expect(modelChain('paid', false, { GEMINI_API_KEY: 'g' }).every(s => s.tier === 'free')).toBe(true)
    expect(modelChain('free', false, {})).toEqual([])
  })
  it('gedachten gaan niet naar de gebruiker', async () => {
    const { client } = fake({ a: [[say({ text: 'hmm', thought: true }), say({ text: 'Hoi' }), say({ text: ' Sam' })]] })
    expect(await run({ chain: [step('a')], client })).toEqual([{ t: 'model', tier: 'free', model: 'a' }, { t: 'text', v: 'Hoi' }, { t: 'text', v: ' Sam' }])
  })
  it('vol, stil of leeg: het volgende model neemt het over', async () => {
    const { client, calls } = fake({ a: [http(503)], b: ['hang'], c: [[say()]], d: [[say({ text: 'Ja' })]] })
    const out = await run({ chain: ['a', 'b', 'c', 'd'].map(m => step(m)), client, firstByte: 20 })
    expect(out).toEqual([{ t: 'model', tier: 'free', model: 'd', skipped: 'busy' }, { t: 'text', v: 'Ja' }])
    expect(calls.map(c => c.model)).toEqual(['a', 'b', 'c', 'd'])
  })
  it('een vastgelopen model wordt de volgende keer overgeslagen, met de reden erbij', async () => {
    const { client, calls } = fake({ a: [http(402)], b: [[say({ text: '1' })], [say({ text: '2' })]] })
    await run({ chain: [step('a', 'paid'), step('b')], client })
    const out = await run({ chain: [step('a', 'paid'), step('b')], client })
    expect(calls.map(c => c.model)).toEqual(['a', 'b', 'b'])
    expect(out[0]).toMatchObject({ model: 'b', skipped: 'credit' })
  })
  it('alles even te druk: nog één poging', async () => {
    const { client, calls } = fake({ a: [http(503), http(503)], b: [http(503), [say({ text: 'Ja' })]] })
    expect((await run({ chain: [step('a'), step('b')], client, pause: 1 })).at(-1)).toEqual({ t: 'text', v: 'Ja' })
    expect(calls.map(c => c.model)).toEqual(['a', 'b', 'a', 'b'])
    clearResting()
    const dood = fake({ a: Array(4).fill(http(503)) })
    await expect(run({ chain: [step('a')], client: dood.client, pause: 1 })).rejects.toMatchObject({ reason: 'busy' })
    expect(dood.calls).toHaveLength(2)
  })
  it('alles op: een duidelijke reden', async () => {
    const { client } = fake({ a: [http(429)] })
    await expect(run({ chain: [step('a')], client })).rejects.toMatchObject({ reason: 'quota' })
    await expect(run({ chain: [], client })).rejects.toBeInstanceOf(CoachError)
  })
  it('zoekt iets op en stuurt de beurt van het model ongewijzigd terug', async () => {
    const call = { functionCall: { id: '1', name: 'zoek', args: { oefening: 'bench' } }, thoughtSignature: 'xyz' }
    const { client, calls } = fake({ a: [[say(call)], [say({ text: '100 kg' })]] })
    const tool = { declaration: { name: 'zoek' }, status: () => 'Zoekt', run: vi.fn(() => 'gevonden') }
    const out = await run({ chain: [step('a')], client, tools: [tool] })
    expect(tool.run).toHaveBeenCalledWith({ oefening: 'bench' })
    expect(out.map(e => e.t)).toEqual(['status', 'model', 'text'])
    expect(calls[1].contents.slice(1)).toEqual([{ role: 'model', parts: [call] }, { role: 'user', parts: [{ functionResponse: { id: '1', name: 'zoek', response: { result: 'gevonden' } } }] }])
  })
  it('blijft niet eindeloos zoeken', async () => {
    const call = [say({ functionCall: { name: 'zoek', args: {} } })]
    const { client, calls } = fake({ a: [call, call, call, [say({ text: 'klaar' })]] })
    await run({ chain: [step('a')], client, tools: [{ declaration: { name: 'zoek' }, status: () => '', run: () => '' }] })
    expect(calls.map(c => c.mode)).toEqual(['AUTO', 'AUTO', 'AUTO', 'NONE'])
  })
})

describe('opmaak', () => {
  it('kopjes, alinea\'s en lijsten', () => {
    expect(parseBlocks('### **Week**\nEerste\ntweede\n\nDerde\n- een\n- twee\n  - dieper\n\n1. a\n2. b')).toEqual([
      { t: 'h', text: 'Week' }, { t: 'p', text: 'Eerste\ntweede' }, { t: 'p', text: 'Derde' },
      { t: 'list', ordered: false, start: 1, items: [{ text: 'een', deep: false }, { text: 'twee', deep: false }, { text: 'dieper', deep: true }] },
      { t: 'list', ordered: true, start: 1, items: [{ text: 'a', deep: false }, { text: 'b', deep: false }] },
    ])
  })
  it('nummering loopt door na bullets, tabellen worden regels', () => {
    expect(parseBlocks('1. a\n\nuitleg\n\n2. b').at(-1)).toMatchObject({ ordered: true, start: 2 })
    expect(parseBlocks('| Dag | Kg |\n|---|---|\n| Ma | 100 |')).toEqual([{ t: 'p', text: 'Dag · Kg' }, { t: 'p', text: 'Ma · 100' }])
  })
  it('vet en cursief, ook als het einde nog moet komen', () => {
    expect(parseInline('Pak **100 kg × 5** *rustig*')).toEqual([{ text: 'Pak ' }, { text: '100 kg × 5', style: 'b' }, { text: ' ' }, { text: 'rustig', style: 'i' }])
    expect(parseInline('Pak **100')).toEqual([{ text: 'Pak 100' }])
    expect(parseInline('3 * 5 * 2')).toEqual([{ text: '3 * 5 * 2' }])
  })
})

describe('voorgestelde vragen', () => {
  const l = (datum: string, notitie = '') => ({ datum, notitie, oefening_naam: 'Bench Press' })
  it('passen bij vandaag en bij je klachten', () => {
    expect(suggestionsFor([l('2026-12-21', '[FAIL] Skip pols is dood')], MA, 'Borst').map(s => s.text).slice(0, 2)).toEqual(['Welke gewichten pak ik vandaag bij Borst?', 'Hoe train ik om mijn pols heen?'])
    expect(suggestionsFor([l(MA)], MA, 'Borst')[0].text).toBe('Hoe ging mijn training van vandaag?')
    expect(suggestionsFor([], MA, null).map(s => s.text)).toEqual(['Wat kan ik vandaag het beste trainen?', 'Maak een schema voor me'])
  })
})
