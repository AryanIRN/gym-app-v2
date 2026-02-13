'use client'
import { THEME } from '@/lib/theme'

interface MacroOverviewProps {
  data: {
    calories: number
    protein: number
    carbs: number
    fat: number
  }
  targets?: {
    calories: number
    protein: number
    carbs: number
    fat: number
  }
}

export function MacroOverview({ data, targets }: MacroOverviewProps) {
  // Fallback waarden als er nog geen doelen zijn ingesteld
  const safeTargets = targets || { calories: 2500, protein: 180, carbs: 300, fat: 80 }

  const metrics = [
    { 
      label: 'Calories', 
      current: data.calories, 
      target: safeTargets.calories, 
      color: 'bg-orange-500', 
      shadow: 'shadow-[0_0_10px_rgba(249,115,22,0.4)]',
      textColor: 'text-orange-500'
    },
    { 
      label: 'Protein', 
      current: data.protein, 
      target: safeTargets.protein, 
      color: 'bg-blue-500', 
      shadow: 'shadow-[0_0_10px_rgba(59,130,246,0.4)]',
      textColor: 'text-blue-500'
    },
    { 
      label: 'Carbs', 
      current: data.carbs, 
      target: safeTargets.carbs, 
      color: 'bg-yellow-500', 
      shadow: 'shadow-[0_0_10px_rgba(234,179,8,0.4)]',
      textColor: 'text-yellow-500'
    },
    { 
      label: 'Fat', 
      current: data.fat, 
      target: safeTargets.fat, 
      color: 'bg-purple-500', 
      shadow: 'shadow-[0_0_10px_rgba(168,85,247,0.4)]',
      textColor: 'text-purple-500'
    }
  ]

  return (
    <div className="grid grid-cols-2 gap-3 mb-6">
      {metrics.map((m) => {
        const percentage = Math.min((m.current / m.target) * 100, 100)
        const isOver = m.current > m.target

        return (
          <div key={m.label} className={`${THEME.surface} ${THEME.card} p-4 border border-white/5 relative overflow-hidden group`}>
            
            {/* Header */}
            <div className="flex justify-between items-end mb-1">
              <p className={`text-[9px] font-black uppercase tracking-wider ${m.textColor}`}>{m.label}</p>
              {isOver && <span className="text-[8px] font-bold text-red-500 animate-pulse">OVER</span>}
            </div>

            {/* Values */}
            <p className="text-xl font-black text-white italic tracking-tight">
              {m.current}
              <span className="text-[10px] text-zinc-600 not-italic ml-1 font-bold">/ {m.target}</span>
            </p>

            {/* Progress Bar */}
            <div className="h-1.5 w-full bg-zinc-900 rounded-full mt-3 overflow-hidden border border-white/5">
              <div 
                className={`h-full ${isOver ? 'bg-red-500 shadow-[0_0_10px_red]' : `${m.color} ${m.shadow}`} transition-all duration-1000 ease-out`} 
                style={{ width: `${percentage}%` }} 
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}