'use client'
import { useEffect, useRef, useState } from 'react'
import { nl } from '@/lib/format'

/** Aantal decimalen van het doelgetal (max 2), zodat tussenstanden net zo afgerond worden. */
function decimalsOf(n: number): number {
  if (Number.isInteger(n)) return 0
  return Math.min(2, (String(n).split('.')[1] ?? '').length)
}

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3)

/**
 * Een getal dat naar zijn waarde toe telt: vanaf 0 bij het verschijnen en
 * vanaf de vorige stand als de waarde verandert. Met "minder beweging" staat
 * het getal er meteen.
 */
export default function CountUp({ value, format = nl, duration = 700 }: {
  value: number
  format?: (n: number) => string
  duration?: number
}) {
  const [reduce] = useState(() =>
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const [shown, setShown] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    if (reduce || !Number.isFinite(value)) return
    const a = from.current
    const b = value
    if (a === b) return
    const start = performance.now()
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / duration)
      const v = p === 1 ? b : a + (b - a) * easeOut(p)
      from.current = v
      setShown(v)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value, duration, reduce])

  if (reduce || !Number.isFinite(value)) return <>{format(value)}</>
  const dec = decimalsOf(value)
  const f = 10 ** dec
  return <>{format(Math.round(shown * f) / f)}</>
}
