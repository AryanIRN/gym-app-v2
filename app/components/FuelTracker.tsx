'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { verifyChatPassword } from '@/app/actions'
import { THEME } from '@/lib/theme'

import { FuelNavigation } from './fuel/FuelNavigation'
import { MacroOverview } from './fuel/MacroOverview'
import { MealInputForm } from './fuel/MealInputForm'
import { MealLibrary } from './fuel/MealLibrary'
import { MealTimeline } from './fuel/MealTimeline'

export default function FuelTracker({ currentUser, initialDate, externalRefresh }: { currentUser: string, initialDate: string, externalRefresh?: number }) {
  // --- AUTH STATE ---
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [showAuthModal, setShowAuthModal] = useState(false) // NIEUW: Modal state
  const [password, setPassword] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)

  // --- DATA STATE ---
  const [fuelDate, setFuelDate] = useState<string>(initialDate || new Date().toISOString().split('T')[0])
  const [data, setData] = useState({ calories: 0, protein: 0, carbs: 0, fat: 0, meals: [] as any[] })
  const [targets, setTargets] = useState({ calories: 2500, protein: 180, carbs: 300, fat: 80 }) 
  
  const [templates, setTemplates] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editingMeal, setEditingMeal] = useState<any>(null)

  // 1. Check sessie autorisatie (blijft hetzelfde, maar blokkeert niet meer de view)
  useEffect(() => {
    const authStatus = sessionStorage.getItem(`titan_auth_${currentUser}`)
    if (authStatus === 'true') setIsAuthorized(true)
  }, [currentUser])

  // 2. ALTIJD DATA OPHALEN (Geen Auth check meer nodig voor weergave)
  useEffect(() => {
    fetchFuel()
    fetchTemplates()
    fetchTargets()
  }, [currentUser, fuelDate])

  // 3. Targets verversen
  useEffect(() => {
    fetchTargets()
  }, [externalRefresh, currentUser])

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

  const fetchFuel = async () => {
    setLoading(true)
    const { data: res } = await supabase.from('fuel').select('*').eq('username', currentUser).eq('datum', fuelDate).maybeSingle()
    if (res) {
      setData({ calories: res.calories || 0, protein: res.protein || 0, carbs: res.carbs || 0, fat: res.fat || 0, meals: res.meals_json || [] })
    } else {
      setData({ calories: 0, protein: 0, carbs: 0, fat: 0, meals: [] })
    }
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
      setShowAuthModal(false) // Sluit modal bij succes
      setPassword('')
    } else { 
      alert("TOEGANG GEWEIGERD")
      setPassword('') 
    }
    setIsVerifying(false)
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

  // --- RENDER MAIN INTERFACE (Altijd zichtbaar) ---
  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-500 relative">
      
      {/* AUTH MODAL POPUP (Alleen zichtbaar als scanner wordt geklikt en nog niet ingelogd) */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in zoom-in-95">
             <div className="bg-zinc-900 border border-white/10 rounded-2xl p-6 w-full max-w-sm relative shadow-2xl">
                <button onClick={() => setShowAuthModal(false)} className="absolute top-2 right-4 text-zinc-500 text-xl hover:text-white">×</button>
                
                <div className="text-center space-y-2 mb-6">
                    <div className="text-4xl animate-pulse">🔒</div>
                    <h3 className="text-sm font-black text-white uppercase tracking-widest">Titan Vision Security</h3>
                    <p className="text-[10px] text-zinc-400">Voer wachtwoord in om de AI-scanner te activeren.</p>
                </div>

                <form onSubmit={handleAuth} className="space-y-3">
                    <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="ACCESS CODE..." className={THEME.input + " text-center font-black tracking-[0.5em] border-white/5 bg-black/40"} autoFocus />
                    <button type="submit" disabled={isVerifying} className={THEME.btnPrimary + " w-full uppercase text-[10px] tracking-[0.2em] font-black"}>
                        {isVerifying ? 'Verifying...' : 'Unlock Scanner'}
                    </button>
                </form>
             </div>
        </div>
      )}

      {/* HEADER NAVIGATION */}
      <FuelNavigation currentDate={fuelDate} onDateChange={setFuelDate} />

      {loading ? (
        <div className="py-20 text-center flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">Synchronizing Biosignals...</span>
        </div>
      ) : (
        <>
          <MacroOverview data={data} targets={targets} />
          
          <MealInputForm 
            currentUser={currentUser}
            onSave={(updated: any) => saveToDb(updated)} 
            currentData={data} 
            editingMeal={editingMeal} 
            onCancelEdit={() => setEditingMeal(null)}
            onTemplateAdded={fetchTemplates}
            // NIEUWE PROPS VOOR AUTH
            isAuthorized={isAuthorized}
            onRequestAuth={() => setShowAuthModal(true)}
          />

          <MealLibrary templates={templates} onSelect={(t: any) => setEditingMeal({...t, isTemplate: true})} onRefresh={fetchTemplates} />
          <MealTimeline data={data} onEdit={setEditingMeal} onSave={saveToDb} />
        </>
      )}
    </div>
  )
}