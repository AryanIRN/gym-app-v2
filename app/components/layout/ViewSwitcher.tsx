'use client'

import React, { useState } from 'react'
import dynamic from 'next/dynamic'
import { SubBack, Icon, ScreenTitle } from '@/app/components/ui/titan'
import type { useTitanData } from '@/app/hooks/useTitanData'

// Static imports — used in the workout view (loads on initial render).
import WorkoutForm from '@/app/components/features/workout/WorkoutForm'
import LogList from '@/app/components/features/workout/LogList'
import ScheduledSession from '@/app/components/features/workout/ScheduledSession'
import CardioCard from '@/app/components/features/workout/CardioCard'
import UnifiedCalendar from '@/app/components/views/dashboard/UnifiedCalendar'
import TodayCard from '@/app/components/views/dashboard/TodayCard'
import WrappedBanner from '@/app/components/features/wrapped/WrappedBanner'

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
const GlobalLeaderboard = dynamic(() => import('@/app/components/features/profile/GlobalLeaderboard'))
const RoadTo180 = dynamic(() => import('@/app/components/features/workout/RoadTo180'))
const ExerciseManager = dynamic(() => import('@/app/components/features/profile/ExerciseManager'))
const BadgeGallery = dynamic(() => import('@/app/components/features/profile/BadgeGallery'))
const Friends = dynamic(() => import('@/app/components/features/profile/Friends'))
const ActivityFeed = dynamic(() => import('@/app/components/features/profile/ActivityFeed'))
const ExportScreen = dynamic(() => import('@/app/components/features/settings/ExportScreen'))
const FriendProfile = dynamic(() => import('@/app/components/features/profile/FriendProfile'))
const BodyWeight = dynamic(() => import('@/app/components/features/profile/BodyWeight'))
const MuscleMap = dynamic(() => import('@/app/components/features/profile/MuscleMap'))

interface ViewSwitcherProps {
  currentUser: string
  data: ReturnType<typeof useTitanData>
  onLogout: () => void
}

function todayLabel(): string {
  return new Date().toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })
}

function timeGreeting(): string {
  const h = new Date().getHours()
  return h < 12 ? 'Goedemorgen' : h < 18 ? 'Goedemiddag' : 'Goedenavond'
}

/**
 * Home hub. Per day you pick how you work: plan/start a structured session, or
 * log freehand. The choice is a segmented toggle (persisted), so the screen
 * shows only the relevant tool instead of stacking both.
 */
function WorkoutHub({ currentUser, data }: { currentUser: string; data: ReturnType<typeof useTitanData> }) {
  const [mode, setMode] = useState<'session' | 'manual'>(() => {
    if (typeof window === 'undefined') return 'session'
    return localStorage.getItem('titan_log_mode') === 'manual' ? 'manual' : 'session'
  })
  const choose = (m: 'session' | 'manual') => {
    setMode(m)
    if (typeof window !== 'undefined') localStorage.setItem('titan_log_mode', m)
  }
  // Editing an existing log always uses the manual form.
  const showForm = mode === 'manual' || !!data.editingLog

  return (
    <div className="page stack">
      <div className="anim-up" style={{ padding: '4px 4px 2px' }}>
        <p className="eyebrow" style={{ marginBottom: 6 }}>{todayLabel()}</p>
        <h1 className="h1">{timeGreeting()}, {currentUser}</h1>
      </div>

      <UnifiedCalendar
        selectedDate={data.selectedDate}
        onDateSelect={(d: string) => data.setSelectedDate(d)}
        refreshTrigger={data.refreshTrigger}
        weeklyGoal={data.weeklyGoal}
        currentUser={currentUser}
      />

      {/* per-day choice: follow a planned session vs. log freely */}
      <div className="seg seg-icons anim-up" role="tablist" aria-label="Manier van loggen">
        <button role="tab" aria-selected={!showForm} className={!showForm ? 'on' : ''} onClick={() => choose('session')}>
          <Icon name="calendar" size={14} /> Met schema
        </button>
        <button role="tab" aria-selected={showForm} className={showForm ? 'on' : ''} onClick={() => choose('manual')}>
          <Icon name="pen" size={14} /> Zelf loggen
        </button>
      </div>

      {showForm ? (
        <WorkoutForm
          selectedDate={data.selectedDate}
          onSaved={data.triggerRefresh}
          initialLog={data.editingLog}
          onCancelEdit={() => data.setEditingLog(null)}
          currentUser={currentUser}
        />
      ) : (
        <ScheduledSession
          currentUser={currentUser}
          selectedDate={data.selectedDate}
          refreshTrigger={data.refreshTrigger}
          running={!!data.session}
          onResume={data.resumeSession}
          onStart={data.startGuidedSession}
        />
      )}

      <LogList
        selectedDate={data.selectedDate}
        refreshTrigger={data.refreshTrigger}
        onEdit={data.startEditing}
        autoEditLogs={!!data.pendingLogs}
        onAutoEditStarted={() => data.setPendingLogs(null)}
        currentUser={currentUser}
      />

      <TodayCard
        currentUser={currentUser}
        selectedDate={data.selectedDate}
        weeklyGoal={data.weeklyGoal}
        refreshTrigger={data.refreshTrigger}
        onSessionEnd={data.triggerRefresh}
        onOpenWeek={() => data.setCurrentView('profile-stats')}
      />

      {/* key remounts the card per day, so its state never leaks across dates */}
      <CardioCard key={data.selectedDate} currentUser={currentUser} selectedDate={data.selectedDate} />

      <WrappedBanner />
    </div>
  )
}

