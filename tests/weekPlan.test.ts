import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanTarget, findExercise, splitSchemas, targetSets, weekSets } from '@/lib/coachSchema'
import { freeName } from '@/lib/templates'
import { usualDays, weekQuestion } from '@/lib/coach/weekQuestion'
import { emptyRow, padRows, rowsFromGhost } from '@/lib/setRows'

/* ── mini-database ────────────────────────────────────────────────────── */
type Row = Record<string, unknown>
const db = vi.hoisted(() => ({ t: {} as Record<string, Record<string, unknown>[]>, fail: '' as string, failOnce: false, noDoel: false, id: 100 }))
vi.mock('@/lib/supabase', () => {
  const from = (table: string) => {
    const w: ((r: Row) => boolean)[] = []
    let op = 'select', rows: Row[] = [], one = false
    const run = () => {
      const t = (db.t[table] ??= [])
      if (op !== 'select' && db.fail === `${table}.${op}`) { if (db.failOnce) db.fail = ''; return { data: null, error: { code: 'X', message: 'kapot' } } }
      if (op === 'insert' || op === 'upsert') {
        if (db.noDoel && rows.some(r => 'doel' in r)) return { data: null, error: { code: 'PGRST204', message: 'doel' } }
        const out = rows.map(r => {
          const hit = op === 'upsert' && t.find(x => x.username === r.username && x.day_of_week === r.day_of_week)
          if (hit) return Object.assign(hit, r)
          const n = { ...r, id: `t${db.id++}` }; t.push(n); return n
        })
        return { data: one ? out[0] : out, error: null }
      }
      const hit = t.filter(r => w.every(f => f(r)))
      if (op === 'update') { hit.forEach(r => Object.assign(r, rows[0])); return { data: hit, error: null } }
      if (op === 'delete') {
        db.t[table] = t.filter(r => !hit.includes(r))
        if (table === 'templates') { // cascade
          const gone = hit.map(r => r.id)
          for (const k of ['template_oefeningen', 'recurring_schedule']) db.t[k] = (db.t[k] ?? []).filter(r => !gone.includes(r.template_id))
        }
        return { data: null, error: null }
      }
      const data = table === 'templates' ? hit.map(r => ({ ...r, template_oefeningen: (db.t.template_oefeningen ?? []).filter(o => o.template_id === r.id) })) : hit
      return { data, error: null }
    }
    const q = {
      select: () => q, order: () => q, single: () => { one = true; return q },
      insert: (r: Row | Row[]) => { op = 'insert'; rows = [r].flat(); return q },
      upsert: (r: Row | Row[]) => { op = 'upsert'; rows = [r].flat(); return q },
      update: (r: Row) => { op = 'update'; rows = [r]; return q },
      delete: () => { op = 'delete'; return q },
      eq: (c: string, v: unknown) => { w.push(r => r[c] === v); return q },
      in: (c: string, v: unknown[]) => { w.push(r => v.includes(r[c])); return q },
      then: (ok: (v: unknown) => unknown) => Promise.resolve(run()).then(ok),
    }
    return q
  }
  return { supabase: { from } }
})
import { applyWeek, isActive, loadWeekState, planDays, undoWeek } from '@/lib/weekPlan'

const MSG = `Je pols krijgt rust.

\`\`\`week
Maandag: **Push**
- Chest Press (Machine) | 4x6-8
- Triceps Pushdown | 3 x 10–12
Dinsdag: Rust
Woensdag: Rug
- Pull Up | 3x8
- Zelfbedacht Ding | 3x10
Vrijdag: Push
- Chest Press (Machine) | 4x6-8
- Triceps Pushdown | 3 x 10–12
\`\`\``

