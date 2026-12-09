'use client'
import { Icon } from '@/app/components/ui/titan'

interface NavProps {
  currentView: string
  setCurrentView: (view: string) => void
  editingLog?: unknown
  friendRequests?: number
}

/** Profile-area views all highlight the single Profile tab. */
const PROFILE_VIEWS = new Set([
  'profile',
  'profile-stats',
  'profile-calendar',
  'profile-codex',
  'profile-prs',
  'profile-badges',
  'profile-weight',
  'profile-muscles',
  'profile-templates',
  'profile-exercises',
  'profile-friends',
  'profile-feed',
  'profile-export',
  'profile-leaderboard',
  'friend-profile',
  'settings',
  'road-to-180',
])

const WORKOUT_VIEWS = new Set(['workout', 'dashboard'])

export default function TitanBottomNav({ currentView, setCurrentView, editingLog, friendRequests = 0 }: NavProps) {
  const isWorkout = WORKOUT_VIEWS.has(currentView)
  const isProfile = PROFILE_VIEWS.has(currentView)
  const isChat = currentView === 'chat'

  return (
    <nav className="nav" aria-label="Hoofdmenu">
      <div className="nav-inner" style={{ justifyContent: 'space-between', padding: '9px 28px' }}>
        <button className={'nav-btn ' + (isChat ? 'on' : '')} onClick={() => setCurrentView('chat')} style={{ flex: 'none', width: 64 }} aria-current={isChat ? 'page' : undefined}>
          <Icon name="message" size={22} stroke={isChat ? 2.1 : 1.8} /><span>Coach</span>
        </button>

        <button
          className={'fab' + (isWorkout ? '' : ' idle')}
          onClick={() => setCurrentView('workout')}
          aria-label={editingLog ? 'Training — log bewerken' : 'Training'}
          aria-current={isWorkout ? 'page' : undefined}
        >
          <Icon
            name={editingLog ? 'pen' : 'dumbbell'}
            size={26}
            stroke={2.2}
            color={isWorkout ? 'var(--on-accent)' : 'var(--text-2)'}
          />
        </button>

        <button
          className={'nav-btn ' + (isProfile ? 'on' : '')}
          onClick={() => setCurrentView('profile')}
          style={{ flex: 'none', width: 64, position: 'relative' }}
          aria-current={isProfile ? 'page' : undefined}
        >
          <Icon name="user" size={22} stroke={isProfile ? 2.1 : 1.8} /><span>Profiel</span>
          {friendRequests > 0 && (
            <span className="sr-only">, {friendRequests} {friendRequests === 1 ? 'vriendschapsverzoek' : 'vriendschapsverzoeken'}</span>
          )}
          {friendRequests > 0 && (
            <span aria-hidden="true" style={{
              position: 'absolute', top: 0, right: 12, minWidth: 16, height: 16, padding: '0 4px',
              borderRadius: 999, background: 'var(--red)', color: '#fff', fontSize: 10, fontWeight: 700,
              display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 2px var(--surface)',
            }}>
              {friendRequests > 9 ? '9+' : friendRequests}
            </span>
          )}
        </button>
      </div>
    </nav>
  )
}
