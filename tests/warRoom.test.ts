import { describe, it, expect } from 'vitest'
import { accessorySets, buildLogs, buildSteps, NO_WORK, parseSets, planRows, roadRecord, tickAll, type RoadWork } from '@/lib/warRoom'
import type { WarRoomPhase } from '@/app/components/features/workout/RoadTo180/config'

const phase = (p: Partial<WarRoomPhase> = {}): WarRoomPhase => ({
  name: 'Fase 1: Volume', kind: 'normal', startDate: '2026-12-01', endDate: '2026-12-31', topSingle: 110, workWeight: 100, workSets: 3, workReps: '5-8',
  focus: '', accessory: 'Incline Chest Press (Dumbbell)', accSets: '3 sets x 8 reps', accDesc: '', ...p,
})
const short = (sets: { gewicht: number; reps: number; type?: string }[]) => sets.map(s => `${s.gewicht}x${s.reps} ${s.type}`)
/** alles afvinken zoals gepland */
const all = (steps: ReturnType<typeof buildSteps>, extra: Partial<RoadWork> = {}): RoadWork => ({
  ...NO_WORK, done: steps.map((_, i) => i), rows: Object.fromEntries(steps.map((s, i) => [i, tickAll(planRows(s))])), ...extra,
})

describe('War Room: sets uit tekst', () => {
  it('leest aantallen uit het plan', () => {
    expect(parseSets('3 sets x 8 reps')).toEqual({ sets: 3, reps: 8, gewicht: 0 })
    expect(parseSets('3x12')).toEqual({ sets: 3, reps: 12, gewicht: 0 })
    expect(parseSets('4 × 10')).toEqual({ sets: 4, reps: 10, gewicht: 0 })
    expect(parseSets('3 sets tot falen (50kg+)')).toEqual({ sets: 3, reps: 0, gewicht: 50 })
    expect(parseSets('3 sets van 8-10 reps @ 22,5 kg')).toEqual({ sets: 3, reps: 8, gewicht: 22.5 })
    expect(parseSets('40 kg 3x10')).toEqual({ sets: 3, reps: 10, gewicht: 40 })
    expect(parseSets('Legende')).toBeNull()
    expect(parseSets('')).toBeNull()
  })
  it('neemt het gewicht van vorige keer mee, zonder opwarmsets', () => {
    const last = [{ gewicht: 10, reps: 15, type: 'warmup' }, { gewicht: 30, reps: 9, type: 'work' }, { gewicht: 32, reps: 7, type: 'work' }]
    expect(short(accessorySets('3 sets x 8 reps', last))).toEqual(['30x8 work', '32x8 work', '32x8 work'])
    expect(short(accessorySets('3 sets tot falen (50kg+)', last))).toEqual(['30x9 work', '32x7 work', '32x7 work'])
    expect(short(accessorySets('2 sets tot falen (50kg+)'))).toEqual(['50x0 work', '50x0 work'])
  })
})

describe('War Room: wat er opgeslagen wordt', () => {
  it('normale fase: juiste reps, alle volumesets, extra oefening apart', () => {
    const steps = buildSteps(phase(), 130)
    const { main, acc, note } = buildLogs(steps, all(steps), 'Fase 1: Volume')
    expect(short(main)).toEqual(['20x20 warmup', '50x8 warmup', '75x3 warmup', '95x1 warmup', '110x1 work', '100x5 work', '100x5 work', '100x5 work'])
    expect(short(acc)).toEqual(['0x8 work', '0x8 work', '0x8 work'])
    expect(note).toBe('[WORK] Fase 1: Volume')
  })
  it('deload en boss', () => {
    const de = buildSteps(phase({ kind: 'deload', topSingle: 100, workWeight: 80, accessory: '' }), 180)
    expect(short(buildLogs(de, all(de), 'x').main)).toEqual(['20x20 warmup', '60x10 warmup', '100x1 work'])
    const boss = buildSteps(phase({ kind: 'boss', accessory: 'Overwinning', accSets: 'Legende' }), 180)
    const logs = buildLogs(boss, all(boss, { prs: { 5: true } }), 'BOSS')
    expect(short(logs.main)).toEqual(['20x20 warmup', '80x8 warmup', '125x3 warmup', '160x1 warmup', '160x1 warmup', '180x1 pr'])
    expect(logs.acc).toEqual([])
    expect(logs.note).toBe('[SUCCESS] BOSS')
  })
  it('alleen wat je deed telt, met je eigen getallen', () => {
    const steps = buildSteps(phase(), 130)
    const rows = planRows(steps[5])
    rows[0] = { ...rows[0], reps: 8, done: true }
    const { main, acc } = buildLogs(steps, { ...NO_WORK, rows: { 5: rows } }, 'x')
    expect(short(main)).toEqual(['100x8 work'])
    expect(acc).toEqual([])
  })
  it('mislukt: alleen de laatste set van een stap, en de PR-poging', () => {
    const steps = buildSteps(phase(), 130)
    const { main, note } = buildLogs(steps, all(steps, { signals: { 4: 'failed', 5: 'failed' }, prs: { 4: true } }), 'x')
    expect(main.slice(4).map(s => s.status)).toEqual(['failed', 'solid', 'solid', 'failed'])
    expect(note).toBe('[FAILED] x')
  })
  it('licht doel: geen opwarmsets onder de lege stang of boven je topset', () => {
    const steps = buildSteps(phase({ topSingle: 40, workWeight: 30, accessory: '' }), 50)
    expect(steps.map(s => s.work)).toEqual(['20 kg × 20', '30 kg × 3', '35 kg × 1', '40 kg × 1', '30 kg × 5-8'])
  })
  it('zelf ingevulde sets blijven staan bij "stap voltooid"', () => {
    const rows = planRows(buildSteps(phase(), 130)[5])
    rows[1] = { ...rows[1], gewicht: 95, reps: 6 }
    expect(tickAll(rows).map(r => [r.gewicht, r.reps, r.done])).toEqual([[100, 5, true], [95, 6, true], [100, 5, true]])
  })
})

describe('War Room: record', () => {
  it('telt geen mislukte pogingen', () => {
    expect(roadRecord([
      { sets_data: [{ gewicht: 105, reps: 1 }], notitie: '' },
      { sets_data: [{ gewicht: 120, reps: 1, type: 'pr', status: 'failed' }, { gewicht: 100, reps: 5, status: 'solid' }], notitie: '[FAILED] Fase 1' },
      { sets_data: [{ gewicht: 140, reps: 1 }], notitie: 'mislukt' },
    ] as never).weight).toBe(105)
  })
})
