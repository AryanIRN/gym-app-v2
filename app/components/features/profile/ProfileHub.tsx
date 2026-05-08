'use client'
import {
  Settings as SettingsIcon, BookOpen, Calendar, Trophy,
  Library, Crown, Swords
} from 'lucide-react'
import PageHeader from '@/app/components/ui/PageHeader'
import WeeklyChart from './WeeklyChart'

interface ProfileHubProps {
  currentUser: string
  setCurrentView: (view: string) => void
  onLogout: () => void  // kept for prop compatibility — handled in header now
  refreshTrigger?: number
}

export default function ProfileHub({ currentUser, setCurrentView, refreshTrigger }: ProfileHubProps) {
  return (
    <div className="space-y-6 pb-24">
      {/* Top bar — settings only; logout lives behind avatar in header */}
      <div className="flex items-center justify-between mt-2">
        <button
          onClick={() => setCurrentView('settings')}
          className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 border border-white/5 text-neutral-400 hover:text-white hover:bg-white/10 transition-all active:scale-95"
          title="Instellingen"
        >
          <SettingsIcon size={16} />
        </button>
      </div>

      <PageHeader
        title="Atleet"
        accent="Profiel"
        subtitle="Jouw cijfers, jouw geschiedenis"
        highlight={currentUser}
      />

      {/* Weekly chart with metric toggle */}
      <WeeklyChart currentUser={currentUser} refreshTrigger={refreshTrigger} />

      {/* Tile grid */}
      <div className="grid grid-cols-2 gap-3">
        <Tile icon={<Calendar size={20} />}  label="Kalender"      desc="Bezoeken archief"    onClick={() => setCurrentView('profile-calendar')} />
        <Tile icon={<BookOpen size={20} />}  label="Oefeningen"    desc="Codex & progressie"  onClick={() => setCurrentView('profile-codex')} />
        <Tile icon={<Trophy size={20} />}    label="Records"       desc="Hall of Fame"        accent="amber" onClick={() => setCurrentView('profile-prs')} />
        <Tile icon={<Library size={20} />}   label="Schema's"      desc="Templates"           onClick={() => setCurrentView('profile-templates')} />
        <Tile icon={<Crown size={20} />}     label="Leaderboard"   desc="Globale ranglijst"   onClick={() => setCurrentView('profile-leaderboard')} />
      </div>

      {/* Aryan-only War Room shortcut */}
      {currentUser === 'Aryan' && (
        <button
          onClick={() => setCurrentView('road-to-180')}
          className="w-full p-4 rounded-2xl bg-gradient-to-br from-orange-600/10 via-orange-500/5 to-transparent border border-orange-500/30 text-left hover:border-orange-500/50 transition-all active:scale-[0.99] flex items-center gap-3 shadow-[0_0_20px_rgba(249,115,22,0.08)]"
        >
          <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400">
            <Swords size={18} />
          </div>
          <div>
            <p className="text-[10px] font-black text-orange-500/80 uppercase tracking-[0.3em]">War Room</p>
            <p className="text-sm font-black text-white italic">Road to 180kg</p>
          </div>
        </button>
      )}
    </div>
  )
}

function Tile({
  icon, label, desc, onClick, accent
}: {
  icon: React.ReactNode; label: string; desc: string; onClick: () => void; accent?: 'amber'
}) {
  return (
    <button
      onClick={onClick}
      className={`group p-4 rounded-2xl bg-neutral-900/50 border text-left transition-all active:scale-[0.97] ${
        accent === 'amber'
          ? 'border-amber-500/20 hover:border-amber-500/40 hover:bg-amber-500/5'
          : 'border-white/[0.06] hover:border-white/15 hover:bg-neutral-900'
      }`}
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${
        accent === 'amber' ? 'bg-amber-500/10 text-amber-400' : 'bg-white/5 text-neutral-300'
      }`}>
        {icon}
      </div>
      <p className="text-sm font-bold text-white">{label}</p>
      <p className="text-[10px] text-neutral-600 mt-0.5">{desc}</p>
    </button>
  )
}
