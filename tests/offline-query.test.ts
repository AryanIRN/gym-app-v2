import { describe, it, expect } from 'vitest'
import { applyWrite, matches, replaceId, sortRows, tableOf } from '@/lib/offline/query'

const u = (q: string) => new URL('http://supabase.test/rest/v1/' + q)

describe('offline: mini-PostgREST', () => {
  it('tabelnaam uit de URL', () => {
    expect(tableOf(u('logs?select=*'))).toBe('logs')
    expect(tableOf(u('rpc/titan_search_users'))).toBe('rpc')
  })

  it('filters: eq, gt, in, is, ilike', () => {
    const row = { username: 'Aryan', datum: '2026-12-08', id: 7, note: null, naam: 'Bench Press' }
    const p = (q: string) => new URLSearchParams(q)
    expect(matches(row, p('username=eq.Aryan&select=*'), true)).toBe(true)
    expect(matches(row, p('username=eq.Noa'), true)).toBe(false)
    expect(matches(row, p('datum=gte.2026-12-01&datum=lt.2026-12-09'), true)).toBe(true)
    expect(matches(row, p('id=in.(1,7,9)'), true)).toBe(true)
    expect(matches(row, p('note=is.null'), true)).toBe(true)
    expect(matches(row, p('naam=ilike.bench*'), true)).toBe(true)
    expect(matches(row, p('naam=like.bench*'), true)).toBe(false)
  })

  it('onbekend filter: strikt = nee, los = ja', () => {
    const p = new URLSearchParams('or=(a.eq.1,b.eq.2)')
    expect(matches({ a: 1 }, p, true)).toBe(false)
    expect(matches({ a: 1 }, p, false)).toBe(true)
  })

  it('getallen sorteren als getal, niet als tekst', () => {
    const rows = [{ w: 100 }, { w: 9 }, { w: 20 }]
    expect(sortRows(rows, new URLSearchParams('order=w.asc')).map(r => r.w)).toEqual([9, 20, 100])
    expect(sortRows(rows, new URLSearchParams('order=w.desc')).map(r => r.w)).toEqual([100, 20, 9])
  })

  it('insert verschijnt alleen in passende bewaarde antwoorden', () => {
    const entry = u('logs?select=*&username=eq.Aryan&datum=eq.2026-12-08&order=id.asc')
    const base = [{ id: 1, username: 'Aryan', datum: '2026-12-08' }]
    const ins = (r: object) => applyWrite(entry, base, { method: 'POST', url: u('logs'), rows: [r as Record<string, unknown>] })
    expect(ins({ id: 2, username: 'Aryan', datum: '2026-12-08' })).toHaveLength(2)
    expect(ins({ id: 3, username: 'Aryan', datum: '2026-12-07' })).toHaveLength(1)
    expect(ins({ id: 4, username: 'Noa', datum: '2026-12-08' })).toHaveLength(1)
  })

  it('upsert vervangt i.p.v. dubbel toevoegen', () => {
    const entry = u('war_room_config?username=eq.Aryan')
    const base = [{ username: 'Aryan', goal: 100 }]
    const out = applyWrite(entry, base, { method: 'POST', url: u('war_room_config'), rows: [{ username: 'Aryan', goal: 120 }], conflict: ['username'] })
    expect(out).toEqual([{ username: 'Aryan', goal: 120 }])
  })

  it('update en delete', () => {
    const entry = u('logs?username=eq.Aryan&datum=eq.2026-12-08')
    const base = [{ id: 1, username: 'Aryan', datum: '2026-12-08', note: 'a' }, { id: 2, username: 'Aryan', datum: '2026-12-08', note: 'b' }]
    const patched = applyWrite(entry, base, { method: 'PATCH', url: u('logs?id=eq.1'), patch: { note: 'z' } })
    expect(patched.find(r => r.id === 1)?.note).toBe('z')
    // naar een andere dag verplaatst → valt uit het antwoord van deze dag
    const moved = applyWrite(entry, base, { method: 'PATCH', url: u('logs?id=eq.2'), patch: { datum: '2026-12-09' } })
    expect(moved.map(r => r.id)).toEqual([1])
    const deleted = applyWrite(entry, base, { method: 'DELETE', url: u('logs?id=eq.1') })
    expect(deleted.map(r => r.id)).toEqual([2])
  })

  it('tijdelijke id overal vervangen, ook als foreign key', () => {
    const rows = [{ id: -5, name: 'x' }, { id: 9, template_id: -5 }, { id: 10, template_id: 3 }]
    const out = replaceId(rows, -5, 42)
    expect(out[0].id).toBe(42)
    expect(out[1].template_id).toBe(42)
    expect(out[2]).toBe(rows[2]) // ongewijzigd object blijft hetzelfde
  })
})
