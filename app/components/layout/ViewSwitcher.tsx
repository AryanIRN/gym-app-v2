'use client'

import React from 'react'
import dynamic from 'next/dynamic'

// Core Dashboard Components (Keep static for fast initial load)
import UnifiedCalendar from '@/app/components/views/dashboard/UnifiedCalendar'
import WorkoutForm from '@/app/components/features/workout/WorkoutForm'
import LogList from '@/app/components/features/workout/LogList'
import ScheduledSession from '@/app/components/features/workout/ScheduledSession'
import WeeklyRecap from '@/app/components/features/workout/WeeklyRecap'

// Dynamic Imports (Loaded only when the view is active to improve Time To Interactive)
const PRDashboard = dynamic(() => import('@/app/components/features/codex/PRDashboard'))
const TemplateManager = dynamic(() => import('@/app/components/features/workout/TemplateManager'))
const Settings = dynamic(() => import('@/app/components/features/settings/Settings'))
const VisitHistory = dynamic(() => import('@/app/components/features/profile/VisitHistory'))
const TitanChat = dynamic(() => import('@/app/components/features/chat/TitanChat'))
const ExerciseCodex = dynamic(() => import('@/app/components/features/codex/ExerciseCodex'))
const MassVisualizer = dynamic(() => import('@/app/components/features/workout/MassVisualizer'))
const GlobalLeaderboard = dynamic(() => import('@/app/components/features/profile/GlobalLeaderboard'))
const RoadTo180 = dynamic(() => import('@/app/components/features/workout/RoadTo180'))

interface ViewSwitcherProps {
  currentUser: string
  data: any
}

export default function ViewSwitcher({ currentUser, data }: ViewSwitcherProps) {
  const { currentView } = data

  switch (currentView) {
    case 'dashboard':
      return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-700">
           <WeeklyRecap
                currentUser={currentUser}
                weeklyGoal={data.weeklyGoal}
                refreshTrigger={data.refreshTrigger}
           />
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