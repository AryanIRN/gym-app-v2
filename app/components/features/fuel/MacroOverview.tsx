'use client'
import { THEME } from '@/lib/theme'
import { useHealthData } from '../../../hooks/useHealthData'

export function MacroOverview({ data, targets }: any) {
  const { steps, isAuthorized } = useHealthData()
  
  // ~400 kcal per 10k stappen -> 0.04 per stap
  const activeCalories = isAuthorized ? Math.floor(steps * 0.04) : 0

  const safeTargets = targets || { calories: 2500, protein: 180, carbs: 300, fat: 80 }
  const dynamicCaloriesTarget = safeTargets.calories + activeCalories
  
  const remaining = dynamicCaloriesTarget - data.calories
  const isOver = remaining < 0

  const metrics = [
    { label: 'Eiwit', current: data.protein, target: safeTargets.protein, color: 'bg-primary' },
    { label: 'Koolh', current: data.carbs, target: safeTargets.carbs, color: 'bg-primary/60' },
    { label: 'Vet', current: data.fat, target: safeTargets.fat, color: 'bg-primary/30' }
  ]

  return (
    <div className={`${THEME.surface} ${THEME.card} p-5 border border-white/5`}>
      {/* Calorie Focus */}
      <div className="flex justify-between items-center mb-6">
        <div>
            <p className="text-[10px] font-black text-neutral-500 uppercase tracking-widest mb-1">Energie Balans</p>
            <h2 className="text-3xl font-black italic text-white leading-none">
                {Math.round(data.calories)} <span className="text-xs not-italic text-neutral-600">/ {dynamicCaloriesTarget} kcal</span>
            </h2>
            {isAuthorized && activeCalories > 0 && (
              <p className="text-[9px] text-primary mt-1 font-bold">+ {activeCalories} kcal (uit {steps.toLocaleString('nl-NL')} stappen)</p>
            )}
        </div>
        <div className="text-right">
            <p className="text-[9px] font-black text-neutral-500 uppercase mb-1">Resterend</p>
            <p className={`text-sm font-mono font-bold ${isOver ? 'text-red-500' : 'text-primary'}`}>
                {isOver ? '+' : ''}{Math.round(remaining)} kcal
            </p>
        </div>
      </div>

      {/* Macro Bars */}
      <div className="space-y-4">
        {metrics.map((m) => {
          const perc = Math.min((m.current / m.target) * 100, 100)
          return (
            <div key={m.label}>
              <div className="flex justify-between text-[8px] font-black uppercase tracking-tighter mb-1">
                <span className="text-neutral-400">{m.label}</span>
                <span className="text-white">{Math.round(m.current)}g / {m.target}g</span>
              </div>
              <div className="h-1.5 w-full bg-black rounded-full overflow-hidden border border-white/5">
                <div className={`h-full ${m.color} transition-all duration-1000 shadow-[0_0_10px_rgba(0,0,0,0.5)]`} style={{ width: `${perc}%` }} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}