'use client'
import { useEffect, useEffectEvent } from 'react'
import { pushBack } from '@/lib/backStack'

/**
 * Laat de terugknop van Android/de browser dit element sluiten zolang het open
 * is, in plaats van een scherm terug te gaan of de app te sluiten.
 */
export function useBackHandler(active: boolean, onBack: () => void): void {
  const handler = useEffectEvent(onBack)
  useEffect(() => {
    if (!active) return
    return pushBack(() => handler())
  }, [active])
}
