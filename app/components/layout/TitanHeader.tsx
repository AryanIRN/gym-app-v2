'use client'
import { useState } from 'react'
import { THEME } from '@/lib/theme'

interface HeaderProps {
  currentUser: string
  currentView: string
  setCurrentView: (view: any) => void
  onLogout: () => void
}

export default function TitanHeader({ currentUser, currentView, setCurrentView, onLogout }: HeaderProps) {
  const [isProfileOpen, setIsProfileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 bg-black/90 backdrop-blur-md border-b border-white/5 px-4 pb-3 pt-12 md:pt-4 shadow-lg" 
            style={{ paddingTop: 'max(3rem, env(safe-area-inset-top))' }}>
      
      <div className="flex items-center justify-between max-w-xl mx-auto relative h-10">
        
        {/* LINKERKANT: SPECIALE MODES */}
        <div className="flex gap-2 relative z-10">
          <button onClick={() => setCurrentView('fuel')} className={`w-9 h-9 rounded-lg border flex items-center justify-center text-base active:scale-90 transition-all ${currentView === 'fuel' ? 'bg-orange-500/20 border-orange-500/50 text-orange-500' : 'bg-zinc-900 border-white/10 text-zinc-500'}`}>🍱</button>
          <button onClick={() => setCurrentView('leaderboard')} className={`w-9 h-9 rounded-lg border flex items-center justify-center text-base active:scale-90 transition-all ${currentView === 'leaderboard' ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-500' : 'bg-zinc-900 border-white/10 text-zinc-500'}`}>🏆</button>
          
          {/* ARYAN SHORTCUT */}
          {currentUser === 'Aryan' && (
             <button onClick={() => setCurrentView('road-to-180')} className={`w-9 h-9 rounded-lg border flex items-center justify-center text-base active:scale-90 transition-all ${currentView === 'road-to-180' ? 'bg-orange-600 border-orange-400 text-white shadow-[0_0_15px_rgba(234,88,12,0.5)]' : 'bg-zinc-900 border-white/10 text-zinc-500 hover:text-orange-500'}`}>⚔️</button>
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
            className={`w-9 h-9 rounded-full border flex items-center justify-center text-[10px] font-black uppercase transition-all ${isProfileOpen ? 'bg-primary text-white border-primary shadow-[0_0_15px_var(--primary)]' : 'bg-zinc-900 border-white/10 text-zinc-400'}`}
          >
              {currentUser[0]}
          </button>

          {isProfileOpen && (
              <>
                  <div className="fixed inset-0 z-30" onClick={() => setIsProfileOpen(false)} />
                  <div className="absolute right-0 top-11 w-56 bg-zinc-900 border border-white/10 rounded-xl shadow-2xl z-40 p-1 animate-in fade-in slide-in-from-top-2">
                      <div className="px-3 py-2 border-b border-white/5 mb-1">
                          <p className="text-[10px] text-zinc-500 uppercase tracking-widest">Athlete Profile</p>
                          <p className="text-sm font-bold text-white">{currentUser}</p>
                      </div>
                      
                      <button onClick={() => { setCurrentView('biometrics'); setIsProfileOpen(false); }} className="w-full text-left px-3 py-3 text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/5 rounded-lg flex items-center gap-3 mb-1">
                          <span className="text-base">📊</span> Gegevens & Goals
                      </button>

                      <button onClick={() => { setCurrentView('settings'); setIsProfileOpen(false); }} className="w-full text-left px-3 py-3 text-xs font-bold text-zinc-300 hover:text-white hover:bg-white/5 rounded-lg flex items-center gap-3 mb-1">
                          <span className="text-base">⚙️</span> App Settings
                      </button>

                      <button onClick={onLogout} className="w-full text-left px-3 py-3 text-xs font-bold text-red-500 hover:bg-red-500/10 rounded-lg flex items-center gap-3">
                          <span className="text-base">🚪</span> Log Out
                      </button>
                  </div>
              </>
          )}
        </div>
      </div>
    </header>
  )
}