export default function ViewSwitcher({ currentUser, data, onLogout }: ViewSwitcherProps) {
  const { currentView, setCurrentView } = data
  const goProfile = () => setCurrentView('profile')

  switch (currentView) {
    // ----- WORKOUT (home hub) -----
    case 'workout':
    case 'dashboard': // legacy — same view
      return <WorkoutHub currentUser={currentUser} data={data} />


    // ----- PROFILE HUB ----- (owns its own .page)
    case 'profile':
      return (
        <ProfileHub currentUser={currentUser} setCurrentView={setCurrentView} onLogout={onLogout} refreshTrigger={data.refreshTrigger} />
      )

    // ----- PROFILE SUB-VIEWS -----
    case 'profile-stats':
      return (
        <div className="page stack">
          <SubBack onBack={data.closeStats} />
          <ScreenTitle eyebrow="Overzicht" title="Jouw week" />
          <WeeklyRecap currentUser={currentUser} weeklyGoal={data.weeklyGoal} refreshTrigger={data.refreshTrigger} />
          <MassVisualizer currentUser={currentUser} />
        </div>
      )

    case 'profile-calendar':
      return <VisitHistory currentUser={currentUser} onDayClick={data.goToDay} onBack={goProfile} />

    case 'profile-codex':
      return (
        <ExerciseCodex
          currentUser={currentUser}
          initialExerciseName={data.focusedExercise}
          onBack={goProfile}
        />
      )

    case 'profile-prs':
      return <PRDashboard currentUser={currentUser} onSelectExercise={data.viewExercise} onBack={goProfile} />

    case 'profile-badges':
      return <BadgeGallery currentUser={currentUser} onBack={goProfile} />

    case 'profile-muscles':
      return <MuscleMap currentUser={currentUser} onBack={goProfile} />

    case 'profile-weight':
      return <BodyWeight currentUser={currentUser} onBack={goProfile} />

    case 'profile-export':
      return <ExportScreen currentUser={currentUser} onBack={goProfile} />

    case 'profile-feed':
      return <ActivityFeed currentUser={currentUser} onViewFriend={data.viewFriend} onBack={goProfile} />

    case 'profile-friends':
      return <Friends currentUser={currentUser} onViewFriend={data.viewFriend} onBack={goProfile} />

    case 'friend-profile':
      return data.focusedFriend
        ? <FriendProfile username={data.focusedFriend} onBack={() => setCurrentView('profile-friends')} />
        : <Friends currentUser={currentUser} onViewFriend={data.viewFriend} onBack={goProfile} />

    case 'profile-templates':
      return <TemplateManager selectedDate={data.selectedDate} currentUser={currentUser} onStart={data.startGuidedSession} onBack={goProfile} />

    case 'profile-exercises':
      return <ExerciseManager currentUser={currentUser} onBack={goProfile} />

    case 'profile-leaderboard':
      return <GlobalLeaderboard onBack={goProfile} currentUser={currentUser} />

    case 'settings':
      return <Settings weeklyGoal={data.weeklyGoal} onGoalChange={data.setWeeklyGoal} currentUser={currentUser} triggerRefresh={data.triggerRefresh} onBack={goProfile} onOpenExport={() => setCurrentView('profile-export')} />

    case 'road-to-180':
      return <RoadTo180 currentUser={currentUser} onBack={goProfile} />

    // ----- AI CHAT ----- (open voor iedereen; daglimiet zit server-side in /api/chat)
    case 'chat':
      return <TitanChat currentUser={currentUser} />

    // ----- Legacy aliases -----
    case 'leaderboard':
      return <GlobalLeaderboard onBack={goProfile} currentUser={currentUser} />
    case 'hall-of-fame':
      return <PRDashboard currentUser={currentUser} onSelectExercise={data.viewExercise} onBack={goProfile} />
    case 'codex':
      return <ExerciseCodex currentUser={currentUser} initialExerciseName={data.focusedExercise} onBack={goProfile} />
    case 'library':
      return <TemplateManager selectedDate={data.selectedDate} currentUser={currentUser} onStart={data.startGuidedSession} onBack={goProfile} />

    default:
      return null
  }
}
