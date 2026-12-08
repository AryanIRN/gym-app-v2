'use client'
import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { getSyncState, startSync, scheduleFlush, type SyncState } from '@/lib/offline/sync'

/** Volgt de sync-status (window-event `titan-sync`). */
export function useSyncState(): SyncState {
  const [s, setS] = useState<SyncState>(() => getSyncState())
  useEffect(() => {
    startSync()
    const on = (e: Event) => setS((e as CustomEvent<SyncState>).detail)
    window.addEventListener('titan-sync', on)
    return () => window.removeEventListener('titan-sync', on)
  }, [])
  return s
}

/**
 * Klein statuslabel linksboven in de header. Onzichtbaar als alles gesynct is;
 * anders "Offline", "3 wachten" of een draaiend sync-icoon. Tik = nu proberen.
 * Meldt ook via een toast wanneer offline wijzigingen zijn verstuurd.
 */
export default function SyncStatus() {
  const s = useSyncState()
  const toast = useToast()
  const lastToast = useRef<SyncState | null>(null)

  useEffect(() => {
    if (lastToast.current === s) return
    lastToast.current = s
    if (s.synced && s.pending === 0) {
      toast({ message: s.synced === 1 ? '1 offline wijziging gesynchroniseerd' : `${s.synced} offline wijzigingen gesynchroniseerd` })
    }
    if (s.failed) toast({ message: s.failed === 1 ? '1 wijziging kon niet worden opgeslagen' : `${s.failed} wijzigingen konden niet worden opgeslagen` })
  }, [s, toast])

  if (s.online && s.pending === 0 && !s.syncing) return null

  const label = !s.online ? 'Offline' : s.syncing ? 'Sync…' : `${s.pending} wacht${s.pending === 1 ? '' : 'en'}`
  const title = !s.online
    ? `Offline${s.pending ? ` — ${s.pending} wijziging${s.pending === 1 ? '' : 'en'} wacht${s.pending === 1 ? '' : 'en'} op verbinding` : ' — je kunt gewoon verder loggen'}`
    : 'Wijzigingen worden gesynchroniseerd'

  return (
    <button
      className={'sync-chip' + (!s.online ? ' off' : '')}
      onClick={() => scheduleFlush(0)}
      title={title}
      aria-label={title}
    >
      <Icon name={!s.online ? 'cloudOff' : 'refresh'} size={13} stroke={2} style={s.syncing ? { animation: 'spin 1s linear infinite' } : undefined} />
      <span>{label}</span>
      {!s.online && s.pending > 0 && <span className="num" style={{ color: 'var(--text)' }}>{s.pending}</span>}
    </button>
  )
}
