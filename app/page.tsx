'use client'
import { useState, useEffect } from 'react'

// --- HOOKS ---
import { useTitanAuth } from '@/app/hooks/useTitanAuth'
import { useTitanData } from '@/app/hooks/useTitanData'

// --- LAYOUT COMPONENTS ---
import TitanHeader from '@/app/components/layout/TitanHeader'
import TitanBottomNav from '@/app/components/layout/TitanBottomNav'
import ViewSwitcher from '@/app/components/layout/ViewSwitcher'
import ErrorBoundary from '@/app/components/ui/ErrorBoundary'
import GuidedTemplateSession from '@/app/components/features/workout/GuidedTemplateSession'
import WhatsNew from '@/app/components/features/WhatsNew'
import Onboarding from '@/app/components/features/Onboarding'
import ProfileSetup from '@/app/components/features/ProfileSetup'
import WrappedHost from '@/app/components/features/wrapped/WrappedHost'

const GOLD_WASH_VIEWS = new Set(['profile-prs', 'road-to-180'])

export default function Home() {
  // 1. Auth (Wie ben ik?)
  const auth = useTitanAuth()
  // 2. Data / view state (Wat zie ik?)
  const data = useTitanData(auth.currentUser)

  // gate entrance animations on `.go` (added after first paint)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const r = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(r)
  }, [])

  // 3. Ingelogd, maar (nog) niet te achterhalen wie je bent
  if (auth.problem) {
    const offline = auth.problem === 'offline'
    return (
      <div className="titan" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div className="titan-wash" />
        <div className="card" style={{ margin: 20, maxWidth: 360, textAlign: 'center' }}>
          <h1 className="h2">{offline ? 'Geen verbinding' : 'Geen profiel gevonden'}</h1>
          <p className="sub" style={{ marginTop: 8, marginBottom: 18 }}>
            {offline
              ? 'TITAN moet je profiel één keer ophalen. Daarna werkt de app ook offline op dit toestel.'
              : 'Je bent ingelogd, maar dit account heeft geen atleetnaam. Je trainingen zijn niet weg. Log opnieuw in of vraag de beheerder.'}
          </p>
          <button className="btn btn-primary btn-block" onClick={auth.retry}>Opnieuw proberen</button>
          <button className="btn btn-ghost btn-block" style={{ marginTop: 8 }} onClick={auth.logout}>Uitloggen</button>
        </div>
      </div>
    )
  }

  // 4. Loading state
  if (auth.loading || !auth.currentUser) {
    return (
      <div className="titan" style={{ alignItems: 'center', justifyContent: 'center' }} role="status" aria-label="Laden">
        {/* zelfde gloed als in de app: geen sprong (en geen flits) als de app verschijnt */}
        <div className="titan-wash" />
        <div style={{
          width: 8, height: 40, borderRadius: 999,
          background: 'var(--accent)', boxShadow: '0 0 20px var(--accent-glow)',
          animation: 'pulse-dot 1.2s infinite',
        }} />
      </div>
    )
  }

  const goldWash = GOLD_WASH_VIEWS.has(data.currentView)

  return (
    <div className={'titan' + (ready ? ' go' : '')}>
      <div className={'titan-wash' + (goldWash ? ' gold' : '')} />

      <TitanHeader
        currentUser={auth.currentUser}
        onSettings={() => data.setCurrentView('settings')}
        onLogout={auth.logout}
      />

      <main className="scroll" key={data.currentView}>
        <div className="anim-in">
          <ErrorBoundary where={data.currentView} onHome={data.currentView === 'workout' ? undefined : () => data.setCurrentView('workout')}>
            <ViewSwitcher
              currentUser={auth.currentUser}
              data={data}
              onLogout={auth.logout}
            />
          </ErrorBoundary>
        </div>
      </main>

      <TitanBottomNav
        currentView={data.currentView}
        setCurrentView={data.setCurrentView}
        editingLog={data.editingLog}
        friendRequests={data.friendRequests}
      />

      {/* Live guided-session overlay — full-screen, above the shell */}
      {data.session && (
        <ErrorBoundary where="guided-session" overlay onHome={data.exitGuidedSession} homeLabel="Sessie sluiten">
          <GuidedTemplateSession
            key={data.session.key}
            session={data.session}
            openSignal={data.openSignal}
            currentUser={auth.currentUser}
            onExit={data.exitGuidedSession}
            onLogSaved={data.triggerRefresh}
          />
        </ErrorBoundary>
      )}

      {/* "Wat is er nieuw" — verschijnt na een update, of via Instellingen */}
      <WhatsNew />

      {/* Geleide intro voor nieuwe gebruikers (of opnieuw via Instellingen) */}
      <Onboarding />

      {/* Jaaroverzicht (TITAN Wrapped) — opent via de kaart op home of het profiel */}
      <WrappedHost user={auth.currentUser} />

      {/* Korte profiel-setup na de intro */}
      <ProfileSetup currentUser={auth.currentUser} onWeeklyGoal={data.setWeeklyGoal} />
    </div>
  )
}
