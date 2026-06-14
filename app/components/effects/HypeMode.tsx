'use client'
import { useEffect, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { useToast } from '@/app/components/ui/Toast'

/**
 * GODMODE hype-laag: alleen actief bij thema 'godmode'. Tekent een pulserend
 * gouden energieframe om het scherm, een BEAST MODE-badge, en vuurt continu
 * motivatie-kreten af via toasts. Pure show — pointer-events: none.
 */
const HYPE = [
  'GEEN EXCUSES 🔥', 'NOG ÉÉN REP', 'JIJ TEGEN GISTEREN', 'PAK DAT IJZER',
  'BEAST MODE AAN ⚡', 'PIJN IS TIJDELIJK', 'LICHTGEWICHT BABY', 'LET\'S GOOO',
  'JE BENT EEN BEEST', 'KNAL ERDOORHEEN', 'VANDAAG SLOPEN WE', 'MAAK ZE KAPOT 💪',
  'STERKER DAN OOIT', 'GO HARD OR GO HOME', 'DIT IS JOUW MOMENT', 'ELKE REP TELT',
]

export default function HypeMode() {
  const [on, setOn] = useState(false)
  const toast = useToast()
  const idx = useRef(0)

  // thema volgen
  useEffect(() => {
    const read = () => setOn(document.documentElement.getAttribute('data-theme') === 'godmode')
    read()
    window.addEventListener('titan-theme-change', read)
    return () => window.removeEventListener('titan-theme-change', read)
  }, [])

  // motivatie-kreten blijven afvuren zolang godmode aan staat
  useEffect(() => {
    if (!on) return
    idx.current = Math.floor(Math.random() * HYPE.length)
    const fire = () => {
      toast({ message: HYPE[idx.current % HYPE.length], duration: 3500 })
      idx.current++
    }
    fire()
    const id = setInterval(fire, 14000)

    // continu vuurwerk in beestmodus
    const GOLD = ['#FFC400', '#FF8A00', '#FFE066', '#FF4D2E']
    const boom = () => {
      confetti({ particleCount: 50, spread: 360, startVelocity: 32, ticks: 90, gravity: 1.1, origin: { x: Math.random(), y: Math.random() * 0.45 }, colors: GOLD, disableForReducedMotion: true })
    }
    const fw = setInterval(boom, 2800)

    return () => { clearInterval(id); clearInterval(fw) }
  }, [on, toast])

  if (!on) return null
  return (
    <>
      <div className="godmode-frame" aria-hidden="true" />
      <div className="godmode-badge" aria-hidden="true">⚡ BEAST MODE</div>
    </>
  )
}
