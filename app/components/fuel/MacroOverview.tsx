'use client'
import { THEME } from '@/lib/theme'

export function MacroOverview({ data, targets }: any) {
  const safeTargets = targets || { calories: 2500, protein: 180, carbs: 300, fat: 80 }
  const metrics = [
    { label: 'Calories', current: data.calories, target: safeTargets.calories, color: 'bg-orange-500', textColor: 'text-orange-500' },
    { label: 'Protein', current: data.protein, target: safeTargets.protein, color: 'bg-blue-500', textColor: 'text-blue-500' },
    { label: 'Carbs', current: data.carbs, target: safeTargets.carbs, color: 'bg-yellow-500', textColor: 'text-yellow-500' },
    { label: 'Fat', current: data.fat, target: safeTargets.fat, color: 'bg-purple-500', textColor: 'text-purple-500' }
  ]

  return (
    <div className="grid grid-cols-2 gap-3 mb-6">
      {metrics.map((m) => {
        const percentage = Math.min((m.current / m.target) * 100, 100)
        return (
          <div key={m.label} className={`${THEME.surface} ${THEME.card} p-4 border border-white/5`}>
            <div className="flex justify-between items-end mb-1">
              <p className={`text-[9px] font-black uppercase tracking-wider ${m.textColor}`}>{m.label}</p>
            </div>
            <p className="text-xl font-black text-white italic tracking-tight">
              {/* GEFIKST: Toon decimalen indien aanwezig */}
              {Number.isInteger(m.current) ? m.current : m.current.toFixed(1)}
              <span className="text-[10px] text-zinc-600 not-italic ml-1 font-bold">/ {m.target}</span>
            </p>
            <div className="h-1.5 w-full bg-zinc-900 rounded-full mt-3 overflow-hidden border border-white/5">
              <div className={`h-full ${m.color} transition-all duration-1000`} style={{ width: `${percentage}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}