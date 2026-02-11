'use client'
import { useState, useEffect } from 'react'
import { createBrowserClient } from '@supabase/ssr' // Nieuwe standaard
import { useRouter } from 'next/navigation'
import { THEME } from '@/lib/theme'

// Imports van je componenten
import WorkoutForm from '@/app/components/WorkoutForm'
import LogList from '@/app/components/LogList'
import MuscleHeatmap from '@/app/components/MuscleHeatmap'
import PRDashboard from '@/app/components/PRDashboard'
import TemplateManager from '@/app/components/TemplateManager'
import Settings from '@/app/components/Settings'
import UnifiedCalendar from '@/app/components/UnifiedCalendar'
import VisitHistory from '@/app/components/VisitHistory'
import AISection from '@/app/components/AISection'
import TitanChat from '@/app/components/TitanChat'
import TitanDuel from '@/app/components/workout/TitanDuel'
import ExerciseCodex from '@/app/components/ExerciseCodex'
import MassVisualizer from '@/app/components/workout/MassVisualizer'

export default function Home() {
  const [currentUser, setCurrentUser] = useState<string | null>(null)
  const [showDuel, setShowDuel] = useState(false)
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [currentView, setCurrentView] = useState<'dashboard' | 'activity' | 'chat' | 'library' | 'records' | 'codex' | 'settings'>('dashboard')
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0)
  const [editingLog, setEditingLog] = useState<any>(null)
  const [pendingLogs, setPendingLogs] = useState<any[] | null>(null)
  const [weeklyGoal, setWeeklyGoal] = useState<number>(4)
  
  const router = useRouter()
  
  // Initialiseer de nieuwe Supabase Client voor Browser gebruik
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  // 1. Authentificatie Check & User Mapping
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const email = user.email?.toLowerCase()
        
        // --- VUL HIER JE ECHTE EMAILS IN ---
        if (email === 'aryanimanipours@gmail.com') {
          setCurrentUser('Aryan')
        } else if (email === 'noaklaassen1404@gmail.com') {
          setCurrentUser('Noa')
        } else {
          setCurrentUser('Guest')
        }
      }
    }
    getUser()
  }, [supabase])

  // 2. Wekelijks doel laden op basis van de herkende user
  useEffect(() => {
    if (currentUser) {
      const savedGoal = localStorage.getItem(`weeklyGoal_${currentUser}`)
      setWeeklyGoal(savedGoal ? parseInt(savedGoal) : 4)
    }
  }, [currentUser])

  // 3. Log Out Functie
  const handleLogout = async () => {
    if(confirm("Uitloggen uit TITAN CORE?")) {
      await supabase.auth.signOut()
      router.refresh()
      router.push('/login')
    }
  }

  const triggerRefresh = () => {
    setRefreshTrigger(p => p + 1)
    setEditingLog(null)
  }

  // Loading state terwijl we de user ophalen
  if (!currentUser) return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-2 h-10 bg-blue-600 animate-pulse rounded-full shadow-[0_0_20px_#2563eb]" />
    </div>
  )

  return (
    <main className={`min-h-screen ${THEME.bg} ${THEME.textMain} pb-10`}>
      
      {/* HEADER UNIT */}
      <nav className="sticky top-0 z-50 bg-black/90 backdrop-blur-xl border-b border-white/5 px-4 py-4 space-y-4">
        <div className="flex items-center justify-between max-w-xl mx-auto">
          
          <button 
            onClick={() => setShowDuel(true)}
            className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-lg active:scale-90 transition-all hover:bg-amber-500/20"
          >
            ⚔️
          </button>

          <div className="flex items-center gap-2">
            <div className="w-1.5 h-5 bg-blue-600 rounded-full shadow-[0_0_15px_rgba(37,99,235,0.6)]" />
            <h1 className={THEME.heading + " text-xl tracking-[0.2em]"}>TITAN</h1>
          </div>
          
          <button onClick={handleLogout} className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center text-[10px] font-black uppercase transition-all bg-zinc-900 group">
            <span className={`transition-colors ${currentUser === 'Aryan' ? 'text-blue-500' : 'text-purple-500'}`}>
              {currentUser[0]}
            </span>
          </button>
        </div>
        
        <div className="flex bg-zinc-900/80 p-1 rounded-xl border border-white/5 justify-between max-w-lg mx-auto overflow-x-auto no-scrollbar gap-1">
          {['dashboard', 'activity', 'chat', 'library', 'records', 'codex', 'settings'].map((id) => (
            <button 
              key={id} 
              onClick={() => setCurrentView(id as any)} 
              className={`px-3 py-2 text-[8px] sm:text-[9px] font-black uppercase rounded-lg transition-all tracking-widest whitespace-nowrap ${
                currentView === id ? 'bg-blue-600 text-white shadow-[0_0_20px_rgba(37,99,235,0.3)]' : 'text-zinc-600 hover:text-zinc-300'
              }`}
            >
              {id}
            </button>
          ))}
        </div>
      </nav>

      {showDuel && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 backdrop-blur-md p-4 animate-in fade-in duration-200" onClick={() => setShowDuel(false)}>
          <div className="max-w-sm w-full" onClick={e => e.stopPropagation()}>
            <TitanDuel currentUser={currentUser} onClose={() => setShowDuel(false)} />
          </div>
        </div>
      )}

      <div className="max-w-xl mx-auto p-4 space-y-6">
        
        {currentView === 'dashboard' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700">
            <UnifiedCalendar 
              selectedDate={selectedDate} 
              onDateSelect={setSelectedDate} 
              refreshTrigger={refreshTrigger} 
              weeklyGoal={weeklyGoal} 
              currentUser={currentUser} 
            />

            <MassVisualizer currentUser={currentUser} />

            {!editingLog && (
              <>
                <MuscleHeatmap selectedDate={selectedDate} currentUser={currentUser} />
                <AISection selectedDate={selectedDate} currentUser={currentUser} />
              </>
            )}

            <WorkoutForm 
              selectedDate={selectedDate} 
              onSaved={triggerRefresh} 
              initialLog={editingLog} 
              onCancelEdit={() => setEditingLog(null)} 
              currentUser={currentUser} 
            />

            <div className="pt-4">
              <div className="flex items-center gap-4 mb-4">
                <div className="h-px flex-1 bg-white/5" />
                <h2 className={THEME.textMuted}>Session Logs ({currentUser})</h2>
                <div className="h-px flex-1 bg-white/5" />
              </div>
              <LogList 
                selectedDate={selectedDate} 
                refreshTrigger={refreshTrigger} 
                onEdit={setEditingLog} 
                autoEditLogs={pendingLogs || undefined} 
                onAutoEditStarted={() => setPendingLogs(null)} 
                currentUser={currentUser} 
              />
            </div>
          </div>
        )}

        {currentView === 'codex' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
            <ExerciseCodex currentUser={currentUser} />
          </div>
        )}

        {currentView === 'activity' && <VisitHistory currentUser={currentUser} onDayClick={(d) => { setSelectedDate(d); setCurrentView('dashboard'); }} />}
        
        {currentView === 'chat' && (
          <div className="animate-in fade-in slide-in-from-right-4 duration-500">
            <TitanChat currentUser={currentUser} />
          </div>
        )}
        
        {currentView === 'library' && (
          <TemplateManager 
            selectedDate={selectedDate} 
            currentUser={currentUser} 
            onApply={(logs) => { setPendingLogs(logs); triggerRefresh(); setCurrentView('dashboard'); }} 
          />
        )}

        {currentView === 'records' && <PRDashboard currentUser={currentUser} />}
        
        {currentView === 'settings' && (
          <Settings 
            weeklyGoal={weeklyGoal} 
            onGoalChange={setWeeklyGoal} 
            currentUser={currentUser} 
          />
        )}
      </div>

      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-full h-[500px] bg-blue-600/5 blur-[120px] -z-10 pointer-events-none" />
    </main>
  )
}