describe('week uitlezen', () => {
  it('dagen, oefeningen en doelen', () => {
    const { text, weeks } = splitSchemas(MSG)
    expect(text).toBe('Je pols krijgt rust.')
    expect(weeks[0].map(d => [d.day, d.naam, d.items.length])).toEqual([[1, 'Push', 2], [3, 'Rug', 2], [5, 'Push', 2]])
    expect(weeks[0][0].items).toEqual([{ naam: 'Chest Press (Machine)', doel: '4 × 6-8' }, { naam: 'Triceps Pushdown', doel: '3 × 10-12' }])
  })
  it('half binnen: nog niets tonen', () => {
    for (const half of ['Kijk:\n```', 'Kijk:\n```we', 'Kijk:\n```week\nMaandag: Pu']) expect(splitSchemas(half)).toEqual({ text: 'Kijk:', schemas: [], weeks: [] })
  })
  it('slordige schrijfwijzen', () => {
    expect(cleanTarget('4x6-8 op 80 kg')).toBe('4 × 6-8')
    expect(cleanTarget('3 sets van 8 tot 10 reps')).toBe('3 × 8-10')
    expect(cleanTarget('tot falen')).toBeUndefined()
    expect(targetSets('4 × 6-8')).toBe(4)
    expect(targetSets(null)).toBe(0)
    const { weeks } = splitSchemas('```week\nMa - Benen\n* Leg Press: 3x10\n- Squat (Smith)\n```')
    expect(weeks[0]).toEqual([{ day: 1, naam: 'Benen', items: [{ naam: 'Leg Press', doel: '3 × 10' }, { naam: 'Squat (Smith)' }] }])
  })
  it('zoekt een oefening ook in andere woordvolgorde, maar gokt niet', () => {
    const list = ['Bench Press (Barbell)', 'Bench Press (Dumbbell)'].map(naam => ({ naam, categorie: 'Chest' }))
    expect(findExercise('Barbell Bench Press', list)?.naam).toBe('Bench Press (Barbell)')
    expect(findExercise('Bench Press', list)).toBeUndefined()
  })
  it('telt sets per spier, meetrainen half', () => {
    const s = weekSets(splitSchemas(MSG).weeks[0])!
    expect(s.find(x => x.label === 'Borst')?.sets).toBe(8)
    expect(s.find(x => x.label === 'Triceps')?.sets).toBe(10)
    expect(s.find(x => x.label === 'Quadriceps')?.sets).toBe(0)
    expect(weekSets([{ items: [{ naam: 'Squat' }] }])).toBeNull()
  })
})

