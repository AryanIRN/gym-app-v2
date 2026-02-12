'use client'
import { useState, useEffect } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from 'next/navigation'
import { THEME } from '@/lib/theme'

// --- COMPONENTS ---
import WorkoutForm from '@/app/components/WorkoutForm'
import LogList from '@/app/components/LogList'
import PRDashboard from '@/app/components/PRDashboard'
import TemplateManager from '@/app/components/TemplateManager'
import Settings from '@/app/components/Settings'
import UnifiedCalendar from '@/app/components/UnifiedCalendar'
import VisitHistory from '@/app/components/VisitHistory'
import AISection from '@/app/components/AISection'
import TitanChat from '@/app/components/TitanChat'
import ExerciseCodex from '@/app/components/ExerciseCodex'
import MassVisualizer from '@/app/components/workout/MassVisualizer'
import GlobalLeaderboard from '@/app/components/GlobalLeaderboard'

export default function Home() {
  // --- STATE ---
  const [currentUser, setCurrentUser] = useState<string | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0])
  
  // 'records' is uit de tabs, maar blijft een geldige view state
  const [currentView, setCurrentView] = useState<'dashboard' | 'activity' | 'chat' | 'library' | 'records' | 'codex' | 'settings' | 'leaderboard'>('dashboard')
  
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0)
  const [editingLog, setEditingLog] = useState<any>(null)
  const [pendingLogs, setPendingLogs] = useState<any[] | null>(null)
  const [weeklyGoal, setWeeklyGoal] = useState<number>(4)
  
  const router = useRouter()
  
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  // --- 1. AUTH & USER MAPPING ---
  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const email = user.email?.toLowerCase()
        if (email === 'aryanimanipours@gmail.com') setCurrentUser('Aryan')
        else if (email === 'noaklaassen1404@gmail.com') setCurrentUser('Noa')
        else {
          const generatedName = email?.split('@')[0] || 'Athlete'
          setCurrentUser(generatedName.charAt(0).toUpperCase() + generatedName.slice(1))
        }
      } else {
        router.push('/login')
      }
    }
    getUser()
  }, [supabase, router])

  // --- 2. PREFERENCES ---
  useEffect(() => {
    if (currentUser) {
      const savedGoal = localStorage.getItem(`weeklyGoal_${currentUser}`)
      setWeeklyGoal(savedGoal ? parseInt(savedGoal) : 4)
    }
  }, [currentUser])

  // --- 3. ACTIONS ---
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

  if (!currentUser) return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-2 h-10 bg-blue-600 animate-pulse rounded-full shadow-[0_0_20px_#2563eb]" />
    </div>
  )

  return (
    <main className={`min-h-screen ${THEME.bg} ${THEME.textMain} pb-10`}>
      
      {/* HEADER NAVIGATION */}
      <nav className="sticky top-0 z-50 bg-black/90 backdrop-blur-xl border-b border-white/5 px-4 py-4 space-y-4">
        <div className="flex items-center justify-between max-w-xl mx-auto">
          
          {/* LINKER KANT: Leaderboard & Records */}
          <div className="flex gap-2">
            {/* LEADERBOARD (Beker) */}
            <button 
                onClick={() => setCurrentView('leaderboard')} 
                className={`w-10 h-10 rounded-xl border flex items-center justify-center text-lg active:scale-90 transition-all ${
                    currentView === 'leaderboard' 
                    ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.3)]' 
                    : 'bg-zinc-900 border-white/10 text-zinc-500 hover:text-white'
                }`}
            >
                🏆
            </button>

            {/* HALL OF FAME / RECORDS (Kroon) */}
            <button 
                onClick={() => setCurrentView('records')} 
                className={`w-10 h-10 rounded-xl border flex items-center justify-center text-lg active:scale-90 transition-all ${
                    currentView === 'records' 
                    ? 'bg-purple-500/20 border-purple-500/50 text-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.3)]' 
                    : 'bg-zinc-900 border-white/10 text-zinc-500 hover:text-white'
                }`}
            >
                👑
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-1.5 h-5 bg-blue-600 rounded-full shadow-[0_0_15px_rgba(37,99,235,0.6)]" />
            <h1 className={THEME.heading + " text-xl tracking-[0.2em]"}>TITAN</h1>
          </div>
          
          <button onClick={handleLogout} className="w-10 h-10 rounded-full border border-white/10 flex items-center justify-center text-[10px] font-black uppercase transition-all bg-zinc-900 hover:text-red-500">
            <span className={`transition-colors ${currentUser === 'Aryan' ? 'text-blue-500' : currentUser === 'Noa' ? 'text-purple-500' : 'text-zinc-400'}`}>{currentUser[0]}</span>
          </button>
        </div>
        
        {/* TABS: 'records' is hier verwijderd omdat hij nu boven staat */}
        <div className="flex bg-zinc-900/80 p-1 rounded-xl border border-white/5 justify-between max-w-lg mx-auto overflow-x-auto no-scrollbar gap-1">
          {['dashboard', 'activity', 'chat', 'library', 'codex', 'settings'].map((id) => (
            <button key={id} onClick={() => setCurrentView(id as any)} className={`px-3 py-2 text-[8px] sm:text-[9px] font-black uppercase rounded-lg transition-all tracking-widest whitespace-nowrap ${currentView === id ? 'bg-blue-600 text-white shadow-[0_0_20px_rgba(37,99,235,0.3)]' : 'text-zinc-600 hover:text-zinc-300'}`}>{id}</button>
          ))}
        </div>
      </nav>

      {/* CONTENT AREA */}
      <div className="max-w-xl mx-auto p-4 space-y-6">
        
        {/* --- 1. DASHBOARD (CLEAN & FOCUSED) --- */}
        {currentView === 'dashboard' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700">
            <UnifiedCalendar 
              selectedDate={selectedDate} 
              onDateSelect={setSelectedDate} 
              refreshTrigger={refreshTrigger} 
              weeklyGoal={weeklyGoal} 
              currentUser={currentUser} 
            />

            {/* AI staat hier nog wel, want dat gaat over planning/toekomst */}
            {!editingLog && (
              <AISection selectedDate={selectedDate} currentUser={currentUser} />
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
                <h2 className={THEME.textMuted}>Session Logs</h2>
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

        {/* --- 2. ACTIVITY (PERFORMANCE HUB) --- */}
        {currentView === 'activity' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
             {/* ALLEEN MassVisualizer en VisitHistory */}
             <MassVisualizer currentUser={currentUser} />
             
             <div className="pt-4 border-t border-white/5">
                <VisitHistory 
                    currentUser={currentUser} 
                    onDayClick={(d) => { setSelectedDate(d); setCurrentView('dashboard'); }} 
                />
             </div>
          </div>
        )}

        {/* --- OVERIGE VIEWS --- */}
        {currentView === 'leaderboard' && <GlobalLeaderboard />}
        {currentView === 'records' && <PRDashboard currentUser={currentUser} />} {/* Records View staat hier */}
        
        {currentView === 'codex' && <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500"><ExerciseCodex currentUser={currentUser} /></div>}
        {currentView === 'chat' && <div className="animate-in fade-in slide-in-from-right-4 duration-500"><TitanChat currentUser={currentUser} /></div>}
        {currentView === 'library' && <TemplateManager selectedDate={selectedDate} currentUser={currentUser} onApply={(logs) => { setPendingLogs(logs); triggerRefresh(); setCurrentView('dashboard'); }} />}
        
        {currentView === 'settings' && <Settings weeklyGoal={weeklyGoal} onGoalChange={setWeeklyGoal} currentUser={currentUser} />}
      </div>

      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-full h-[500px] bg-blue-600/5 blur-[120px] -z-10 pointer-events-none" />
    </main>
  )
}