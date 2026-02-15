'use client'

// Components
import WorkoutForm from '@/app/components/workout/WorkoutForm'
import LogList from '@/app/components/dashboard/LogList'
import PRDashboard from '@/app/components/codex/PRDashboard'
import TemplateManager from '@/app/components/workout/TemplateManager'
import Settings from '@/app/components/settings/Settings'
import UnifiedCalendar from '@/app/components/dashboard/UnifiedCalendar'
import VisitHistory from '@/app/components/dashboard/VisitHistory'
import TitanChat from '@/app/components/chat/TitanChat'
import WarRoomChat from '@/app/components/chat/WarRoomChat' // Zorg dat dit pad klopt
import ExerciseCodex from '@/app/components/codex/ExerciseCodex'
import MassVisualizer from '@/app/components/workout/MassVisualizer'
import GlobalLeaderboard from '@/app/components/dashboard/GlobalLeaderboard'
import FuelTracker from '@/app/components/fuel/FuelTracker'
import { FuelProfile } from '@/app/components/fuel/FuelProfile'
import RoadTo180 from '@/app/components/workout/RoadTo180'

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
           <UnifiedCalendar 
                selectedDate={data.selectedDate} 
                onDateSelect={data.setSelectedDate} 
                refreshTrigger={data.refreshTrigger} 
                weeklyGoal={data.weeklyGoal} 
                currentUser={currentUser} 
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
    
    case 'warroom':
        return (
          <div className="animate-in fade-in slide-in-from-right-4 duration-500">
            <WarRoomChat currentUser={currentUser} />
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
        return (
          <div className="animate-in fade-in zoom-in-95 duration-500">
            <FuelTracker currentUser={currentUser} initialDate={data.selectedDate} externalRefresh={data.refreshTrigger} />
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

    case 'records':
        return <PRDashboard currentUser={currentUser} />

    case 'codex':
        return <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500"><ExerciseCodex currentUser={currentUser} /></div>

    case 'chat':
        return <div className="animate-in fade-in slide-in-from-left-4 duration-500"><TitanChat currentUser={currentUser} /></div>

    case 'library':
        return <TemplateManager selectedDate={data.selectedDate} currentUser={currentUser} onApply={data.applyTemplate} />
      
    case 'settings':
       return <Settings weeklyGoal={data.weeklyGoal} onGoalChange={data.setWeeklyGoal} currentUser={currentUser} />

    default:
      return null
  }
}