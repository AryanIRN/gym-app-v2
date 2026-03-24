'use client'
import { Pencil, Trash2, Coffee, Utensils, Soup, Apple } from 'lucide-react'

const CATEGORIES = [
  { id: 'ontbijt', label: 'Ontbijt', icon: <Coffee size={12} /> },
  { id: 'lunch', label: 'Lunch', icon: <Utensils size={12} /> },
  { id: 'diner', label: 'Diner', icon: <Soup size={12} /> },
  { id: 'snack', label: 'Snacks', icon: <Apple size={12} /> }
]

export function MealTimeline({ data, onEdit, onSave }: any) {
  
  const handleDelete = async (id: number, name: string) => {
    if (!window.confirm(`"${name}" verwijderen?`)) return
    
    const newMeals = data.meals.filter((m: any) => m.id !== id)
    
    const totals = newMeals.reduce((acc: any, curr: any) => ({
      c: parseFloat((acc.c + (curr.kcal || 0)).toFixed(1)), 
      p: parseFloat((acc.p + (curr.prot || 0)).toFixed(1)), 
      ch: parseFloat((acc.ch + (curr.carbs || 0)).toFixed(1)), 
      f: parseFloat((acc.f + (curr.fat || 0)).toFixed(1))
    }), { c: 0, p: 0, ch: 0, f: 0 })
    
    onSave({ ...data, meals: newMeals, calories: totals.c, protein: totals.p, carbs: totals.ch, fat: totals.f })
  }

  return (
    <div className="space-y-8 relative before:absolute before:left-3 before:top-4 before:bottom-0 before:w-px before:bg-white/5">
      {CATEGORIES.map(cat => {
        const mealsInCat = data.meals.filter((m: any) => m.category === cat.id)
        if (mealsInCat.length === 0) return null
        
        return (
          <div key={cat.id} className="relative pl-8">
            {/* Category Marker met Icon */}
            <div className="absolute left-1 top-0 w-5 h-5 bg-neutral-900 border border-white/10 rounded-full flex items-center justify-center text-neutral-500 z-10 shadow-xl">
              {cat.icon}
            </div>
            
            <h4 className="text-[9px] font-black text-neutral-500 uppercase tracking-[0.25em] mb-3">
              {cat.label}
            </h4>
            
            <div className="space-y-2">
              {mealsInCat.map((m: any) => {
                const qtyDisplay = m.unit === 'serving' ? `${m.qty} portie${m.qty !== 1 ? 's' : ''}` : `${m.qty}${m.unit}`
                
                return (
                  <div key={m.id} className="bg-neutral-900/40 border border-white/5 p-4 rounded-2xl flex justify-between items-center group hover:border-white/10 transition-all">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-white uppercase tracking-tight truncate">{m.name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-primary font-mono text-[9px] font-bold">{qtyDisplay}</span>
                        <span className="text-[8px] text-neutral-600 font-mono uppercase">
                          {Math.round(m.kcal)} kcal • {Math.round(m.prot)}p {Math.round(m.carbs)}c {Math.round(m.fat)}f
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex gap-2 ml-4 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button 
                        onClick={() => onEdit(m)} 
                        className="p-2 text-neutral-500 hover:text-primary bg-white/5 rounded-xl transition-colors"
                      >
                        <Pencil size={12}/>
                      </button>
                      <button 
                        onClick={() => handleDelete(m.id, m.name)} 
                        className="p-2 text-neutral-500 hover:text-red-500 bg-white/5 rounded-xl transition-colors"
                      >
                        <Trash2 size={12}/>
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}