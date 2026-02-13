'use client'

const CATEGORIES = [
  { id: 'ontbijt', label: 'Ontbijt', icon: '🍳' },
  { id: 'lunch', label: 'Lunch', icon: '🥪' },
  { id: 'diner', label: 'Diner', icon: '🍲' },
  { id: 'snack', label: 'Snack', icon: '🍎' }
]

export function MealTimeline({ data, onEdit, onSave }: any) {
  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`Weet je zeker dat je "${name}" wilt verwijderen?`)) return
    
    const newMeals = data.meals.filter((m: any) => m.id !== id)
    const totals = newMeals.reduce((acc: any, curr: any) => ({
      c: acc.c + (curr.kcal || 0), 
      p: acc.p + (curr.prot || 0), 
      ch: acc.ch + (curr.carbs || 0), 
      f: acc.f + (curr.fat || 0)
    }), { c: 0, p: 0, ch: 0, f: 0 })
    
    onSave({ ...data, meals: newMeals, calories: totals.c, protein: totals.p, carbs: totals.ch, fat: totals.f })
  }

  return (
    <div className="space-y-6">
      {CATEGORIES.map(cat => {
        const mealsInCat = data.meals.filter((m: any) => m.category === cat.id)
        if (mealsInCat.length === 0) return null
        
        return (
          <div key={cat.id} className="space-y-2">
            <div className="flex items-center gap-2 pl-2">
              <span className="text-xs">{cat.icon}</span>
              <h4 className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">{cat.label}</h4>
            </div>
            
            {mealsInCat.map((m: any) => {
              // Check of er een Titan-scan notitie is om deze mooier te tonen
              const hasTitanNote = m.notitie?.includes('[TITAN SCAN:');
              const cleanNote = hasTitanNote 
                ? m.notitie.replace('[TITAN SCAN:', '🔍 AI:').replace(']', '') 
                : m.notitie;

              return (
                <div key={m.id} className="bg-zinc-900/40 border border-white/5 p-3 rounded-xl flex justify-between items-start group transition-all hover:bg-zinc-900/60">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-zinc-100 truncate mb-0.5">{m.name}</p>
                    
                    {/* Macro's Line */}
                    <div className="flex items-center gap-2">
                      <p className="text-[8px] text-zinc-500 font-mono uppercase italic">
                        {m.qty}{m.unit} • {m.kcal}kcal • {m.prot}g P • {m.carbs}g C • {m.fat}g F
                      </p>
                    </div>

                    {/* Titan Ingredients / Notes (NIEUW) */}
                    {cleanNote && (
                      <p className={`text-[7.5px] mt-1 leading-relaxed ${hasTitanNote ? 'text-primary/70 font-medium' : 'text-zinc-600'}`}>
                        {cleanNote}
                      </p>
                    )}
                  </div>

                  <div className="flex gap-1 ml-2">
                    <button 
                      onClick={() => onEdit(m)} 
                      className="p-2 text-zinc-600 hover:text-primary transition-colors bg-white/5 rounded-lg"
                      title="Bewerken"
                    >
                      ✎
                    </button>
                    <button 
                      onClick={() => handleDelete(m.id, m.name)} 
                      className="p-2 text-zinc-600 hover:text-red-500 transition-colors bg-white/5 rounded-lg"
                      title="Verwijderen"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      })}
    </div>
  )
}