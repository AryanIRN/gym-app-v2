'use client'

import React from 'react'
import dynamic from 'next/dynamic'

// Static imports — used in the workout view (loads on initial render).
import WorkoutForm from '@/app/components/features/workout/WorkoutForm'
import LogList from '@/app/components/features/workout/LogList'
import ScheduledSession from '@/app/components/features/workout/ScheduledSession'
import SessionTimer from '@/app/components/features/workout/SessionTimer'
import GuidedTemplateSession from '@/app/components/features/workout/GuidedTemplateSession'

// Dynamic imports for the profile sub-views.
const ProfileHub = dynamic(() => import('@/app/components/features/profile/ProfileHub'))
const PRDashboard = dynamic(() => import('@/app/components/features/codex/PRDashboard'))
const TemplateManager = dynamic(() => import('@/app/components/features/workout/TemplateManager'))
const Settings = dynamic(() => import('@/app/components/features/settings/Settings'))
const VisitHistory = dynamic(() => import('@/app/components/features/profile/VisitHistory'))
const TitanChat = dynamic(() => import('@/app/components/features/chat/TitanChat'))
const ExerciseCodex = dynamic(() => import('@/app/components/features/codex/ExerciseCodex'))
const MassVisualizer = dynamic(() => import('@/app/components/features/workout/MassVisualizer'))
const WeeklyRecap = dynamic(() => import('@/app/components/features/workout/WeeklyRecap'))
const UnifiedCalendar = dynamic(() => import('@/app/components/views/dashboard/UnifiedCalendar'))
const GlobalLeaderboard = dynamic(() => import('@/app/components/features/profile/GlobalLeaderboard'))
const RoadTo180 = dynamic(() => import('@/app/components/features/workout/RoadTo180'))
const HealthHub = dynamic(() => import('@/app/components/features/profile/HealthHub'))
const ExerciseManager = dynamic(() => import('@/app/components/features/profile/ExerciseManager'))

interface ViewSwitcherProps {
  currentUser: string
  data: any
  onLogout: () => void
}

/** Subview header with a back button — used by all profile sub-pages. */
function SubviewBackBar({ onBack, label = 'Profiel' }: { onBack: () => void; label?: string }) {
  return (
    <button
      onClick={onBack}
      className="flex items-center gap-1.5 text-xs text-neutral-500 hover:text-white transition-colors"
    >
      ← {label}
    </button>
  )
}

