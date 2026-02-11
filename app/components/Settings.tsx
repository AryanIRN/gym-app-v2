'use client'
import { THEME } from '@/lib/theme'

interface SettingsProps {
  weeklyGoal: number;
  onGoalChange: (val: number) => void;
}

export default function Settings({ weeklyGoal, onGoalChange }: SettingsProps) {
  
  const updateGoal = (val: number) => {
    localStorage.setItem('weeklyGoal', val.toString())
    onGoalChange(val)
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="text-center space-y-2">
        <h2 className={THEME.heading + " text-2xl"}>Control Center</h2>
        <p className={THEME.textMuted}>Configureer je performance targets</p>
      </div>

      <div className={`${THEME.surface} ${THEME.card} space-y-6`}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500">🎯</div>
          <div>
            <h4 className="text-sm font-bold text-zinc-100">Weekly Training Goal</h4>
            <p className="text-[10px] text-zinc-500 uppercase font-bold">Hoe vaak wil je per week knallen?</p>
          </div>
        </div>

        <div className="flex justify-between items-center bg-black/20 p-4 rounded-xl border border-white/5">
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map((num) => (
              <button
                key={num}
                onClick={() => updateGoal(num)}
                className={`w-10 h-10 rounded-lg font-mono font-black transition-all ${
                  weeklyGoal === num 
                    ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.4)]' 
                    : 'bg-zinc-800 text-zinc-500 hover:bg-zinc-700'
                }`}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        <p className="text-[9px] text-zinc-600 italic text-center px-4">
          Dit doel wordt gebruikt om je voortgang in de Consistency Pulse te berekenen.
        </p>
      </div>

      
    </div>
  )
}