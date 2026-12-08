import { describe, it, expect, vi, beforeEach } from 'vitest'
import { haptic, hapticsEnabled, HAPTICS_KEY } from '@/lib/haptics'

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  })
})

describe('haptics', () => {
  it('trilt met het juiste patroon', () => {
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', { vibrate })
    haptic('success')
    haptic('pr')
    expect(vibrate).toHaveBeenNthCalledWith(1, 18)
    expect(vibrate).toHaveBeenNthCalledWith(2, [30, 60, 30, 60, 90])
  })

  it('doet niets als het uit staat', () => {
    const vibrate = vi.fn()
    vi.stubGlobal('navigator', { vibrate })
    store.set(HAPTICS_KEY, 'off')
    expect(hapticsEnabled()).toBe(false)
    haptic('alarm')
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('crasht niet zonder vibrate (iOS) of als vibrate gooit', () => {
    vi.stubGlobal('navigator', {})
    expect(() => haptic('tap')).not.toThrow()
    vi.stubGlobal('navigator', { vibrate: () => { throw new Error('geen permissie') } })
    expect(() => haptic('tap')).not.toThrow()
  })
})
