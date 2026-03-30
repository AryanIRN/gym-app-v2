'use client'

import React, { useState } from 'react'
import dynamic from 'next/dynamic'

// Core Dashboard Components (Keep static for fast initial load)
import UnifiedCalendar from '@/app/components/views/dashboard/UnifiedCalendar'
import WorkoutForm from '@/app/components/features/workout/WorkoutForm'
import LogList from '@/app/components/features/workout/LogList'
import ScheduledSession from '@/app/components/features/workout/ScheduledSession'

// Dynamic Imports (Loaded only when the view is active to improve Time To Interactive)
const PRDashboard = dynamic(() => import('@/app/components/features/codex/PRDashboard'))
const TemplateManager = dynamic(() => import('@/app/components/features/workout/TemplateManager'))
const Settings = dynamic(() => import('@/app/components/features/settings/Settings'))
const VisitHistory = dynamic(() => import('@/app/components/features/profile/VisitHistory'))
const TitanChat = dynamic(() => import('@/app/components/features/chat/TitanChat'))
const ExerciseCodex = dynamic(() => import('@/app/components/features/codex/ExerciseCodex'))
const MassVisualizer = dynamic(() => import('@/app/components/features/workout/MassVisualizer'))
const GlobalLeaderboard = dynamic(() => import('@/app/components/features/profile/GlobalLeaderboard'))
const FuelTracker = dynamic(() => import('@/app/components/features/fuel/FuelTracker'))
const FuelProfile = dynamic(() => import('@/app/components/features/fuel/profile/FuelProfile').then(mod => mod.FuelProfile))
const RoadTo180 = dynamic(() => import('@/app/components/features/workout/RoadTo180'))
import { Lock } from 'lucide-react' // <--- NIEUWE IMPORT

interface ViewSwitcherProps {
  currentUser: string
  data: any 
}

