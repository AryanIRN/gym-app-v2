'use client'
import { useEffect, useRef, useState } from 'react'
import confetti from 'canvas-confetti'
import { useToast } from '@/app/components/ui/Toast'

/**
 * GODMODE hype-laag: alleen actief bij thema 'godmode'. Pulserend gouden
 * energieframe, continu vuurwerk, motivatie-toasts en — de hoofdact —
 * fighting-game-style woord-slams die met impact het scherm in knallen.
 * Pure show, pointer-events: none.
 */
const HYPE = [
  'GEEN EXCUSES 🔥', 'NOG ÉÉN REP', 'JIJ TEGEN GISTEREN', 'PAK DAT IJZER',
  'PIJN IS TIJDELIJK', 'LICHTGEWICHT BABY', 'LET\'S GOOO', 'KNAL ERDOORHEEN',
  'VANDAAG SLOPEN WE', 'STERKER DAN OOIT', 'DIT IS JOUW MOMENT', 'ELKE REP TELT',
]

const SLAMS = [
  'BEAST', 'GODLIKE', 'MONSTER', 'UNSTOPPABLE', 'LEGENDARY', 'INSANE',
  'SAVAGE', 'DOMINATE', 'RAMPAGE', 'NO MERCY', 'ASCEND', 'POWER',
]

export default function HypeMode() {
  const [on, setOn] = useState(false)
  const [slam, setSlam] = useState<{ word: string; key: number } | null>(null)
  const toast = useToast()
  const idx = useRef(0)
  const slamCount = useRef(0)

  // thema volgen
  useEffect(() => {
    const read = () => setOn(document.documentElement.getAttribute('data-theme') === 'godmode')
    read()
    window.addEventListener('titan-theme-change', read)
    return () => window.removeEventListener('titan-theme-change', read)
  }, [])

  useEffect(() => {
    if (!on) return

    // motivatie-toasts
    idx.current = Math.floor(Math.random() * HYPE.length)
    const fire = () => { toast({ message: HYPE[idx.current % HYPE.length], duration: 3200 }); idx.current++ }
    fire()
    const toastId = setInterval(fire, 16000)

    // continu vuurwerk
    const GOLD = ['#FFC400', '#FF8A00', '#FFE066', '#FF4D2E']
    const boom = () => confetti({ particleCount: 50, spread: 360, startVelocity: 32, ticks: 90, gravity: 1.1, origin: { x: Math.random(), y: Math.random() * 0.45 }, colors: GOLD, disableForReducedMotion: true })
    const fwId = setInterval(boom, 2800)

    // woord-slams die het scherm in knallen
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let slamId = 0
    if (!reduce) {
      const doSlam = () => {
        setSlam({ word: SLAMS[Math.floor(Math.random() * SLAMS.length)], key: ++slamCount.current })
        confetti({ particleCount: 30, spread: 70, startVelocity: 45, origin: { x: 0.5, y: 0.55 }, colors: GOLD, ticks: 70, disableForReducedMotion: true })
      }
      slamId = window.setInterval(doSlam, 5200)
      const t = window.setTimeout(doSlam, 800)
      return () => { clearInterval(toastId); clearInterval(fwId); clearInterval(slamId); clearTimeout(t); setSlam(null) }
    }

    return () => { clearInterval(toastId); clearInterval(fwId); setSlam(null) }
  }, [on, toast])

  if (!on) return null
  return (
    <>
      <div className="godmode-frame" aria-hidden="true" />
      {slam && <div key={slam.key} className="godmode-slam" aria-hidden="true">{slam.word}</div>}
    </>
  )
}
