'use client'
import { THEME } from '@/lib/theme'

export function MacroOverview({ data, targets }: any) {
  const safeTargets = targets || { calories: 2500, protein: 180, carbs: 300, fat: 80 }
  
  const remaining = safeTargets.calories - data.calories
  const isOver = remaining < 0

  const metrics = [
    { label: 'Eiwit', current: data.protein, target: safeTargets.protein, color: 'bg-blue-500' },
    { label: 'Koolh', current: data.carbs, target: safeTargets.carbs, color: 'bg-yellow-500' },
    { label: 'Vet', current: data.fat, target: safeTargets.fat, color: 'bg-purple-500' }
  ]

  return (
    <div className={`${THEME.surface} ${THEME.card} p-5 border border-white/5`}>
      {/* Calorie Focus */}
      <div className="flex justify-between items-center mb-6">
        <div>
            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Energie Balans</p>
            <h2 className="text-3xl font-black italic text-white leading-none">
                {Math.round(data.calories)} <span className="text-xs not-italic text-zinc-600">/ {safeTargets.calories} kcal</span>
            </h2>
        </div>
        <div className="text-right">
            <p className="text-[9px] font-black text-zinc-500 uppercase mb-1">Resterend</p>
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
                <span className="text-zinc-400">{m.label}</span>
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