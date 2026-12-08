import { describe, it, expect, vi, afterEach } from 'vitest'
import { requireUser, clip } from '@/lib/server-auth'

const USER = { id: 'u-1', email: 'aryanimanipours@gmail.com', aud: 'authenticated', role: 'authenticated' }
const req = (auth?: string) => new Request('http://app.test/api/chat', { method: 'POST', headers: auth ? { authorization: auth } : {} })

/** Nep-Supabase: geldige token → USER, profiel → `profile` (of ontbrekende tabel). */
function fakeSupabase(opts: { validToken: string; profile: { username: string } | null | 'missing-table' }) {
  const calls: string[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url)
    const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
    calls.push(`${url.pathname} ${h.get('authorization')}`)
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
    if (url.pathname === '/auth/v1/user') {
      return h.get('authorization') === `Bearer ${opts.validToken}` ? json(200, USER) : json(401, { code: 401, msg: 'invalid JWT' })
    }
    if (url.pathname === '/rest/v1/profiles') {
      if (opts.profile === 'missing-table') return json(404, { code: 'PGRST205', message: 'Could not find the table public.profiles' })
      return opts.profile ? json(200, opts.profile) : json(406, { code: 'PGRST116', message: 'no rows' })
    }
    return json(404, {})
  }))
  return calls
}

afterEach(() => { vi.unstubAllGlobals() })

describe('requireUser — wie roept de API aan?', () => {
  it('zonder token: 401, zonder netwerkverkeer', async () => {
    const calls = fakeSupabase({ validToken: 'good', profile: { username: 'Aryan' } })
    const r = await requireUser(req())
    expect(r).toBeInstanceOf(Response)
    expect((r as Response).status).toBe(401)
    expect(calls).toHaveLength(0)
  })

  it('de publieke anon-key is geen inlog', async () => {
    fakeSupabase({ validToken: 'good', profile: { username: 'Aryan' } })
    const r = await requireUser(req('Bearer anon-test-key'))
    expect((r as Response).status).toBe(401)
  })

  it('vervalste token: 401', async () => {
    fakeSupabase({ validToken: 'good', profile: { username: 'Aryan' } })
    const r = await requireUser(req('Bearer forged'))
    expect((r as Response).status).toBe(401)
  })

  it('geldige token: naam uit de database, en de database-vraag draagt dezelfde token', async () => {
    const calls = fakeSupabase({ validToken: 'good', profile: { username: 'Aryan' } })
    const r = await requireUser(req('Bearer good'))
    expect(r).not.toBeInstanceOf(Response)
    if (r instanceof Response) return
    expect(r.username).toBe('Aryan')
    expect(r.isOwner).toBe(true)
    expect(calls.find(c => c.startsWith('/rest/v1/profiles'))).toBe('/rest/v1/profiles Bearer good')
  })

  it('niet-eigenaar is geen eigenaar', async () => {
    fakeSupabase({ validToken: 'good', profile: { username: 'Aryan2' } })
    const r = await requireUser(req('Bearer good'))
    expect(r instanceof Response ? null : r.isOwner).toBe(false)
  })

  it('geen profiel (na de migratie): 403', async () => {
    fakeSupabase({ validToken: 'good', profile: null })
    const r = await requireUser(req('Bearer good'))
    expect((r as Response).status).toBe(403)
  })

  it('vóór de migratie: oude koppeling, eigenaar alleen op het exacte adres', async () => {
    fakeSupabase({ validToken: 'good', profile: 'missing-table' })
    const r = await requireUser(req('Bearer good'))
    expect(r instanceof Response ? null : [r.username, r.isOwner]).toEqual(['Aryan', true])
  })
})

describe('clip', () => {
  it('kapt af en maakt er altijd tekst van', () => {
    expect(clip('abcdef', 3)).toBe('abc')
    expect(clip(undefined, 3)).toBe('')
    expect(clip(12345, 2)).toBe('12')
  })
})
