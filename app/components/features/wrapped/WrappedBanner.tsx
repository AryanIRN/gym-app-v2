'use client'
import { useEffect, useState } from 'react'
import { Icon } from '@/app/components/ui/titan'
import { isWrappedSeason, openWrapped, WRAPPED_SEEN_KEY, wrappedYear } from '@/lib/wrapped'

function unseen(): boolean {
  if (typeof window === 'undefined' || !isWrappedSeason()) return false
  try { return localStorage.getItem(WRAPPED_SEEN_KEY) !== String(wrappedYear()) } catch { return false }
}

/**
 * Kaart op het startscherm in december en januari, tot je Wrapped één keer
 * hebt bekeken. Daarna staat het nog gewoon in je profiel.
 */
export default function WrappedBanner() {
  const [show, setShow] = useState(unseen)

  useEffect(() => {
    const seen = () => setShow(false)
    window.addEventListener('titan-wrapped-seen', seen)
    return () => window.removeEventListener('titan-wrapped-seen', seen)
  }, [])

  if (!show) return null
  const year = wrappedYear()
  return (
    <button className="wr-banner anim-up" onClick={openWrapped} aria-label={`Bekijk je TITAN Wrapped ${year}`}>
      <span className="wr-banner-y">{String(year).slice(2)}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="eyebrow" style={{ color: 'var(--accent-text)', display: 'block', marginBottom: 4 }}>TITAN Wrapped</span>
        <span className="wr-banner-t" style={{ display: 'block' }}>Jouw {year} staat klaar</span>
        <span className="wr-banner-s" style={{ display: 'block' }}>Je jaar in één verhaal.</span>
      </span>
      <Icon name="chevR" size={18} color="var(--accent-text)" />
    </button>
  )
}
