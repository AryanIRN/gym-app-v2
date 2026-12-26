'use client'
import { useCallback, useEffect, useState } from 'react'
import { lazy } from '@/lib/lazyViews'
import dynamic from 'next/dynamic'
import ErrorBoundary from '@/app/components/ui/ErrorBoundary'
import { WRAPPED_EVENT, WRAPPED_SEEN_KEY, wrappedYear } from '@/lib/wrapped'

const Wrapped = dynamic(lazy.Wrapped, { ssr: false })

/**
 * Houdt Wrapped klaar op paginaniveau: openen gaat via het
 * titan-open-wrapped event (kaart op home, regel in profiel). De code van het
 * verhaal zelf laadt pas bij de eerste keer openen.
 */
export default function WrappedHost({ user }: { user: string }) {
  const [year, setYear] = useState<number | null>(null)

  useEffect(() => {
    const open = () => {
      const y = wrappedYear()
      setYear(y)
      try { localStorage.setItem(WRAPPED_SEEN_KEY, String(y)) } catch { /* ignore */ }
      window.dispatchEvent(new Event('titan-wrapped-seen'))
    }
    window.addEventListener(WRAPPED_EVENT, open)
    return () => window.removeEventListener(WRAPPED_EVENT, open)
  }, [])

  const close = useCallback(() => setYear(null), [])

  if (year === null) return null
  return (
    <ErrorBoundary where="wrapped" overlay onHome={close} homeLabel="Sluiten">
      <Wrapped user={user} year={year} onClose={close} />
    </ErrorBoundary>
  )
}
