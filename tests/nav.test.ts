import { describe, it, expect } from 'vitest'
import { parentOf, tabOf, navDirection } from '@/lib/nav'

describe('parentOf', () => {
  it('beginscherm heeft geen ouder', () => {
    expect(parentOf('workout')).toBeNull()
  })
  it('tabs gaan terug naar het beginscherm', () => {
    expect(parentOf('chat')).toBe('workout')
    expect(parentOf('profile')).toBe('workout')
  })
  it('subschermen hangen onder Profiel, vriendprofiel onder Vrienden', () => {
    expect(parentOf('profile-weight')).toBe('profile')
    expect(parentOf('settings')).toBe('profile')
    expect(parentOf('friend-profile')).toBe('profile-friends')
  })
})

describe('tabOf', () => {
  it('vindt de tab van een subscherm', () => {
    expect(tabOf('friend-profile')).toBe('profile')
    expect(tabOf('chat')).toBe('chat')
    expect(tabOf('workout')).toBe('workout')
  })
})

describe('navDirection', () => {
  it('dieper is vooruit, omhoog is terug', () => {
    expect(navDirection('profile', 'profile-weight')).toBe('forward')
    expect(navDirection('profile-weight', 'profile')).toBe('back')
    expect(navDirection('friend-profile', 'profile-friends')).toBe('back')
  })
  it('tussen tabs volgt de volgorde van de onderbalk', () => {
    expect(navDirection('workout', 'chat')).toBe('back')
    expect(navDirection('workout', 'profile')).toBe('forward')
    expect(navDirection('profile-weight', 'chat')).toBe('back')
    expect(navDirection('profile-badges', 'workout')).toBe('back')
  })
  it('zelfde scherm: geen overgang', () => {
    expect(navDirection('profile', 'profile')).toBe('none')
  })
  it('zijwaarts binnen Profiel schuift vooruit', () => {
    expect(navDirection('settings', 'profile-export')).toBe('forward')
  })
})
