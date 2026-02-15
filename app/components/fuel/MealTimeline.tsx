'use client'

const CATEGORIES = [
  { id: 'ontbijt', label: 'Ontbijt', icon: '🍳' },
  { id: 'lunch', label: 'Lunch', icon: '🥪' },
  { id: 'diner', label: 'Diner', icon: '🍲' },
  { id: 'snack', label: 'Snack', icon: '🍎' }
]

export function MealTimeline({ data, onEdit, onSave }: any) {
  
  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`"${name}" verwijderen uit je dag-log?`)) return
    
    // Filter maaltijd eruit
    const newMeals = data.meals.filter((m: any) => m.id !== id)
    
    // Herbereken totalen met decimalen
    const totals = newMeals.reduce((acc: any, curr: any) => ({
      c: parseFloat((acc.c + (curr.kcal || 0)).toFixed(1)), 
      p: parseFloat((acc.p + (curr.prot || 0)).toFixed(1)), 
      ch: parseFloat((acc.ch + (curr.carbs || 0)).toFixed(1)), 
      f: parseFloat((acc.f + (curr.fat || 0)).toFixed(1))
    }), { c: 0, p: 0, ch: 0, f: 0 })
    
    // Update DB
    onSave({ ...data, meals: newMeals, calories: totals.c, protein: totals.p, carbs: totals.ch, fat: totals.f })
  }

  return (
    <div className="space-y-6">
      {CATEGORIES.map(cat => {
        const mealsInCat = data.meals.filter((m: any) => m.category === cat.id)
        if (mealsInCat.length === 0) return null
        
        return (
          <div key={cat.id} className="space-y-2">
            <h4 className="text-[9px] font-black text-zinc-500 uppercase tracking-widest pl-2">{cat.label}</h4>
            {mealsInCat.map((m: any) => (
              <div key={m.id} className="bg-zinc-900/40 border border-white/5 p-3 rounded-xl flex justify-between items-start group">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-zinc-100 truncate mb-0.5">{m.name}</p>
                  <p className="text-[8px] text-zinc-500 font-mono uppercase italic">
                    {m.qty}{m.unit} • {m.kcal}kcal • {m.prot}g P • {m.carbs}g C • {m.fat}g F
                  </p>
                </div>
                <div className="flex gap-1 ml-2">
                  <button onClick={() => onEdit(m)} className="p-2 text-zinc-600 hover:text-primary bg-white/5 rounded-lg">✎</button>
                  <button onClick={() => handleDelete(m.id, m.name)} className="p-2 text-zinc-600 hover:text-red-500 bg-white/5 rounded-lg transition-colors">✕</button>
                </div>
              </div>
            ))}
          </div>
        )
      })}
    </div>
  )
}