export default function ViewSwitcher({ currentUser, data, onLogout }: ViewSwitcherProps) {
  const { currentView, setCurrentView } = data
  const goProfile = () => setCurrentView('profile')

  switch (currentView) {
    // ----- WORKOUT (was 'dashboard') -----
    case 'workout':
    case 'dashboard': // legacy — same view
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <SessionTimer currentUser={currentUser} onSessionEnd={data.triggerRefresh} />
          {!data.activeTemplateSession && (
            <UnifiedCalendar
              selectedDate={data.selectedDate}
              onDateSelect={(d: string) => data.setSelectedDate(d)}
              refreshTrigger={data.refreshTrigger}
              weeklyGoal={data.weeklyGoal}
              currentUser={currentUser}
            />
          )}
          {!data.activeTemplateSession && (
            <ScheduledSession
              currentUser={currentUser}
              selectedDate={data.selectedDate}
              onStart={data.startGuidedSession}
            />
          )}
          {data.activeTemplateSession ? (
            <GuidedTemplateSession
              template={data.activeTemplateSession}
              selectedDate={data.selectedDate}
              currentUser={currentUser}
              onExit={data.exitGuidedSession}
              onLogSaved={data.triggerRefresh}
            />
          ) : (
            <WorkoutForm
              selectedDate={data.selectedDate}
              onSaved={data.triggerRefresh}
              initialLog={data.editingLog}
              onCancelEdit={() => data.setEditingLog(null)}
              currentUser={currentUser}
            />
          )}
          <div className="pt-2">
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

    // ----- PROFILE HUB -----
    case 'profile':
      return (
        <div className="animate-in fade-in slide-in-from-right-2 duration-500">
          <ProfileHub currentUser={currentUser} setCurrentView={setCurrentView} onLogout={onLogout} refreshTrigger={data.refreshTrigger} />
        </div>
      )

    // ----- PROFILE SUB-VIEWS -----
    case 'profile-stats':
      return (
        <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300 pb-20">
          <SubviewBackBar onBack={goProfile} />
          <WeeklyRecap currentUser={currentUser} weeklyGoal={data.weeklyGoal} refreshTrigger={data.refreshTrigger} />
          <MassVisualizer currentUser={currentUser} />
        </div>
      )

    case 'profile-calendar':
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 pb-20">
          <SubviewBackBar onBack={goProfile} />
          <VisitHistory currentUser={currentUser} onDayClick={data.goToDay} />
        </div>
      )

    case 'profile-codex':
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 pb-20">
          <SubviewBackBar onBack={goProfile} />
          <ExerciseCodex
            currentUser={currentUser}
            initialExerciseName={data.focusedExercise}
            onBack={() => data.setFocusedExercise(null)}
          />
        </div>
      )

    case 'profile-prs':
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 pb-20">
          <SubviewBackBar onBack={goProfile} />
          <PRDashboard currentUser={currentUser} onSelectExercise={data.viewExercise} />
        </div>
      )

    case 'profile-templates':
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 pb-20">
          <SubviewBackBar onBack={goProfile} />
          <TemplateManager selectedDate={data.selectedDate} currentUser={currentUser} onStart={data.startGuidedSession} />
        </div>
      )

    case 'profile-exercises':
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 pb-20">
          <SubviewBackBar onBack={goProfile} />
          <ExerciseManager currentUser={currentUser} />
        </div>
      )

    case 'profile-leaderboard':
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 pb-20">
          <SubviewBackBar onBack={goProfile} />
          <GlobalLeaderboard />
        </div>
      )

    case 'profile-health':
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 pb-20">
          <SubviewBackBar onBack={goProfile} />
          <HealthHub />
        </div>
      )

    case 'settings':
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
          <SubviewBackBar onBack={goProfile} />
          <Settings weeklyGoal={data.weeklyGoal} onGoalChange={data.setWeeklyGoal} currentUser={currentUser} triggerRefresh={data.triggerRefresh} />
        </div>
      )

    case 'road-to-180':
      return <RoadTo180 onBack={goProfile} />

    // Legacy aliases — redirect to new profile sub-views
    case 'leaderboard':
      return <GlobalLeaderboard />
    case 'hall-of-fame':
      return <PRDashboard currentUser={currentUser} onSelectExercise={data.viewExercise} />
    case 'codex':
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 pb-20">
          <ExerciseCodex
            currentUser={currentUser}
            initialExerciseName={data.focusedExercise}
            onBack={() => data.setFocusedExercise(null)}
          />
        </div>
      )
    case 'activity':
      return (
        <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300 pb-20">
          <MassVisualizer currentUser={currentUser} />
          <VisitHistory currentUser={currentUser} onDayClick={data.goToDay} />
        </div>
      )
    case 'library':
      return <TemplateManager selectedDate={data.selectedDate} currentUser={currentUser} onStart={data.startGuidedSession} />

    case 'chat':
      if (currentUser !== 'Aryan') {
        return (
          <div className="animate-in fade-in slide-in-from-left-4 duration-500 pt-12">
            <div className="max-w-sm mx-auto bg-neutral-900/50 border border-amber-500/20 rounded-2xl p-8 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-2xl">🔒</div>
              <h3 className="text-base font-black text-white uppercase tracking-wider">AI op slot</h3>
              <p className="text-xs text-neutral-500 leading-relaxed">
                TITAN AI is alleen beschikbaar voor de eigenaar. De chat verbruikt API tokens die geld kosten — daarom afgesloten voor andere gebruikers.
              </p>
            </div>
          </div>
        )
      }
      return <div className="animate-in fade-in slide-in-from-left-4 duration-500"><TitanChat currentUser={currentUser} /></div>

    default:
      return null
  }
}
