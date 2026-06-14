'use client'
import { useEffect, useRef, useState } from 'react'

/**
 * Zware WebGL-achtergronden (Vanta + three.js) voor de nieuwe effect-thema's.
 * Volledig client-side, defensief geladen via dynamische imports: faalt het
 * laden (bv. WebGL uit), dan blijft het thema gewoon werken met zijn
 * CSS-gradient als achtergrond. Alleen actief op deze thema's.
 */
type Heavy = 'ocean' | 'nebula' | 'circuit'
const HEAVY: string[] = ['ocean', 'nebula', 'circuit']

export default function HeavyFX() {
  const [theme, setTheme] = useState<Heavy | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const read = () => {
      const t = document.documentElement.getAttribute('data-theme') || ''
      setTheme(HEAVY.includes(t) ? (t as Heavy) : null)
    }
    read()
    window.addEventListener('titan-theme-change', read)
    return () => window.removeEventListener('titan-theme-change', read)
  }, [])

  useEffect(() => {
    if (!theme || !ref.current) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let effect: { destroy: () => void } | null = null
    let cancelled = false

    ;(async () => {
      try {
        const THREE = await import('three')
        const common = {
          el: ref.current, THREE,
          mouseControls: false, touchControls: false, gyroControls: false,
          minHeight: 200, minWidth: 200, scale: 1, scaleMobile: 1,
        }
        let made: { destroy: () => void }
        if (theme === 'ocean') {
          // shader-gebaseerde FOG: compatibel met moderne three.js
          const FOG = (await import('vanta/dist/vanta.fog.min')).default
          made = FOG({ ...common, highlightColor: 0x2bc7e0, midtoneColor: 0x0b3a4a, lowlightColor: 0x041018, baseColor: 0x04141c, blurFactor: 0.6, speed: 1.4, zoom: 0.8 })
        } else if (theme === 'nebula') {
          const HALO = (await import('vanta/dist/vanta.halo.min')).default
          made = HALO({ ...common, baseColor: 0x6f4ad6, backgroundColor: 0x0a0618, amplitudeFactor: 1.6, size: 1.5, xOffset: 0, yOffset: 0 })
        } else {
          const NET = (await import('vanta/dist/vanta.net.min')).default
          made = NET({ ...common, color: 0x2ee6a0, backgroundColor: 0x061410, points: 9, maxDistance: 23, spacing: 17 })
        }
        if (cancelled) made.destroy()
        else effect = made
      } catch (e) {
        console.error('HeavyFX (Vanta) kon niet laden — thema valt terug op gradient:', e)
      }
    })()

    return () => { cancelled = true; effect?.destroy() }
  }, [theme])

  if (!theme) return null
  return <div ref={ref} className="theme-fx" aria-hidden="true" />
}
