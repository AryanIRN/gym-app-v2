'use client'
import { Icon } from '@/app/components/ui/titan'

interface NavProps {
  currentView: string
  setCurrentView: (view: string) => void
  editingLog?: unknown
}

/** Profile-area views all highlight the single Profile tab. */
const PROFILE_VIEWS = new Set([
  'profile',
  'profile-stats',
  'profile-calendar',
  'profile-codex',
  'profile-prs',
  'profile-templates',
  'profile-exercises',
  'profile-leaderboard',
  'settings',
  'road-to-180',
])

const WORKOUT_VIEWS = new Set(['workout', 'dashboard'])

export default function TitanBottomNav({ currentView, setCurrentView, editingLog }: NavProps) {
  const isWorkout = WORKOUT_VIEWS.has(currentView)
  const isProfile = PROFILE_VIEWS.has(currentView)
  const isChat = currentView === 'chat'

  return (
    <nav className="nav">
      <div className="nav-inner" style={{ justifyContent: 'space-between', padding: '9px 28px' }}>
        <button className={'nav-btn ' + (isChat ? 'on' : '')} onClick={() => setCurrentView('chat')} style={{ flex: 'none', width: 64 }}>
          <Icon name="message" size={22} stroke={isChat ? 2.1 : 1.8} /><span>AI</span>
        </button>

        <button className={'fab' + (isWorkout ? '' : ' idle')} onClick={() => setCurrentView('workout')}>
          <Icon
            name={editingLog ? 'pen' : 'dumbbell'}
            size={26}
            stroke={2.2}
            color={isWorkout ? 'var(--on-accent)' : 'var(--text-2)'}
          />
        </button>

        <button className={'nav-btn ' + (isProfile ? 'on' : '')} onClick={() => setCurrentView('profile')} style={{ flex: 'none', width: 64 }}>
          <Icon name="user" size={22} stroke={isProfile ? 2.1 : 1.8} /><span>Profiel</span>
        </button>
      </div>
    </nav>
  )
}
