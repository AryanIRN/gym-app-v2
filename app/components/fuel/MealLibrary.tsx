'use client'
import { supabase } from '@/lib/supabase'

export function MealLibrary({ templates, onSelect, onRefresh }: any) {
  if (templates.length === 0) return null

  const deleteTemplate = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.confirm(`Verwijder "${name}" uit je bibliotheek?`)) return
    await supabase.from('meal_templates').delete().eq('id', id)
    onRefresh()
  }

  return (
    <div className="space-y-3">
      <h4 className="text-[9px] font-black text-zinc-500 uppercase tracking-widest pl-2">Maaltijd Bibliotheek</h4>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2">
        {templates.map((t: any) => (
          <div key={t.id} className="relative group shrink-0">
            <button 
              onClick={() => onSelect(t)}
              className="bg-zinc-900 border border-white/5 p-3 rounded-xl text-left min-w-[140px] hover:border-primary/40 transition-all"
            >
              <p className="text-[10px] font-black text-zinc-200 truncate">{t.name}</p>
              <p className="text-[8px] text-zinc-500 font-mono uppercase">{t.kcal}kcal • {t.protein}g P</p>
            </button>
            <button 
              onClick={(e) => deleteTemplate(t.id, t.name, e)}
              className="absolute -top-1 -right-1 w-5 h-5 bg-red-500/20 text-red-500 rounded-full text-[8px] flex items-center justify-center border border-red-500/20 opacity-0 group-hover:opacity-100 transition-all"
            >✕</button>
          </div>
        ))}
      </div>
    </div>
  )
}