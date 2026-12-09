'use client'
import { useEffect, useState } from 'react'
import { Icon } from '@/app/components/ui/titan'
import { isWrappedSeason, openWrapped, WRAPPED_SEEN_KEY, wrappedYear } from '@/lib/wrapped'

type State = 'new' | 'seen' | null

function initial(): State {
  if (typeof window === 'undefined' || !isWrappedSeason()) return null
  try { return localStorage.getItem(WRAPPED_SEEN_KEY) === String(wrappedYear()) ? 'seen' : 'new' } catch { return 'new' }
}

/**
 * Wrapped op het startscherm in december en januari. Zolang je hem nog niet
 * zag een grote kaart; daarna een compacte regel om hem opnieuw te bekijken.
 */
export default function WrappedBanner() {
  const [state, setState] = useState<State>(initial)

  useEffect(() => {
    const seen = () => setState(s => (s ? 'seen' : s))
    window.addEventListener('titan-wrapped-seen', seen)
    return () => window.removeEventListener('titan-wrapped-seen', seen)
  }, [])

  if (!state) return null
  const year = wrappedYear()

  if (state === 'seen') {
    return (
      <button className="wr-banner wr-banner-sm anim-up" onClick={openWrapped} aria-label={`Bekijk je TITAN Wrapped ${year} opnieuw`}>
        <span className="wr-banner-ic"><Icon name="sparkles" size={17} color="var(--accent-text)" /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="wr-banner-t" style={{ display: 'block' }}>Wrapped {year}</span>
          <span className="wr-banner-s" style={{ display: 'block' }}>Opnieuw bekijken of delen</span>
        </span>
        <Icon name="play" size={15} color="var(--accent-text)" />
      </button>
    )
  }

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
