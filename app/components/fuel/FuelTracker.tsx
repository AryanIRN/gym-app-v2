'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { FuelNavigation } from './FuelNavigation'
import { MacroOverview } from './MacroOverview'
import { MealInputForm } from './MealInputForm'
import { MealLibrary } from './MealLibrary'
import { MealTimeline } from './MealTimeline'

export default function FuelTracker({ currentUser, initialDate, externalRefresh }: { currentUser: string, initialDate: string, externalRefresh?: number }) {
  const [fuelDate, setFuelDate] = useState<string>(initialDate || new Date().toISOString().split('T')[0])
  const [activeMode, setActiveMode] = useState<'log' | 'library'>('log')
  const [data, setData] = useState({ calories: 0, protein: 0, carbs: 0, fat: 0, meals: [] as any[] })
  const [targets, setTargets] = useState({ calories: 2500, protein: 180, carbs: 300, fat: 80 })
  const [templates, setTemplates] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editingMeal, setEditingMeal] = useState<any>(null)

  useEffect(() => {
    fetchFuel()
    fetchTemplates()
    fetchTargets()
  }, [currentUser, fuelDate])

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
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">
      <FuelNavigation currentDate={fuelDate} onDateChange={setFuelDate} />

      <div className="flex bg-zinc-900 p-1 rounded-xl border border-white/5">
        <button onClick={() => setActiveMode('log')} className={`flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${activeMode === 'log' ? 'bg-primary text-white shadow-lg' : 'text-zinc-600'}`}>🍴 Daily Log</button>
        <button onClick={() => setActiveMode('library')} className={`flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${activeMode === 'library' ? 'bg-white text-black shadow-lg' : 'text-zinc-600'}`}>📦 Mijn Keuken</button>
      </div>

      {loading ? (
        <div className="py-20 text-center"><div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" /></div>
      ) : activeMode === 'log' ? (
        <>
          <MacroOverview data={data} targets={targets} />
          <MealInputForm currentUser={currentUser} onSave={saveToDb} currentData={data} editingMeal={editingMeal} onCancelEdit={() => setEditingMeal(null)} templates={templates} />
          {/* De onSave prop in MealTimeline handelt het verwijderen af */}
          <MealTimeline data={data} onEdit={(m: any) => { setEditingMeal(m); setActiveMode('log'); }} onSave={saveToDb} />
        </>
      ) : (
        <MealLibrary currentUser={currentUser} templates={templates} onSelect={(t: any) => { setEditingMeal({...t, isTemplate: true}); setActiveMode('log'); }} onRefresh={fetchTemplates} />
      )}
    </div>
  )
}