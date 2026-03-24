'use client'
import { Coffee, Utensils, Soup, Apple } from 'lucide-react'

interface CategorySelectorProps {
  activeCat: string
  onSelect: (cat: string) => void
}

const CATS = [
  { id: 'ontbijt', label: 'Ontbijt', icon: <Coffee size={18} /> },
  { id: 'lunch', label: 'Lunch', icon: <Utensils size={18} /> },
  { id: 'diner', label: 'Diner', icon: <Soup size={18} /> },
  { id: 'snack', label: 'Snack', icon: <Apple size={18} /> }
]

export function CategorySelector({ activeCat, onSelect }: CategorySelectorProps) {
  return (
    <div className="grid grid-cols-4 gap-2 mb-4">
      {CATS.map((cat) => {
        const isActive = activeCat === cat.id
        
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelect(cat.id)}
            className={`flex flex-col items-center justify-center gap-2 py-4 rounded-2xl border transition-all duration-300 ${
              isActive 
                ? 'bg-primary border-primary shadow-[0_0_20px_rgba(var(--primary),0.3)] text-white scale-[1.02]' 
                : 'bg-neutral-900/50 border-white/5 text-neutral-500 hover:border-white/10 hover:bg-neutral-900 hover:text-neutral-300'
            }`}
          >
            <div className={`transition-transform duration-300 ${isActive ? 'scale-110' : 'opacity-50'}`}>
              {cat.icon}
            </div>
            <span className={`text-[8px] font-black uppercase tracking-[0.2em] ${isActive ? 'opacity-100' : 'opacity-40'}`}>
              {cat.label}
            </span>
          </button>
        )
      })}
    </div>
  )
}