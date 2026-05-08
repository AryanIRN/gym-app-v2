'use client'
import { useState, useEffect, useRef } from 'react'
import { CalendarDays, LogOut, Settings as SettingsIcon } from 'lucide-react'
import { todayLocal } from '@/lib/date'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'

interface HeaderProps {
  currentUser: string
  currentView: string
  setCurrentView: (view: any) => void
  selectedDate?: string
  onDateReset?: () => void
  onLogout?: () => void
}

/**
 * Slim header — center brand, jump-to-today shortcut, and avatar dropdown
 * (logout lives here). Profile sub-views all live behind the bottom-nav
 * Profile tab.
 */
export default function TitanHeader({ currentUser, currentView, setCurrentView, selectedDate, onDateReset, onLogout }: HeaderProps) {
  const isWorkoutView = currentView === 'workout' || currentView === 'dashboard'
  const showJumpToToday = isWorkoutView && selectedDate && selectedDate !== todayLocal()

  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const confirm = useConfirm()

  useEffect(() => {
    if (!menuOpen) return
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuOpen])

  const handleLogout = async () => {
    setMenuOpen(false)
    if (!onLogout) return
    const ok = await confirm({ title: 'Uitloggen uit TITAN CORE?', confirmLabel: 'Uitloggen', destructive: true })
    if (ok) onLogout()
  }

  return (
    <header
      className="sticky top-0 z-40 bg-chrome/90 backdrop-blur-md border-b border-white/5 px-4 pb-3 pt-12 md:pt-4 shadow-lg"
      style={{ paddingTop: 'max(3rem, env(safe-area-inset-top))' }}
    >
      <div className="flex items-center justify-between max-w-xl mx-auto relative h-10">
        {/* LEFT: jump-to-today shortcut */}
        <div className="flex gap-2 relative z-10 min-w-[36px]">
          {showJumpToToday && onDateReset && (
            <button
              onClick={onDateReset}
              className="w-9 h-9 rounded-lg border bg-surface border-white/10 text-neutral-400 hover:text-primary hover:border-primary/40 flex items-center justify-center active:scale-90 transition-all"
              title="Naar vandaag"
            >
              <CalendarDays size={18} />
            </button>
          )}
        </div>

        {/* CENTER: brand */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 pointer-events-none">
          <div className={`w-1 h-4 rounded-full transition-colors duration-500 ${currentView === 'road-to-180' ? 'bg-orange-500' : 'bg-primary'}`} />
          <h1 className="text-base font-bold tracking-widest text-white uppercase">TITAN</h1>
        </div>

        {/* RIGHT: avatar — click for logout menu */}
        <div className="min-w-[36px] flex justify-end relative z-20" ref={menuRef}>
          <button
            onClick={() => setMenuOpen(o => !o)}
            className="w-9 h-9 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-black text-xs uppercase hover:bg-primary/20 active:scale-95 transition-all"
            title={currentUser}
          >
            {currentUser[0]}
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-11 min-w-[180px] bg-neutral-950/95 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
              <div className="px-3 py-2 border-b border-white/5">
                <p className="text-[9px] text-neutral-600 uppercase tracking-wider font-bold">Ingelogd als</p>
                <p className="text-xs font-bold text-white">{currentUser}</p>
              </div>
              <button
                onClick={() => { setMenuOpen(false); setCurrentView('settings') }}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-neutral-300 hover:bg-white/5 transition-colors border-b border-white/5"
              >
                <SettingsIcon size={14} />
                <span className="font-bold">Instellingen</span>
              </button>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <LogOut size={14} />
                <span className="font-bold">Uitloggen</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
