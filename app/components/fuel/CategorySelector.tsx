'use client'
const CATEGORIES = [
  { id: 'ontbijt', label: 'Ontbijt', icon: '🍳' },
  { id: 'lunch', label: 'Lunch', icon: '🥪' },
  { id: 'diner', label: 'Diner', icon: '🍲' },
  { id: 'snack', label: 'Snack', icon: '🍎' }
]

export function CategorySelector({ activeCat, onSelect }: { activeCat: string, onSelect: (id: string) => void }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-1">
      {CATEGORIES.map(cat => (
        <button
          key={cat.id}
          onClick={() => onSelect(cat.id)}
          className={`flex-1 min-w-[80px] py-3 rounded-xl border text-[9px] font-black uppercase transition-all flex flex-col items-center gap-1 ${
            activeCat === cat.id 
            ? 'bg-primary border-primary text-white shadow-lg shadow-primary/20' 
            : 'bg-zinc-900/50 border-white/5 text-zinc-600'
          }`}
        >
          <span className="text-lg">{cat.icon}</span>
          {cat.label}
        </button>
      ))}
    </div>
  )
}