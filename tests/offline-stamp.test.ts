import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { stampInsert, lookupUrl, matchFound } from '@/lib/offline/stamp'
import { rememberId, resolveIds } from '@/lib/offline/ids'

const u = (q: string) => new URL('http://supabase.test/rest/v1/' + q)

describe('geen dubbele rijen na een weggevallen antwoord', () => {
  it('elke nieuwe rij krijgt een eigen tijdstip, ook in de kolommenlijst', () => {
    const r = stampInsert(u('logs?columns="username","datum"&select=id'), JSON.stringify([{ username: 'Demo' }, { username: 'Demo' }]))
    const rows = JSON.parse(r.body!)
    expect(rows[0].created_at).toBeTruthy()
    expect(rows[0].created_at).not.toBe(rows[1].created_at)
    expect(r.url.searchParams.get('columns')).toBe('"username","datum","created_at"')
  })

  it('losse rij blijft een losse rij; andere tabellen blijven ongemoeid', () => {
    expect(JSON.parse(stampInsert(u('workout_sessions'), '{"username":"Demo"}').body!).created_at).toBeTruthy()
    expect(stampInsert(u('templates'), '{"naam":"x"}').body).toBe('{"naam":"x"}')
  })

  it('opnieuw versturen: terugvinden op tijdstip, ook in een andere schrijfwijze', () => {
    const { url, body } = stampInsert(u('logs'), JSON.stringify([{ username: 'Demo' }]))
    const at = JSON.parse(body!)[0].created_at as string
    expect(new URL(lookupUrl(url.toString(), body)!).searchParams.get('created_at')).toBe(`in.("${at}")`)
    expect(matchFound(body, [{ id: 42, created_at: at.replace('Z', '+00:00') }])).toEqual([42])
    expect(matchFound(body, [])).toBeNull()
  })

  it('zonder tijdstip is er niets na te gaan', () => {
    expect(lookupUrl('http://supabase.test/rest/v1/logs', '[{"username":"Demo"}]')).toBeNull()
  })
})

describe('tijdelijke ids', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('een scherm met de oude tijdelijke id raakt na synchroniseren toch de echte rij', () => {
    rememberId(-1766650000000001, 512)
    expect(resolveIds('logs?id=eq.-1766650000000001')).toBe('logs?id=eq.512')
    expect(resolveIds('logs?id=eq.-1766650000000002')).toBe('logs?id=eq.-1766650000000002')
    expect(resolveIds('{"datum":"2026-12-25","gewicht":-5}')).toBe('{"datum":"2026-12-25","gewicht":-5}')
  })
})
