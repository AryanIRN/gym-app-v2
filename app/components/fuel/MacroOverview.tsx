'use client'
import { THEME } from '@/lib/theme'

export function MacroOverview({ data }: { data: any }) {
  const macros = [
    { l: 'Calories', v: data.calories, g: 2800 },
    { l: 'Protein', v: data.protein, g: 180 },
    { l: 'Carbs', v: data.carbs, g: 300 },
    { l: 'Fat', v: data.fat, g: 80 }
  ]

  return (
    <div className="grid grid-cols-2 gap-3">
      {macros.map((m) => (
        <div key={m.l} className={`${THEME.surface} ${THEME.card} p-4 border-white/5`}>
          <p className="text-[8px] font-black text-zinc-500 uppercase mb-1">{m.l}</p>
          <p className="text-xl font-black text-white italic">{m.v}<span className="text-[10px] text-zinc-500 not-italic ml-1">/{m.g}</span></p>
          <div className="h-1 w-full bg-black/40 rounded-full mt-2 overflow-hidden">
             <div className="h-full bg-primary shadow-[0_0_10px_var(--primary)] transition-all duration-1000" style={{ width: `${Math.min((m.v / m.g) * 100, 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}