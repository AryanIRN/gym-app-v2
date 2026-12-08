'use client'
import { useEffect } from 'react'
import { rememberError } from '@/app/components/ui/ErrorBoundary'

/** Laatste vangnet voor een hele pagina (bv. de login). */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { rememberError(error, 'route') }, [error])
  return (
    <main className="titan" style={{ alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }} role="alert">
      <div className="titan-wash" />
      <div style={{ position: 'relative', maxWidth: 340 }}>
        <h1 className="h1" style={{ marginBottom: 10 }}>Er ging iets mis</h1>
        <p className="sub" style={{ marginBottom: 18 }}>Je data is veilig. Probeer het opnieuw of herlaad de app.</p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={reset}>Opnieuw proberen</button>
          <button className="btn btn-ghost" onClick={() => window.location.reload()}>Herladen</button>
        </div>
      </div>
    </main>
  )
}
