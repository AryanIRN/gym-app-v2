'use client'
import { THEME } from '@/lib/theme'
import { todayLocal } from '@/lib/date'

// --- HOOKS ---
import { useTitanAuth } from '@/app/hooks/useTitanAuth'
import { useTitanData } from '@/app/hooks/useTitanData'

// --- LAYOUT COMPONENTS ---
import TitanHeader from '@/app/components/layout/TitanHeader'
import TitanBottomNav from '@/app/components/layout/TitanBottomNav'
import ViewSwitcher from '@/app/components/layout/ViewSwitcher'

export default function Home() {
  // 1. Auth Logic (Wie ben ik?)
  const auth = useTitanAuth()
  
  // 2. Data Logic (Wat zie ik?) - We geven auth info mee
  const data = useTitanData(auth.currentUser, auth.supabase)

  // 3. Loading State
  if (auth.loading || !auth.currentUser) return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-2 h-10 bg-primary animate-pulse rounded-full shadow-[0_0_20px_var(--primary)]" />
    </div>
  )

  return (
    <main className={`min-h-screen ${THEME.bg} ${THEME.textMain} pb-32 transition-colors duration-1000`}>
      
      {/* HEADER */}
      <TitanHeader
        currentUser={auth.currentUser}
        currentView={data.currentView}
        setCurrentView={data.setCurrentView}
        selectedDate={data.selectedDate}
        onDateReset={() => data.setSelectedDate(todayLocal())}
        onLogout={auth.logout}
      />

      {/* CONTENT SWITCHER */}
      <div className="max-w-xl mx-auto p-4 space-y-6">
        <ViewSwitcher
            currentUser={auth.currentUser}
            data={data}
            onLogout={auth.logout}
        />
      </div>

      {/* BOTTOM NAV */}
      <TitanBottomNav 
        currentView={data.currentView} 
        setCurrentView={data.setCurrentView} 
        editingLog={data.editingLog}
      />

<div className={`fixed top-0 left-1/2 -translate-x-1/2 w-full h-[500px] blur-[120px] -z-10 pointer-events-none transition-colors duration-1000
  ${data.currentView === 'road-to-180' ? 'bg-orange-600/20' :
    data.currentView === 'profile-prs' ? 'bg-amber-500/15' :
    'bg-primary/5'}`}
/>
    </main>
  )
}