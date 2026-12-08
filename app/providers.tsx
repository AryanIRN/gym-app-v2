'use client'
import { ReactNode, useEffect } from 'react'
import { startSync } from '@/lib/offline/sync'
import { watchSystemBars } from '@/lib/systemBars'
import { watchGlobalErrors } from '@/lib/errorReport'
import { ConfirmProvider } from '@/app/components/ui/ConfirmDialog'
import { ToastProvider } from '@/app/components/ui/Toast'

export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    // offline-wachtrij starten (verstuurt wat er nog klaarstaat)
    startSync()
    // service worker: app-shell bewaren zodat de app direct en offline opstart
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(err => console.warn('Service worker niet geregistreerd', err))
    }
    // statusbalk/adresbalk laten meekleuren met het thema
    const stopBars = watchSystemBars()
    // fouten buiten React om (knoppen, promises) ook melden
    const stopErrors = watchGlobalErrors()
    return () => { stopBars(); stopErrors() }
  }, [])

  return (
    <ConfirmProvider>
      <ToastProvider>{children}</ToastProvider>
    </ConfirmProvider>
  )
}