export default function ViewSwitcher({ currentUser, data }: ViewSwitcherProps) {
  const { currentView } = data
  const [fuelUnlocked, setFuelUnlocked] = useState(false)

  const handleFuelUnlock = () => {
    const pwd = window.prompt("Enter Developer Bypass Code:")
    if (pwd === "titan") {
      setFuelUnlocked(true)
    } else if (pwd !== null) {
      alert("Access Denied")
    }
  }

  switch (currentView) {
    case 'dashboard':
      return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700">
           <UnifiedCalendar 
                selectedDate={data.selectedDate} 
                onDateSelect={data.setSelectedDate} 
                refreshTrigger={data.refreshTrigger} 
                weeklyGoal={data.weeklyGoal} 
                currentUser={currentUser} 
           />
           <ScheduledSession 
                currentUser={currentUser} 
                selectedDate={data.selectedDate} 
                onApply={data.applyTemplate} 
           />
           <WorkoutForm 
                selectedDate={data.selectedDate} 
                onSaved={data.triggerRefresh} 
                initialLog={data.editingLog} 
                onCancelEdit={() => data.setEditingLog(null)} 
                currentUser={currentUser} 
           />
           <div className="pt-4">
             <LogList 
                selectedDate={data.selectedDate} 
                refreshTrigger={data.refreshTrigger} 
                onEdit={data.startEditing} 
                autoEditLogs={data.pendingLogs || undefined} 
                onAutoEditStarted={() => data.setPendingLogs(null)} 
                currentUser={currentUser} 
             />
           </div>
        </div>
      )
    
    case 'activity':
      return (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
             <MassVisualizer currentUser={currentUser} />
             <div className="pt-4 border-t border-white/5">
                <VisitHistory currentUser={currentUser} onDayClick={data.goToDay} />
             </div>
          </div>
      )

    case 'fuel':
        if (fuelUnlocked) {
          return <div className="animate-in fade-in slide-in-from-right-4 duration-500"><FuelTracker currentUser={currentUser} initialDate={data.selectedDate || new Date().toISOString().split('T')[0]} /></div>
        }

        return (
          <div className="animate-in fade-in zoom-in-95 duration-500 px-2">
            {/* DE TACTICAL LOCK SCREEN */}
            <div className="relative min-h-[450px] w-full bg-[#050505] border border-amber-500/20 rounded-[2.5rem] flex flex-col items-center justify-center overflow-hidden shadow-2xl shadow-amber-950/10">
              
              {/* Geometrische achtergrond elementen voor die 'Titan' vibe */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.05),transparent)] pointer-events-none" />
              <div className="absolute top-0 left-0 w-full h-full opacity-[0.02] pointer-events-none" 
                   style={{ backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`, backgroundSize: '30px 30px' }} />

              <div className="relative z-10 flex flex-col items-center text-center p-10 space-y-6">
                {/* Het Slot Icoon met Glow */}
                <div className="relative cursor-pointer" onClick={handleFuelUnlock} title="Developer Login">
                  <div className="absolute inset-0 bg-amber-500 blur-2xl opacity-20 animate-pulse" />
                  <div className="relative w-16 h-16 bg-neutral-900 border border-amber-500/30 rounded-2xl flex items-center justify-center shadow-inner hover:bg-neutral-800 transition-colors">
                    <Lock className="text-amber-500" size={28} />
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-black text-white uppercase tracking-[0.4em]">Access Restricted</h3>
                  <div className="flex items-center justify-center gap-2">
                    <span className="h-px w-8 bg-amber-500/20" />
                    <p className="text-[9px] text-amber-500/60 font-black uppercase tracking-widest">Fuel Intelligence Module</p>
                    <span className="h-px w-8 bg-amber-500/20" />
                  </div>
                </div>

                <p className="text-[10px] text-neutral-500 font-medium leading-relaxed max-w-[220px] uppercase tracking-tighter italic">
                  "System is currently undergoing a core architectural upgrade to enhance tactical nutrient tracking."
                </p>

                {/* Nep Progress Bar voor de sfeer */}
                <div className="w-full max-w-[180px] space-y-2 pt-4">
                  <div className="flex justify-between items-end">
                    <span className="text-[7px] font-black text-neutral-600 uppercase tracking-widest">Construction</span>
                    <span className="text-[7px] font-mono text-amber-500/50">74%</span>
                  </div>
                  <div className="h-1 w-full bg-neutral-900 rounded-full overflow-hidden border border-white/5 p-[1px]">
                    <div className="h-full bg-amber-600/40 rounded-full w-[74%] animate-pulse" />
                  </div>
                </div>
              </div>

              {/* Bottom Badge */}
              <div className="absolute bottom-8 flex items-center gap-2 px-4 py-1.5 bg-neutral-900/50 border border-white/5 rounded-full">
                 <div className="w-1 h-1 bg-amber-500 rounded-full animate-ping" />
                 <span className="text-[7px] font-black text-neutral-500 uppercase tracking-[0.2em]">ETA: Quarter 2, 2026</span>
              </div>
            </div>
          </div>
        )
    
    case 'biometrics':
        return (
           <div className="animate-in fade-in slide-in-from-right-4 duration-500">
              <FuelProfile currentUser={currentUser} onBack={() => data.setCurrentView('dashboard')} onUpdateTargets={data.triggerRefresh} />
           </div>
        )

    case 'road-to-180':
        return <RoadTo180 onBack={() => data.setCurrentView('dashboard')} />

    case 'leaderboard':
        return <GlobalLeaderboard />

    case 'hall-of-fame':
        return <PRDashboard currentUser={currentUser} onSelectExercise={data.viewExercise} />

    case 'codex':
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
            <ExerciseCodex 
              currentUser={currentUser} 
              initialExerciseName={data.focusedExercise}
              onBack={() => data.setFocusedExercise(null)}
            />
          </div>
        )

    case 'chat':
        return <div className="animate-in fade-in slide-in-from-left-4 duration-500"><TitanChat currentUser={currentUser} /></div>

    case 'library':
        return <TemplateManager selectedDate={data.selectedDate} currentUser={currentUser} onApply={data.applyTemplate} />
      
    case 'settings':
       return <Settings weeklyGoal={data.weeklyGoal} onGoalChange={data.setWeeklyGoal} currentUser={currentUser} triggerRefresh={data.triggerRefresh} />

    default:
      return null
  }
}