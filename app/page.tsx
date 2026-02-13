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
import TitanChat from '@/app/components/TitanChat'
import ExerciseCodex from '@/app/components/ExerciseCodex'
import MassVisualizer from '@/app/components/workout/MassVisualizer'
import GlobalLeaderboard from '@/app/components/GlobalLeaderboard'
import FuelTracker from '@/app/components/FuelTracker'
import { FuelProfile } from '@/app/components/fuel/FuelProfile'
import RoadTo180 from '@/app/components/workout/RoadTo180' 

export default function Home() {
  // --- STATE ---
  const [currentUser, setCurrentUser] = useState<string | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [currentView, setCurrentView] = useState<'dashboard' | 'activity' | 'fuel' | 'chat' | 'library' | 'records' | 'codex' | 'settings' | 'leaderboard' | 'biometrics' | 'road-to-180'>('dashboard')
  
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0)
  const [editingLog, setEditingLog] = useState<any>(null)
  const [pendingLogs, setPendingLogs] = useState<any[] | null>(null)
  
  // DEFAULT GOAL OP 4, MAAR WORDT OVERSCHREVEN DOOR DB
  const [weeklyGoal, setWeeklyGoal] = useState<number>(4)
  
  const router = useRouter()
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  // --- 0. THEME LOADER ---
  useEffect(() => {
    const savedTheme = localStorage.getItem('titan_theme') || 'titan'
    document.documentElement.setAttribute('data-theme', savedTheme)
  }, [])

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

  // --- NIEUW: HAAL WEEKLY GOAL UIT DB ---
  useEffect(() => {
    const fetchUserStats = async () => {
        if (!currentUser) return

        const { data, error } = await supabase
            .from('user_bio') // <--- CHECK OF TABELNAAM KLOPT
            .select('weekly_goal')
            .eq('username', currentUser)
            .single()
        
        if (data && data.weekly_goal) {
            setWeeklyGoal(data.weekly_goal)
        }
    }
    fetchUserStats()
  }, [currentUser, supabase])


  // --- 2. ACTIONS ---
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
      <div className="w-2 h-10 bg-primary animate-pulse rounded-full shadow-[0_0_20px_var(--primary)]" />
    </div>
  )

  return (
    <main className={`min-h-screen ${THEME.bg} ${THEME.textMain} pb-32 transition-colors duration-1000`}>
      
      {/* --- TOP HEADER --- */}
      <header className="sticky top-0 z-40 bg-black/90 backdrop-blur-md border-b border-white/5 px-4 pb-3 pt-12 md:pt-4 shadow-lg" 
              style={{ paddingTop: 'max(3rem, env(safe-area-inset-top))' }}>
        
        <div className="flex items-center justify-between max-w-xl mx-auto relative h-10">
          
          {/* LINKERKANT: SPECIALE MODES */}
          <div className="flex gap-2 relative z-10">
            <button onClick={() => setCurrentView('fuel')} className={`w-9 h-9 rounded-lg border flex items-center justify-center text-base active:scale-90 transition-all ${currentView === 'fuel' ? 'bg-orange-500/20 border-orange-500/50 text-orange-500' : 'bg-zinc-900 border-white/10 text-zinc-500'}`}>🍱</button>
            <button onClick={() => setCurrentView('leaderboard')} className={`w-9 h-9 rounded-lg border flex items-center justify-center text-base active:scale-90 transition-all ${currentView === 'leaderboard' ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-500' : 'bg-zinc-900 border-white/10 text-zinc-500'}`}>🏆</button>
            
            {/* ARYAN SHORTCUT */}
            {currentUser === 'Aryan' && (
               <button onClick={() => setCurrentView('road-to-180')} className={`w-9 h-9 rounded-lg border flex items-center justify-center text-base active:scale-90 transition-all ${currentView === 'road-to-180' ? 'bg-orange-600 border-orange-400 text-white shadow-[0_0_15px_rgba(234,88,12,0.5)]' : 'bg-zinc-900 border-white/10 text-zinc-500 hover:text-orange-500'}`}>⚔️</button>
            )}
          </div>

          {/* TITEL (CENTER) */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none">
            <div className={`w-1.5 h-4 rounded-full shadow-[0_0_15px_rgba(var(--primary),0.6)] transition-colors duration-1000 ${currentView === 'road-to-180' ? 'bg-orange-600' : 'bg-primary'}`} />
            <h1 className={THEME.heading + " text-lg tracking-[0.2em]"}>TITAN</h1>
          </div>
          
          {/* RECHTERKANT: USER PROFILE */}
          <div className="relative z-10">
            <button 
              onClick={() => setIsProfileOpen(!isProfileOpen)} 
              className={`w-9 h-9 rounded-full border flex items-center justify-center text-[10px] font-black uppercase transition-all ${isProfileOpen ? 'bg-primary text-white border-primary shadow-[0_0_15px_var(--primary)]' : 'bg-zinc-900 border-white/10 text-zinc-400'}`}
            >
                {currentUser[0]}
            </button>

            {isProfileOpen && (
                <>
                    <div className="fixed inset-0 z-30" onClick={() => setIsProfileOpen(false)} />
                    <div className="absolute right-0 top-11 w-56 bg-zinc-900 border border-white/10 rounded-xl shadow-2xl z-40 p-1 animate-in fade-in slide-in-from-top-2">
                        <div className="px-3 py-2 border-b border-white/5 mb-1">
                            <p className="text-[10px] text-zinc-500 uppercase tracking-widest">Athlete Profile</p>
                            <p className="text-sm font-bold text-white">{currentUser}</p>
                        </div>
                        
                        <button onClick={() => { setCurrentView('biometrics'); setIsProfileOpen(false); }} className="w-full text-left px-3 py-3 text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/5 rounded-lg flex items-center gap-3 mb-1">
                            <span className="text-base">📊</span> Gegevens & Goals
                        </button>

                        <button onClick={() => { setCurrentView('settings'); setIsProfileOpen(false); }} className="w-full text-left px-3 py-3 text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/5 rounded-lg flex items-center gap-3 mb-1">
                            <span className="text-base">⚙️</span> App Settings
                        </button>

                        <button onClick={handleLogout} className="w-full text-left px-3 py-3 text-xs font-bold text-red-500 hover:bg-red-500/10 rounded-lg flex items-center gap-3">
                            <span className="text-base">🚪</span> Log Out
                        </button>
                    </div>
                </>
            )}
          </div>
        </div>
      </header>

      {/* --- CONTENT AREA --- */}
      <div className="max-w-xl mx-auto p-4 space-y-6">
        {currentView === 'dashboard' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700">
            <UnifiedCalendar selectedDate={selectedDate} onDateSelect={setSelectedDate} refreshTrigger={refreshTrigger} weeklyGoal={weeklyGoal} currentUser={currentUser} />
            <WorkoutForm selectedDate={selectedDate} onSaved={triggerRefresh} initialLog={editingLog} onCancelEdit={() => setEditingLog(null)} currentUser={currentUser} />
            <div className="pt-4">
              <LogList selectedDate={selectedDate} refreshTrigger={refreshTrigger} onEdit={setEditingLog} autoEditLogs={pendingLogs || undefined} onAutoEditStarted={() => setPendingLogs(null)} currentUser={currentUser} />
            </div>
          </div>
        )}

        {currentView === 'activity' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
             <MassVisualizer currentUser={currentUser} />
             <div className="pt-4 border-t border-white/5"><VisitHistory currentUser={currentUser} onDayClick={(d) => { setSelectedDate(d); setCurrentView('dashboard'); }} /></div>
          </div>
        )}

        {currentView === 'fuel' && (
          <div className="animate-in fade-in zoom-in-95 duration-500">
            <FuelTracker currentUser={currentUser} initialDate={selectedDate} externalRefresh={refreshTrigger} />
          </div>
        )}

        {currentView === 'biometrics' && (
           <div className="animate-in fade-in slide-in-from-right-4 duration-500">
              <FuelProfile currentUser={currentUser} onBack={() => setCurrentView('dashboard')} onUpdateTargets={() => setRefreshTrigger(p => p + 1)} />
           </div>
        )}

        {currentView === 'road-to-180' && (
           <RoadTo180 onBack={() => setCurrentView('dashboard')} />
        )}

        {currentView === 'leaderboard' && <GlobalLeaderboard />}
        {currentView === 'records' && <PRDashboard currentUser={currentUser} />}
        {currentView === 'codex' && <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500"><ExerciseCodex currentUser={currentUser} /></div>}
        {currentView === 'chat' && <div className="animate-in fade-in slide-in-from-right-4 duration-500"><TitanChat currentUser={currentUser} /></div>}
        {currentView === 'library' && <TemplateManager selectedDate={selectedDate} currentUser={currentUser} onApply={(logs) => { setPendingLogs(logs); triggerRefresh(); setCurrentView('dashboard'); }} />}
        {currentView === 'settings' && <Settings weeklyGoal={weeklyGoal} onGoalChange={setWeeklyGoal} currentUser={currentUser} />}
      </div>

      {/* --- BOTTOM NAVIGATION BAR --- */}
      <nav className="fixed bottom-0 left-0 w-full z-50 bg-black/90 backdrop-blur-xl border-t border-white/10 pb-5 pt-3 px-6 shadow-2xl safe-area-pb">
        <div className="max-w-lg mx-auto flex justify-between items-center">
          
          {/* LINKER KANT */}
          <NavButton active={currentView === 'chat'} onClick={() => setCurrentView('chat')} icon="💬" label="AI" />
          <NavButton active={currentView === 'activity'} onClick={() => setCurrentView('activity')} icon="📈" label="STATS" />
          
          {/* HOME KNOP IN HET MIDDEN */}
          <button 
            onClick={() => setCurrentView('dashboard')}
            className={`-mt-8 w-14 h-14 rounded-full flex items-center justify-center text-xl shadow-[0_0_20px_rgba(0,0,0,0.5)] border-4 border-black transition-all ${
                currentView === 'dashboard' ? 'bg-primary text-white scale-110 shadow-[0_0_25px_var(--primary)]' : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            🏠
          </button>

          {/* RECHTER KANT */}
          <NavButton active={currentView === 'library'} onClick={() => setCurrentView('library')} icon="📚" label="TEMPLATES" />
          <NavButton active={currentView === 'codex'} onClick={() => setCurrentView('codex')} icon="📖" label="DEX" />
        </div>
      </nav>

      {/* DYNAMISCHE ACHTERGROND GLOW */}
      <div className={`fixed top-0 left-1/2 -translate-x-1/2 w-full h-[500px] blur-[120px] -z-10 pointer-events-none transition-colors duration-1000 
        ${currentView === 'fuel' ? 'bg-orange-500/10' : 
          currentView === 'road-to-180' ? 'bg-orange-600/20' : 
          'bg-primary/5'}`} 
      />
    </main>
  )
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: string, label: string }) {
    return (
        <button 
            onClick={onClick} 
            className={`flex flex-col items-center gap-1 transition-all w-10 ${active ? 'text-primary' : 'text-zinc-600 hover:text-zinc-400'}`}
        >
            <span className={`text-xl ${active ? 'scale-110 drop-shadow-[0_0_8px_rgba(var(--primary),0.5)]' : ''}`}>{icon}</span>
            <span className="text-[9px] font-black uppercase tracking-wider whitespace-nowrap">{label}</span>
        </button>
    )
}