'use client'
import { useState } from 'react'
import { THEME } from '@/lib/theme'
import {
  Utensils,
  Trophy,
  Swords,
  BarChart3,
  Settings,
  LogOut,
  Award,
  User
} from 'lucide-react'

interface HeaderProps {
  currentUser: string
  currentView: string
  setCurrentView: (view: any) => void
  onLogout: () => void
}

interface HeaderButtonProps {
  icon: React.ReactNode;
  isActive: boolean;
  onClick: () => void;
  activeClasses: string;
  inactiveClasses: string;
}

function HeaderButton({ icon, isActive, onClick, activeClasses, inactiveClasses }: HeaderButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`w-9 h-9 rounded-lg border flex items-center justify-center active:scale-90 transition-all ${
        isActive ? activeClasses : inactiveClasses
      }`}
    >
      {icon}
    </button>
  )
}

export default function TitanHeader({ currentUser, currentView, setCurrentView, onLogout }: HeaderProps) {
  const [isProfileOpen, setIsProfileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 bg-black/90 backdrop-blur-md border-b border-white/5 px-4 pb-3 pt-12 md:pt-4 shadow-lg"
      style={{ paddingTop: 'max(3rem, env(safe-area-inset-top))' }}>

      <div className="flex items-center justify-between max-w-xl mx-auto relative h-10">

        {/* LINKERKANT: MODES & CEO SHORTCUTS */}
        <div className="flex gap-2 relative z-10">
          <HeaderButton
            icon={<Utensils size={18} />}
            isActive={currentView === 'fuel'}
            onClick={() => setCurrentView('fuel')}
            activeClasses="bg-orange-500/20 border-orange-500/50 text-orange-500 shadow-[0_0_10px_rgba(249,115,22,0.2)]"
            inactiveClasses="bg-neutral-900 border-white/10 text-neutral-500 hover:text-orange-500"
          />
          
          <HeaderButton
            icon={<Trophy size={18} />}
            isActive={currentView === 'leaderboard'}
            onClick={() => setCurrentView('leaderboard')}
            activeClasses="bg-yellow-500/20 border-yellow-500/50 text-yellow-500 shadow-[0_0_10px_rgba(234,179,8,0.2)]"
            inactiveClasses="bg-neutral-900 border-white/10 text-neutral-500 hover:text-yellow-500"
          />

          {/* Hall of Fame Shortcut (PR Dashboard) */}
          <HeaderButton
            icon={<Award size={18} />}
            isActive={currentView === 'hall-of-fame'}
            onClick={() => setCurrentView('hall-of-fame')}
            activeClasses="bg-amber-500/20 border-amber-500/50 text-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.3)]"
            inactiveClasses="bg-neutral-900 border-white/10 text-neutral-500 hover:text-amber-500"
          />
          
          {/* ARYAN EXCLUSIVE ACCESS */}
          {currentUser === 'Aryan' && (
            <div className="flex gap-2 border-l border-white/10 pl-2 animate-in slide-in-from-left-4 duration-500">
              {/* Road to 180 Shortcut */}
              <HeaderButton
                icon={<Swords size={18} />}
                isActive={currentView === 'road-to-180'}
                onClick={() => setCurrentView('road-to-180')}
                activeClasses="bg-orange-600 border-orange-400 text-white shadow-[0_0_15px_rgba(234,88,12,0.5)]"
                inactiveClasses="bg-neutral-900 border-white/10 text-neutral-500 hover:text-orange-500"
              />
            </div>
          )}
        </div>

        {/* TITEL (CENTER) */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none">
          <div className={`w-1.5 h-4 rounded-full shadow-[0_0_15px_rgba(var(--primary),0.6)] transition-colors duration-1000 ${currentView === 'road-to-180' ? 'bg-orange-600' : 'bg-primary'}`} />
          <h1 className={THEME.heading + " text-lg tracking-[0.2em]"}>TITAN</h1>
        </div>

        {/* RECHTERKANT: USER PROFILE */}
        <div className="relative z-10">
          <button
            onClick={() => setIsProfileOpen(!isProfileOpen)}
            className={`w-9 h-9 rounded-full border flex items-center justify-center text-[10px] font-black uppercase transition-all overflow-hidden ${isProfileOpen ? 'bg-primary text-white border-primary shadow-[0_0_15px_var(--primary)]' : 'bg-neutral-900 border-white/10 text-neutral-400 hover:border-primary/40'}`}
          >
            {currentUser[0]}
          </button>

          {isProfileOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setIsProfileOpen(false)} />
              <div className="absolute right-0 top-11 w-56 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl z-40 p-1.5 animate-in fade-in slide-in-from-top-2 duration-200 backdrop-blur-xl">
                <div className="px-3 py-2 border-b border-white/5 mb-1 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-black text-xs uppercase">
                    {currentUser[0]}
                  </div>
                  <div>
                    <p className="text-[8px] text-neutral-500 uppercase tracking-widest font-black">Athlete Profile</p>
                    <p className="text-sm font-bold text-white leading-tight">{currentUser}</p>
                  </div>
                </div>

                <button
                  onClick={() => { setCurrentView('biometrics'); setIsProfileOpen(false); }}
                  className="w-full text-left px-3 py-2.5 text-[11px] font-bold text-neutral-300 hover:text-white hover:bg-white/5 rounded-lg flex items-center gap-3 transition-colors mb-0.5"
                >
                  <BarChart3 size={16} className="text-primary" /> Gegevens & Goals
                </button>

                <button
                  onClick={() => { setCurrentView('settings'); setIsProfileOpen(false); }}
                  className="w-full text-left px-3 py-2.5 text-[11px] font-bold text-neutral-300 hover:text-white hover:bg-white/5 rounded-lg flex items-center gap-3 transition-colors mb-0.5"
                >
                  <Settings size={16} className="text-neutral-500" /> App Settings
                </button>

                <div className="h-px bg-white/5 my-1" />

                <button
                  onClick={onLogout}
                  className="w-full text-left px-3 py-2.5 text-[11px] font-bold text-red-500 hover:bg-red-500/10 rounded-lg flex items-center gap-3 transition-colors"
                >
                  <LogOut size={16} /> Log Out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}