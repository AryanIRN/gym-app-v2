'use client'
import { CalendarDays } from 'lucide-react'
import { todayLocal } from '@/lib/date'

interface HeaderProps {
  currentUser: string
  currentView: string
  setCurrentView: (view: any) => void
  selectedDate?: string
  onDateReset?: () => void
}

/**
 * Slim header — center brand + a 'jump back to today' shortcut when the user
 * is browsing a non-today date in the workout view. Profile, settings,
 * leaderboard etc. all live behind the bottom-nav Profile tab now.
 */
export default function TitanHeader({ currentUser, currentView, selectedDate, onDateReset }: HeaderProps) {
  const isWorkoutView = currentView === 'workout' || currentView === 'dashboard'
  const showJumpToToday = isWorkoutView && selectedDate && selectedDate !== todayLocal()

  return (
    <header
      className="sticky top-0 z-40 bg-chrome/90 backdrop-blur-md border-b border-white/5 px-4 pb-3 pt-12 md:pt-4 shadow-lg"
      style={{ paddingTop: 'max(3rem, env(safe-area-inset-top))' }}
    >
      <div className="flex items-center justify-between max-w-xl mx-auto relative h-10">
        {/* LEFT: jump-to-today shortcut (only when relevant) */}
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

        {/* RIGHT: avatar — placeholder symmetry, profile lives in bottom nav */}
        <div className="min-w-[36px] flex justify-end">
          <div className="w-9 h-9 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-black text-xs uppercase">
            {currentUser[0]}
          </div>
        </div>
      </div>
    </header>
  )
}
