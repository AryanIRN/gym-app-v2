import { describe, it, expect, vi } from 'vitest'
import { pushBack, handleBack, backStackSize, subscribeBackStack } from '@/lib/backStack'

describe('backStack', () => {
  it('sluit altijd het bovenste eerst', () => {
    const calls: string[] = []
    const offA = pushBack(() => calls.push('sessie'))
    const offB = pushBack(() => calls.push('sheet'))
    expect(handleBack()).toBe(true)
    expect(calls).toEqual(['sheet'])
    offB()
    expect(handleBack()).toBe(true)
    expect(calls).toEqual(['sheet', 'sessie'])
    offA()
  })

  it('geeft false als er niets open staat', () => {
    expect(backStackSize()).toBe(0)
    expect(handleBack()).toBe(false)
  })

  it('meldt wijzigingen en verwijdert maar één keer', () => {
    const cb = vi.fn()
    const unsub = subscribeBackStack(cb)
    const off = pushBack(() => {})
    off(); off()
    expect(cb).toHaveBeenCalledTimes(2)
    expect(backStackSize()).toBe(0)
    unsub()
  })
})
