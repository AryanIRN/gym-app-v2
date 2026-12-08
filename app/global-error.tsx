'use client'

/**
 * Als zelfs de basis-layout crasht. Bewust zonder app-CSS of -componenten:
 * dit moet altijd kunnen renderen.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="nl">
      <body style={{ margin: 0, minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0B0B0D', color: '#F5F5F6', fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: 24 }}>
        <main role="alert">
          <h1 style={{ fontSize: 24, margin: '0 0 10px' }}>TITAN liep vast</h1>
          <p style={{ color: '#A6A6AE', margin: '0 0 18px' }}>Je data is veilig. Herlaad de app om verder te gaan.</p>
          <button onClick={() => { reset(); window.location.reload() }} style={{ background: '#3D6AEB', color: '#fff', border: 0, borderRadius: 999, padding: '12px 22px', fontSize: 15, fontWeight: 600 }}>
            Herladen
          </button>
        </main>
      </body>
    </html>
  )
}
