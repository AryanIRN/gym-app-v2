'use client'
import { MessageSquare, Dumbbell, User, PenLine } from 'lucide-react'

interface NavProps {
  currentView: string
  setCurrentView: (view: any) => void
  editingLog?: any
}

/**
 * Profile-area views all live under one nav button — these are the routes
 * that should highlight the Profile tab as active.
 */
const PROFILE_VIEWS = new Set([
  'profile',
  'profile-stats',
  'profile-calendar',
  'profile-codex',
  'profile-prs',
  'profile-templates',
  'profile-leaderboard',
  'profile-health',
  'settings',
  'road-to-180',
])

const WORKOUT_VIEWS = new Set(['workout', 'dashboard'])

export default function TitanBottomNav({ currentView, setCurrentView, editingLog }: NavProps) {
  const isWorkout = WORKOUT_VIEWS.has(currentView)
  const isProfile = PROFILE_VIEWS.has(currentView)
  const isChat = currentView === 'chat'

  return (
    <nav className="fixed bottom-0 left-0 w-full z-50 bg-chrome/90 backdrop-blur-xl border-t border-white/10 pb-5 pt-3 px-6 shadow-2xl safe-area-pb">
      <div className="max-w-lg mx-auto flex justify-between items-center">

        <NavButton
          active={isChat}
          onClick={() => setCurrentView('chat')}
          icon={<MessageSquare size={20} />}
          label="AI"
        />

        {/* Workout — central CTA */}
        <button
          onClick={() => setCurrentView('workout')}
          className={`-mt-8 w-14 h-14 rounded-full flex items-center justify-center border-4 border-black transition-all ${
            isWorkout
              ? (editingLog
                  ? 'bg-amber-500 text-white scale-105'
                  : 'bg-primary text-white scale-105')
              : 'bg-neutral-800 text-neutral-400 hover:text-neutral-200'
          }`}
        >
          {editingLog ? <PenLine size={24} strokeWidth={2.5} /> : <Dumbbell size={24} strokeWidth={2.5} />}
        </button>

        <NavButton
          active={isProfile}
          onClick={() => setCurrentView('profile')}
          icon={<User size={20} />}
          label="PROFIEL"
        />
      </div>
    </nav>
  )
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1 transition-all w-16 ${active ? 'text-primary' : 'text-neutral-600 hover:text-neutral-400'}`}
    >
      <div className={`transition-transform duration-200 ${active ? 'scale-105' : ''}`}>
        {icon}
      </div>
      <span className="text-[9px] font-medium uppercase tracking-wide whitespace-nowrap">{label}</span>
    </button>
  )
}