describe('week in de app zetten', () => {
  const U = 'Sam'
  const ex = (template_id: string, names: string[]) => names.map((oefening_naam, volgorde) => ({ id: `o${template_id}${volgorde}`, template_id, oefening_naam, categorie: 'x', volgorde, doel: null }))
  beforeEach(() => {
    Object.assign(db, { fail: '', failOnce: false, noDoel: false, id: 100 })
    db.t = {
      oefeningen: [['Chest Press (Machine)', 'Chest'], ['Triceps Pushdown', 'Triceps'], ['Pull Up', 'Back'], ['Squat', 'Legs']].map(([naam, categorie]) => ({ naam, categorie })),
      templates: [{ id: 'a', naam: 'Push', username: U }, { id: 'b', naam: 'Mijn rug', username: U }],
      template_oefeningen: [...ex('a', ['Squat']), ...ex('b', ['Pull Up'])],
      recurring_schedule: [{ id: 1, username: U, day_of_week: 2, template_id: 'a' }, { id: 2, username: U, day_of_week: 3, template_id: 'a' }, { id: 3, username: 'Ander', day_of_week: 2, template_id: 'z' }],
    }
  })
  const start = async () => { const s = (await loadWeekState(U))!; return { s, plan: planDays(splitSchemas(MSG).weeks[0], s) } }
  const week = () => db.t.recurring_schedule.filter(r => r.username === U).map(r => [r.day_of_week, db.t.templates.find(t => t.id === r.template_id)?.naam]).sort()
  const before = [[2, 'Push'], [3, 'Push']]

  it('maakt nieuwe schema\'s, hergebruikt wat gelijk is en raakt oude niet aan', async () => {
    const { s, plan } = await start()
    expect(plan[1].missing).toEqual(['Zelfbedacht Ding'])
    expect(isActive(plan, s)).toBe(false)
    const undo = await applyWeek(U, plan, s)
    // maandag en vrijdag zijn dezelfde training; "Push" bestond al met iets anders
    expect(week()).toEqual([[1, 'Push 2'], [3, 'Mijn rug'], [5, 'Push 2']])
    expect(undo!.created).toHaveLength(1)
    expect(db.t.template_oefeningen.filter(o => o.template_id === undo!.created[0]).map(o => [o.oefening_naam, o.categorie, o.doel])).toEqual([['Chest Press (Machine)', 'Chest', '4 × 6-8'], ['Triceps Pushdown', 'Triceps', '3 × 10-12']])
    expect(db.t.template_oefeningen.filter(o => o.template_id === 'a').map(o => [o.oefening_naam, o.doel])).toEqual([['Squat', null]])
    expect(db.t.recurring_schedule.filter(r => r.username === 'Ander')).toHaveLength(1)
    const again = await start()
    expect(isActive(again.plan, again.s)).toBe(true)

    expect(await undoWeek(U, undo!)).toBe(true)
    expect(week()).toEqual(before)
    expect(db.t.templates.map(t => t.naam)).toEqual(['Push', 'Mijn rug'])
  })
  it('gaat er iets mis, dan staat alles zoals het was', async () => {
    for (const fail of ['template_oefeningen.insert', 'recurring_schedule.upsert', 'templates.insert']) {
      const { s, plan } = await start()
      db.fail = fail
      expect(await applyWeek(U, plan, s)).toBeNull()
      db.fail = ''
      expect(week()).toEqual(before)
      expect(db.t.templates).toHaveLength(2)
    }
    // half gelukt (nieuwe dagen staan erin, oude dag weghalen mislukt één keer)
    const { s, plan } = await start()
    db.fail = 'recurring_schedule.delete'; db.failOnce = true
    expect(await applyWeek(U, plan, s)).toBeNull()
    expect(week()).toEqual(before)
    expect(db.t.templates).toHaveLength(2)
  })
  it('zet sets en reps bij je eigen schema, en haalt ze bij ongedaan maken weer weg', async () => {
    const rug = () => db.t.template_oefeningen.filter(o => o.template_id === 'b').map(o => [o.oefening_naam, o.doel])
    const { s, plan } = await start()
    expect(plan[1].existing?.naam).toBe('Mijn rug')
    const undo = await applyWeek(U, plan, s)
    expect(rug()).toEqual([['Pull Up', '3 × 8']])
    const again = await start()
    expect(isActive(again.plan, again.s)).toBe(true)
    await undoWeek(U, undo!)
    expect(rug()).toEqual([['Pull Up', null]])
    // andere sets en reps dan je zelf hebt staan: dan een nieuw schema
    db.t.template_oefeningen.forEach(o => { if (o.template_id === 'b') o.doel = '5 × 5' })
    expect((await start()).plan[1].existing).toBeUndefined()
  })
  it('werkt ook zolang de database geen doel kent', async () => {
    db.noDoel = true
    db.t.template_oefeningen.forEach(o => { delete o.doel })
    const { s, plan } = await start()
    expect(await applyWeek(U, plan, s)).not.toBeNull()
    expect(week()).toHaveLength(3)
    const again = await start()
    expect(isActive(again.plan, again.s)).toBe(true)
  })
})

describe('vragenlijstje en rijen', () => {
  it('maakt er een gewone vraag van', () => {
    expect(weekQuestion({ days: [5, 1, 2], goal: 'allebei', minutes: 60, extra: '  geen\nsquats ' })).toBe('Maak een weekschema voor me op maandag, dinsdag en vrijdag. Doel: sterker worden en meer spiermassa. Hooguit 60 minuten per training. Let op: geen squats')
    expect(usualDays([], ['2026-12-28', '2026-12-27', '2026-12-21'])).toEqual([1, 7])
    expect(usualDays([3, 1], ['2026-12-27'])).toEqual([1, 3])
  })
  it('vrije naam voor een schema', () => {
    expect(freeName('Push', ['push', 'Push 2'])).toBe('Push 3')
    expect(freeName(' Rug ', [])).toBe('Rug')
  })
  it('zet genoeg werksets klaar, opwarmen telt niet', () => {
    expect(padRows([emptyRow()], 4)).toHaveLength(4)
    const rows = padRows(rowsFromGhost([{ gewicht: 40, reps: 5, type: 'warmup' }, { gewicht: 80, reps: 8, type: 'work' }]), 3)
    expect(rows.map(r => r.ghost?.gewicht)).toEqual([40, 80, 80, 80])
    expect(padRows(rowsFromGhost([{ gewicht: 80, reps: 8 }, { gewicht: 80, reps: 8 }]), 0)).toHaveLength(2)
  })
})
