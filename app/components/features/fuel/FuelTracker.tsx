'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { FuelNavigation } from './FuelNavigation'
import { MacroOverview } from './MacroOverview'
import { MealInputForm } from './MealInputForm'
import { MealLibrary } from './MealLibrary'
import { MealTimeline } from './MealTimeline'
import { Plus, Book, UtensilsCrossed } from 'lucide-react'

// externalRefresh toegevoegd aan de props definitie
export default function FuelTracker({ 
  currentUser, 
  initialDate, 
  externalRefresh 
}: { 
  currentUser: string, 
  initialDate: string, 
  externalRefresh?: number 
}) {
  const [fuelDate, setFuelDate] = useState<string>(initialDate || new Date().toISOString().split('T')[0])
  const [activeMode, setActiveMode] = useState<'log' | 'library'>('log')
  const [showAddForm, setShowAddForm] = useState(false)
  const [data, setData] = useState({ calories: 0, protein: 0, carbs: 0, fat: 0, meals: [] as any[] })
  const [targets, setTargets] = useState({ calories: 2500, protein: 180, carbs: 300, fat: 80 })
  const [templates, setTemplates] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editingMeal, setEditingMeal] = useState<any>(null)

  // externalRefresh toegevoegd aan de dependency array
  useEffect(() => {
    fetchFuel(); 
    fetchTemplates(); 
    fetchTargets();
  }, [currentUser, fuelDate, externalRefresh])

  const fetchFuel = async () => {
    setLoading(true)
    const { data: res } = await supabase.from('fuel').select('*').eq('username', currentUser).eq('datum', fuelDate).maybeSingle()
    if (res) {
      setData({ 
        calories: res.calories || 0, 
        protein: res.protein || 0, 
        carbs: res.carbs || 0, 
        fat: res.fat || 0, 
        meals: res.meals_json || [] 
      })
    } else {
      setData({ calories: 0, protein: 0, carbs: 0, fat: 0, meals: [] })
    }
    setLoading(false)
  }

  const fetchTemplates = async () => {
    const { data: t } = await supabase.from('meal_templates').select('*').eq('username', currentUser).order('name')
    if (t) setTemplates(t)
  }

  const fetchTargets = async () => {
    const { data } = await supabase.from('user_bio').select('*').eq('username', currentUser).maybeSingle() 
    if (data) {
      setTargets({
        calories: data.target_calories || 2500,
        protein: data.target_protein || 180,
        carbs: data.target_carbs || 300,
        fat: data.target_fat || 80
      })
    }
  }

  const saveToDb = async (updated: any) => {
    setData(updated)
    await supabase.from('fuel').upsert({
      username: currentUser, 
      datum: fuelDate, 
      calories: updated.calories, 
      protein: updated.protein, 
      carbs: updated.carbs, 
      fat: updated.fat, 
      meals_json: updated.meals
    }, { onConflict: 'username, datum' })
  }

  return (
    <div className="space-y-6 pb-32 animate-in fade-in duration-500 max-w-lg mx-auto">
      <FuelNavigation currentDate={fuelDate} onDateChange={setFuelDate} />

      <MacroOverview data={data} targets={targets} />

      {/* Mode Switcher */}
      <div className="flex bg-neutral-900/50 p-1 rounded-2xl border border-white/5">
        <button onClick={() => {setActiveMode('log'); setShowAddForm(false)}} className={`flex-1 py-3 text-[10px] font-black uppercase rounded-xl transition-all flex items-center justify-center gap-2 ${activeMode === 'log' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'text-neutral-500'}`}>
          <UtensilsCrossed size={14} /> Logboek
        </button>
        <button onClick={() => setActiveMode('library')} className={`flex-1 py-3 text-[10px] font-black uppercase rounded-xl transition-all flex items-center justify-center gap-2 ${activeMode === 'library' ? 'bg-neutral-800 text-white shadow-lg' : 'text-neutral-500'}`}>
          <Book size={14} /> Mijn Keuken
        </button>
      </div>

      {loading ? (
        <div className="py-20 text-center"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" /></div>
      ) : activeMode === 'log' ? (
        <div className="space-y-6">
          {(showAddForm || editingMeal) ? (
            <div className="animate-in slide-in-from-top-4 duration-300">
                <MealInputForm 
                  currentUser={currentUser} 
                  onSave={saveToDb} 
                  currentData={data} 
                  editingMeal={editingMeal} 
                  onCancelEdit={() => {setEditingMeal(null); setShowAddForm(false)}} 
                  templates={templates}
                />
            </div>
          ) : (
            <button 
                onClick={() => setShowAddForm(true)}
                className="w-full py-4 bg-neutral-900/50 border border-dashed border-white/10 rounded-2xl flex items-center justify-center gap-2 text-neutral-500 hover:text-white transition-all group"
            >
                <Plus size={16} className="group-hover:rotate-90 transition-transform" />
                <span className="text-[10px] font-black uppercase tracking-widest">Maaltijd toevoegen</span>
            </button>
          )}
          
          <MealTimeline data={data} onEdit={(m: any) => { setEditingMeal(m); setActiveMode('log'); window.scrollTo({top: 0, behavior: 'smooth'}); }} onSave={saveToDb} />
        </div>
      ) : (
        <MealLibrary currentUser={currentUser} templates={templates} onSelect={(t: any) => { setEditingMeal({...t, isTemplate: true}); setActiveMode('log'); }} onRefresh={fetchTemplates} />
      )}
    </div>
  )
}