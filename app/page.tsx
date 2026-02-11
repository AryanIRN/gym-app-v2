'use client'
import { useState, useEffect } from 'react'
import { THEME } from '@/lib/theme'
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

export default function Home() {
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0])
  const [currentView, setCurrentView] = useState<'dashboard' | 'activity' | 'chat' | 'library' | 'records' | 'settings'>('dashboard')
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0)
  
  // STATE VOOR HET BEWERKEN
  const [editingLog, setEditingLog] = useState<any>(null)
  
  const [pendingLogs, setPendingLogs] = useState<any[] | null>(null)
  const [weeklyGoal, setWeeklyGoal] = useState<number>(4)

  useEffect(() => {
    const saved = localStorage.getItem('weeklyGoal')
    if (saved) setWeeklyGoal(parseInt(saved))
  }, [])

  // --- DE FIX: SCROLL NAAR BOVEN BIJ TAB WISSEL ---
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [currentView])
  // ------------------------------------------------

  const triggerRefresh = () => {
    setRefreshTrigger(p => p + 1)
    setEditingLog(null) // Stop edit modus na opslaan
  }

  const navItems = [
    { id: 'dashboard', label: 'DASHBOARD' },
    { id: 'activity',  label: 'ACTIVITY' },
    { id: 'chat',      label: 'CHAT' },
    { id: 'library',   label: 'LIBRARY' },
    { id: 'records',   label: 'RECORDS' },
    { id: 'settings',  label: 'SETTINGS' }
  ]

  return (
    <main className={`min-h-screen ${THEME.bg} ${THEME.textMain} pb-10`}>
      {/* HEADER */}
      <nav className="sticky top-0 z-50 bg-black/80 backdrop-blur-xl border-b border-white/5 px-4 py-4 space-y-4">
        <div className="flex items-center gap-2 justify-center">
          <div className="w-1.5 h-5 bg-blue-600 rounded-full shadow-[0_0_15px_rgba(37,99,235,0.6)]" />
          <h1 className={THEME.heading + " text-xl tracking-[0.2em]"}>TITAN</h1>
        </div>
        
        <div className="flex bg-zinc-900/80 p-1 rounded-xl border border-white/5 justify-between max-w-lg mx-auto overflow-x-auto no-scrollbar gap-1">
          {navItems.map((v) => (
            <button 
              key={v.id} 
              onClick={() => setCurrentView(v.id as any)} 
              className={`px-3 py-2 text-[8px] sm:text-[9px] font-black uppercase rounded-lg transition-all tracking-widest whitespace-nowrap ${
                currentView === v.id 
                  ? 'bg-blue-600 text-white shadow-[0_0_20px_rgba(37,99,235,0.3)]' 
                  : 'text-zinc-600 hover:text-zinc-300'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </nav>

      <div className="max-w-xl mx-auto p-4 space-y-6">
        
        {currentView === 'dashboard' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700">
            <UnifiedCalendar 
              selectedDate={selectedDate} 
              onDateSelect={(date: string) => setSelectedDate(date)} 
              refreshTrigger={refreshTrigger}
              weeklyGoal={weeklyGoal}
            />

            {/* Heatmap & AI verbergen tijdens editen voor focus */}
            {!editingLog && (
              <>
                <MuscleHeatmap selectedDate={selectedDate} />
                <AISection selectedDate={selectedDate} />
              </>
            )}

            {/* FORMULIER MET EDIT MODUS */}
            <WorkoutForm 
              selectedDate={selectedDate} 
              onSaved={triggerRefresh} 
              initialLog={editingLog} 
              onCancelEdit={() => setEditingLog(null)}
            />
            
            <div className="pt-4">
              <div className="flex items-center gap-4 mb-4">
                <div className="h-px flex-1 bg-white/5" />
                <h2 className={THEME.textMuted}>Session Logs</h2>
                <div className="h-px flex-1 bg-white/5" />
              </div>
              
              {/* LIJST MET EDIT CALLBACK */}
              <LogList 
                selectedDate={selectedDate} 
                refreshTrigger={refreshTrigger} 
                onEdit={(log: any) => setEditingLog(log)} 
                autoEditLogs={pendingLogs || undefined} 
                onAutoEditStarted={() => setPendingLogs(null)} 
              />
            </div>
          </div>
        )}

        {currentView === 'activity' && (
          <VisitHistory onDayClick={(date: string) => { 
            setSelectedDate(date); 
            setCurrentView('dashboard'); 
          }} />
        )}

        {currentView === 'chat' && (
          <div className="animate-in fade-in slide-in-from-right-4 duration-500">
            <div className="text-center mb-6 space-y-1">
              <h2 className={THEME.heading + " text-2xl"}>Titan <span className="text-blue-500">Command</span></h2>
              <p className={THEME.textMuted}>Deep Data Analysis & Coaching</p>
            </div>
            <TitanChat />
          </div>
        )}

        {currentView === 'library' && (
          <TemplateManager 
            selectedDate={selectedDate} 
            onApply={(logs: any[]) => { 
              setPendingLogs(logs); 
              triggerRefresh(); 
              setCurrentView('dashboard'); 
            }} 
          />
        )}

        {currentView === 'records' && (
          <div className="animate-in fade-in zoom-in-95 duration-500">
            <PRDashboard />
          </div>
        )}
        
        {currentView === 'settings' && (
          <div className="animate-in fade-in duration-500">
            <Settings weeklyGoal={weeklyGoal} onGoalChange={(val: number) => setWeeklyGoal(val)} />
          </div>
        )}
      </div>
      
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-full h-[500px] bg-blue-600/5 blur-[120px] -z-10 pointer-events-none" />
    </main>
  )
}