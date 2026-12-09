import { describe, it, expect, vi, beforeEach } from 'vitest'

const insert = vi.fn()
vi.mock('@/lib/supabase', () => ({ supabase: { from: () => ({ insert }) } }))

const { reportError, isNoise, _resetErrorReport } = await import('@/lib/errorReport')

beforeEach(() => {
  insert.mockReset()
  insert.mockResolvedValue({ error: null })
  _resetErrorReport()
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubGlobal('window', {})
  vi.stubGlobal('location', { pathname: '/', search: '' })
  vi.stubGlobal('navigator', { userAgent: 'test' })
})

describe('reportError', () => {
  it('meldt een fout met context en versie', () => {
    reportError(new Error('kapot'), 'profile-weight')
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ message: 'kapot', context: 'profile-weight', app_version: expect.any(String) }))
  })

  it('meldt dezelfde fout maar één keer en stopt na 10', () => {
    reportError(new Error('a'), 'x'); reportError(new Error('a'), 'x')
    expect(insert).toHaveBeenCalledTimes(1)
    for (let i = 0; i < 20; i++) reportError(new Error('fout ' + i), 'x')
    expect(insert).toHaveBeenCalledTimes(10)
  })

  it('negeert chunk-fouten na een update en ruis', () => {
    const chunk = new Error('Loading chunk 12 failed'); chunk.name = 'ChunkLoadError'
    reportError(chunk, 'x')
    reportError(new Error('ResizeObserver loop completed with undelivered notifications.'), 'x')
    expect(insert).not.toHaveBeenCalled()
  })

  it('doet niets buiten productie', () => {
    vi.stubEnv('NODE_ENV', 'development')
    reportError(new Error('dev'), 'x')
    expect(insert).not.toHaveBeenCalled()
  })

  it('stopt als de tabel nog niet bestaat', async () => {
    insert.mockResolvedValue({ error: { code: 'PGRST205', message: 'Could not find the table' } })
    reportError(new Error('eerste'), 'x')
    await new Promise(r => setTimeout(r, 0))
    reportError(new Error('tweede'), 'x')
    expect(insert).toHaveBeenCalledTimes(1)
  })
})

describe('isNoise', () => {
  it('herkent extensies en cross-origin', () => {
    expect(isNoise('Script error.')).toBe(true)
    expect(isNoise('x', 'chrome-extension://abc/x.js')).toBe(true)
    expect(isNoise('Cannot read properties of undefined')).toBe(false)
  })
})
