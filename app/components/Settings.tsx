'use client'
import { useState, useEffect } from 'react'
import { THEME } from '@/lib/theme'

interface SettingsProps {
  weeklyGoal: number;
  onGoalChange: (val: number) => void;
  currentUser: string;
}

// Uitgebreide thema lijst met gradients en nieuwe kleuren
const THEMES = [
  // Solids
  { id: 'titan',  name: 'Titan',  color: 'bg-blue-600',  emoji: '🔵' },
  { id: 'ares',   name: 'Ares',   color: 'bg-red-600',   emoji: '🔴' },
  { id: 'hulk',   name: 'Hulk',   color: 'bg-green-600', emoji: '🟢' },
  { id: 'solar',  name: 'Solar',  color: 'bg-orange-500', emoji: '🟠' }, // Nieuw
  { id: 'neon',   name: 'Neon',   color: 'bg-cyan-400',   emoji: '💠' }, // Nieuw
  
  // Combos / Gradients
  { id: 'venom',  name: 'Venom',  color: 'bg-gradient-to-br from-purple-600 to-indigo-900', emoji: '👾' }, // Nu met gradient
  { id: 'inferno', name: 'Inferno', color: 'bg-gradient-to-br from-red-500 to-yellow-500', emoji: '🔥' }, // Nieuw Combo
  { id: 'galaxy', name: 'Galaxy', color: 'bg-gradient-to-br from-indigo-500 to-pink-500', emoji: '🌌' }, // Nieuw Combo
  { id: 'miami',  name: 'Miami',  color: 'bg-gradient-to-br from-pink-500 to-cyan-400', emoji: '🌴' }, // Nieuw Combo
]

export default function Settings({ weeklyGoal, onGoalChange, currentUser }: SettingsProps) {
  const [currentTheme, setCurrentTheme] = useState('titan')

  useEffect(() => {
    // Laad opgeslagen thema bij start
    const saved = localStorage.getItem('titan_theme') || 'titan'
    setCurrentTheme(saved)
    document.documentElement.setAttribute('data-theme', saved)
  }, [])

  const changeTheme = (themeId: string) => {
    setCurrentTheme(themeId)
    localStorage.setItem('titan_theme', themeId)
    document.documentElement.setAttribute('data-theme', themeId)
  }

  const updateGoal = (val: number) => {
    localStorage.setItem(`weeklyGoal_${currentUser}`, val.toString())
    onGoalChange(val)
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="text-center space-y-2">
        <h2 className={THEME.heading + " text-2xl"}>Control Center</h2>
        <p className={THEME.textMuted}>Configureer je interface</p>
      </div>

      {/* --- THEME SWITCHER --- */}
      <div className={`${THEME.surface} ${THEME.card} space-y-4`}>
         <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary text-lg">🎨</div>
          <div>
            <h4 className="text-sm font-bold text-zinc-100">Interface Theme</h4>
            <p className="text-[10px] text-zinc-500 uppercase font-bold">Kies je kleur of combo</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {THEMES.map((theme) => (
            <button
              key={theme.id}
              onClick={() => changeTheme(theme.id)}
              className={`p-3 rounded-xl border transition-all flex flex-col items-center gap-2 ${
                currentTheme === theme.id 
                  ? 'bg-primary/20 border-primary text-white shadow-lg shadow-primary/10' 
                  : 'bg-zinc-900/50 border-white/5 text-zinc-500 hover:bg-zinc-800'
              }`}
            >
              {/* De color class hier ondersteunt nu ook gradients */}
              <div className={`w-5 h-5 rounded-full ${theme.color} shadow-md border border-white/10`} />
              <span className="text-[9px] font-black uppercase tracking-wider">{theme.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* --- WEEKLY GOAL --- */}
      <div className={`${THEME.surface} ${THEME.card} space-y-6`}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">🎯</div>
          <div>
            <h4 className="text-sm font-bold text-zinc-100">Weekly Goal ({currentUser})</h4>
            <p className="text-[10px] text-zinc-500 uppercase font-bold">Training frequentie</p>
          </div>
        </div>

        <div className="bg-black/20 py-4 rounded-xl border border-white/5">
          <div className="flex gap-3 overflow-x-auto px-4 no-scrollbar snap-x">
            {[1, 2, 3, 4, 5, 6, 7].map((num) => (
              <button
                key={num}
                onClick={() => updateGoal(num)}
                className={`flex-shrink-0 w-12 h-12 rounded-xl font-mono font-black transition-all snap-center flex items-center justify-center text-sm ${
                  weeklyGoal === num 
                    ? 'bg-primary text-white shadow-[0_0_15px_rgba(var(--primary),0.4)] scale-105' 
                    : 'bg-zinc-800 text-zinc-500 hover:bg-zinc-700'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}