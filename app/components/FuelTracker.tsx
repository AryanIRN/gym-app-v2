'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { verifyChatPassword } from '@/app/actions' // We hergebruiken dezelfde verificatie actie
import { THEME } from '@/lib/theme'

// Sub-components
import { MacroOverview } from './fuel/MacroOverview'
import { MealInputForm } from './fuel/MealInputForm'
import { MealLibrary } from './fuel/MealLibrary'
import { MealTimeline } from './fuel/MealTimeline'

export default function FuelTracker({ currentUser, selectedDate }: { currentUser: string, selectedDate: string }) {
  // --- AUTH STATE ---
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [password, setPassword] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)

  // --- DATA STATE ---
  const [data, setData] = useState({ calories: 0, protein: 0, carbs: 0, fat: 0, meals: [] as any[] })
  const [templates, setTemplates] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editingMeal, setEditingMeal] = useState<any>(null)

  // 1. Check sessie autorisatie bij laden
  useEffect(() => {
    const authStatus = sessionStorage.getItem(`titan_auth_${currentUser}`)
    if (authStatus === 'true') {
        setIsAuthorized(true)
    }
  }, [currentUser])

  // 2. Laad data alleen als geautoriseerd
  useEffect(() => {
    if (isAuthorized) {
        fetchFuel();
        fetchTemplates();
    }
  }, [currentUser, selectedDate, isAuthorized])

  const fetchFuel = async () => {
    setLoading(true)
    const { data: res } = await supabase.from('fuel').select('*').eq('username', currentUser).eq('datum', selectedDate).maybeSingle()
    res ? setData({ calories: res.calories || 0, protein: res.protein || 0, carbs: res.carbs || 0, fat: res.fat || 0, meals: res.meals_json || [] }) 
        : setData({ calories: 0, protein: 0, carbs: 0, fat: 0, meals: [] })
    setLoading(false)
  }

  const fetchTemplates = async () => {
    const { data: t } = await supabase.from('meal_templates').select('*').eq('username', currentUser).order('name')
    if (t) setTemplates(t)
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsVerifying(true)
    const success = await verifyChatPassword(password)
    if (success) {
      setIsAuthorized(true)
      sessionStorage.setItem(`titan_auth_${currentUser}`, 'true')
    } else {
      alert("TOEGANG GEWEIGERD")
      setPassword('')
    }
    setIsVerifying(false)
  }

  const saveToDb = async (updated: any) => {
    setData(updated)
    await supabase.from('fuel').upsert({
      username: currentUser, datum: selectedDate,
      calories: updated.calories, protein: updated.protein, carbs: updated.carbs, fat: updated.fat,
      meals_json: updated.meals
    }, { onConflict: 'username, datum' })
  }

  // --- RENDER LOGIN INTERFACE ---
  if (!isAuthorized) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-6 animate-in fade-in zoom-in-95 duration-500">
        <div className="relative">
            <div className="text-4xl animate-pulse">🍱</div>
            <div className="absolute -inset-4 bg-primary/10 blur-xl rounded-full" />
        </div>
        <div className="text-center space-y-1">
            <h2 className="text-[10px] font-black text-primary uppercase tracking-[0.3em]">Fuel Terminal</h2>
            <p className="text-[9px] text-zinc-600 uppercase italic">Authorization Required for Bio-Intake Logs</p>
        </div>
        <form onSubmit={handleAuth} className="w-full max-w-[220px] space-y-3">
          <input 
            type="password" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            placeholder="ACCESS CODE..." 
            className={THEME.input + " text-center font-black tracking-[0.5em] border-white/5 bg-black/40"} 
            autoFocus 
          />
          <button 
            type="submit" 
            disabled={isVerifying}
            className={THEME.btnPrimary + " w-full uppercase text-[10px] tracking-widest"}
          >
            {isVerifying ? 'Verifying...' : 'Unlock Terminal'}
          </button>
        </form>
      </div>
    )
  }

  // --- RENDER FUEL TERMINAL ---
  if (loading) return <div className="py-20 text-center animate-pulse text-[10px] font-black text-zinc-600 uppercase tracking-widest">Initialising Biosignals...</div>

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500">
      <div className="text-center py-2 border-b border-white/5">
         <p className="text-[10px] font-black text-primary uppercase tracking-[0.3em]">
            Fuel Log: <span className="text-white">{new Date(selectedDate).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
         </p>
      </div>

      <MacroOverview data={data} />
      
      <MealInputForm 
        currentUser={currentUser}
        onSave={(updated: any) => saveToDb(updated)} 
        currentData={data} 
        editingMeal={editingMeal} 
        onCancelEdit={() => setEditingMeal(null)}
        onTemplateAdded={fetchTemplates}
      />

      <MealLibrary templates={templates} onSelect={(t: any) => setEditingMeal({...t, isTemplate: true})} onRefresh={fetchTemplates} />
      
      <MealTimeline data={data} onEdit={setEditingMeal} onSave={saveToDb} />
    </div>
  )
}