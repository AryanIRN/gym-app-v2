'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Activity, Target, Zap, ShieldCheck, Loader2 } from 'lucide-react'
import { useHealthData } from '../../../../hooks/useHealthData'

const ACTIVITY_LEVELS = [
  { value: 1.2, label: "Sedentair", desc: "Minimale beweging / Kantooromgeving" },
  { value: 1.375, label: "Licht Actief", desc: "1-3 sessies per week / Gemiddelde beweging" },
  { value: 1.55, label: "Gemiddeld", desc: "3-5 zware sessies / Actieve lifestyle" },
  { value: 1.725, label: "Erg Actief", desc: "6-7 sessies / Fysiek zware arbeid" },
  { value: 1.9, label: "Elite Atleet", desc: "Dagelijks dubbele sessies / Extreme belasting" }
]

export function StrategyTab({ currentUser, currentWeight, onUpdateTargets }: any) {
  const { isAuthorized, isLoading, requestPermissions, steps } = useHealthData()
  const [goal, setGoal] = useState<'cut' | 'maintain' | 'bulk'>('maintain')
  const [activity, setActivity] = useState(1.375) 
  const [rate, setRate] = useState(0.5)
  const [calculated, setCalculated] = useState<any>(null)
  const [savedSettings, setSavedSettings] = useState<any>(null)
  const [status, setStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle')

  useEffect(() => {
    const loadSettings = async () => {
        const { data, error } = await supabase.from('user_bio').select('*').eq('username', currentUser).maybeSingle()
        if (error) console.error("Fout bij laden:", error)
        if (data) {
            setSavedSettings(data)
            setGoal(data.goal_type || 'maintain')
            setActivity(data.activity_level || 1.375)
            if (data.target_rate) setRate(data.target_rate)
        }
    }
    loadSettings()
  }, [currentUser])

  useEffect(() => {
    if (currentWeight) calculateMacros(currentWeight, goal, activity, rate)
  }, [currentWeight, goal, activity, rate])

  const calculateMacros = (kg: number, goalType: string, act: number, weeklyRate: number) => {
    const bmr = kg * 24 
    const tdee = bmr * act
    const dailyAdjustment = Math.round(weeklyRate * 1100) 

    let targetCals = tdee
    if (goalType === 'cut') targetCals -= dailyAdjustment
    if (goalType === 'bulk') targetCals += dailyAdjustment
    if (targetCals < 1500 && goalType === 'cut') targetCals = 1500

    const protein = Math.round(kg * 2.2) 
    const fatCals = targetCals * 0.25 
    const fat = Math.round(fatCals / 9)
    const remainingCals = targetCals - ((protein * 4) + (fat * 9))
    const carbs = Math.max(0, Math.round(remainingCals / 4))

    setCalculated({
      cals: Math.round(targetCals),
      prot: protein,
      fat: fat,
      carbs: carbs
    })
  }

  const handleSaveStrategy = async () => {
    if (!calculated || status === 'saving') return
    
    setStatus('saving')
    console.log("Saving strategy for:", currentUser)

    const { error } = await supabase.from('user_bio').upsert({
      username: currentUser,
      goal_type: goal,
      activity_level: activity,
      target_rate: rate, 
      target_calories: calculated.cals,
      target_protein: calculated.prot,
      target_carbs: calculated.carbs,
      target_fat: calculated.fat
    }, { onConflict: 'username' })

    if (error) {
        console.error("SAVE ERROR:", error)
        setStatus('error')
        alert(`Fout bij opslaan: ${error.message}`) // Geeft direct aan wat er mis is
    } else {
        console.log("SAVE SUCCESS")
        setStatus('success')
        setSavedSettings({ goal_type: goal, activity_level: activity })
        if (onUpdateTargets) onUpdateTargets(calculated)
        
        // Reset status na 3 seconden
        setTimeout(() => setStatus('idle'), 3000)
    }
  }

  return (
    <div className="animate-in fade-in duration-500 space-y-10 pb-24">
        
        {/* --- STAP 0: HEALTH SYNC --- */}
        <div className="space-y-4">
            <div className="flex items-center gap-2 px-1">
                <ShieldCheck size={14} className="text-neutral-500" />
                <p className="text-[9px] font-black text-neutral-500 uppercase tracking-[0.2em]">Live Data Integration</p>
            </div>
            
            <div className={`p-6 rounded-[2rem] border transition-all ${
              isAuthorized ? 'bg-primary/10 border-primary/20' : 'bg-neutral-900 border-white/5'
            }`}>
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-white font-black uppercase text-[10px] tracking-widest">Apple Health / Health Connect</h3>
                  <p className="text-[9px] font-medium text-neutral-500 mt-1">Automatische TDEE berekening via stappen</p>
                </div>
                
                <button 
                  onClick={requestPermissions}
                  disabled={isLoading || isAuthorized}
                  className={`px-3 py-2 rounded-lg text-[9px] font-black tracking-widest uppercase transition-all shadow-lg ${
                    isAuthorized 
                      ? 'bg-primary/10 text-primary border border-primary/30'
                      : 'bg-white text-black hover:scale-105'
                  }`}
                >
                  {isLoading ? 'Laden...' : isAuthorized ? 'Gekoppeld ✓' : 'Koppel Nu'}
                </button>
              </div>

              {isAuthorized && (
                <div className="mt-4 pt-4 border-t border-white/5">
                  <div className="bg-black/50 px-4 py-3 rounded-xl border border-white/5 flex flex-col items-center justify-center text-center">
                    <span className="block text-primary font-black text-xl italic">{steps < 100 ? '0' : steps.toLocaleString('nl-NL')}</span>
                    <span className="text-[8px] text-neutral-500 uppercase tracking-widest mt-1">Stappen Vandaag Gesynchroniseerd</span>
                  </div>
                </div>
              )}
            </div>
        </div>

        {/* --- STAP 1: ACTIVITEIT --- */}
        <div className="space-y-4">
            <div className="flex items-center gap-2 px-1">
                <Activity size={14} className="text-neutral-500" />
                <p className="text-[9px] font-black text-neutral-500 uppercase tracking-[0.2em]">Activity Level Configuration</p>
            </div>
            
            <div className="grid grid-cols-1 gap-2">
                {ACTIVITY_LEVELS.map((level) => {
                    const isActive = savedSettings?.activity_level === level.value;
                    const isSelected = activity === level.value;
                    return (
                        <button 
                            key={level.value}
                            onClick={() => { setActivity(level.value); setStatus('idle'); }}
                            className={`relative p-4 rounded-2xl border transition-all duration-300 ${
                                isSelected 
                                ? 'bg-primary border-primary shadow-lg shadow-primary/20' 
                                : 'bg-neutral-900/50 border-white/5 hover:border-white/10'
                            }`}
                        >
                            <div className="flex justify-between items-center text-left">
                                <div className="space-y-1">
                                    <p className={`text-[10px] font-black uppercase tracking-widest ${isSelected ? 'text-white' : 'text-neutral-400'}`}>
                                        {level.label}
                                    </p>
                                    <p className={`text-[9px] leading-tight ${isSelected ? 'text-white/80' : 'text-neutral-600'}`}>
                                        {level.desc}
                                    </p>
                                </div>
                                {isActive && !isSelected && (
                                    <span className="text-[7px] font-black bg-neutral-800 text-neutral-500 px-2 py-1 rounded border border-white/5 uppercase tracking-tighter">Current</span>
                                )}
                                {isSelected && <ShieldCheck size={16} className="text-white" />}
                            </div>
                        </button>
                    )
                })}
            </div>
        </div>

        {/* --- STAP 2: DOEL --- */}
        <div className="space-y-4">
            <div className="flex items-center gap-2 px-1">
                <Target size={14} className="text-neutral-500" />
                <p className="text-[9px] font-black text-neutral-500 uppercase tracking-[0.2em]">Primary Objective</p>
            </div>
            
            <div className="grid grid-cols-3 gap-2">
                {['cut', 'maintain', 'bulk'].map(g => {
                    const isSelected = goal === g;
                    const isActive = savedSettings?.goal_type === g;
                    return (
                        <button key={g} onClick={() => { setGoal(g as any); setStatus('idle'); }}
                            className={`relative py-6 rounded-2xl border transition-all flex flex-col items-center justify-center gap-2 ${
                                isSelected 
                                ? 'bg-white text-black border-white shadow-xl scale-[1.02]' 
                                : 'bg-neutral-900 border-white/5 text-neutral-500'
                            }`}
                        >
                            <span className="text-[10px] font-black uppercase tracking-widest">{g}</span>
                            {isActive && !isSelected && (
                                <div className="absolute top-1.5 w-1 h-1 bg-primary rounded-full" />
                            )}
                        </button>
                    )
                })}
            </div>
        </div>

        {/* --- STAP 3: SNELHEID --- */}
        {goal !== 'maintain' && (
            <div className="bg-black rounded-[2rem] p-6 border border-white/5 animate-in slide-in-from-top-2">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <p className="text-[9px] font-black text-neutral-600 uppercase tracking-widest">Weekly Velocity</p>
                        <p className="text-xl font-black text-white italic">{rate} <span className="text-[10px] text-neutral-500 not-italic">KG / WEEK</span></p>
                    </div>
                    <Zap size={20} className="text-primary/50" />
                </div>
                
                <input 
                    type="range" min="0.1" max="1.0" step="0.1" 
                    value={rate}
                    onChange={(e) => { setRate(parseFloat(e.target.value)); setStatus('idle'); }}
                    className="w-full h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-primary"
                />
            </div>
        )}

        {/* --- STICKY SUMMARY & SAVE BUTTON --- */}
        {calculated && (
            <div className={`sticky bottom-6 z-20 rounded-[2.5rem] p-6 shadow-2xl transition-all duration-500 ${
                status === 'success' ? 'bg-green-600' : status === 'error' ? 'bg-red-600' : 'bg-primary'
            }`}>
                <div className="grid grid-cols-4 gap-2 mb-6">
                    <div className="text-center">
                        <span className="block text-xl font-black text-white leading-none">{calculated.cals}</span>
                        <span className="text-[7px] font-black text-white/70 uppercase">Kcal</span>
                    </div>
                    <div className="text-center border-l border-white/10">
                        <span className="block text-xl font-black text-white leading-none">{calculated.prot}g</span>
                        <span className="text-[7px] font-black text-white/70 uppercase">Prot</span>
                    </div>
                    <div className="text-center border-l border-white/10">
                        <span className="block text-xl font-black text-white leading-none">{calculated.carbs}g</span>
                        <span className="text-[7px] font-black text-white/70 uppercase">Carb</span>
                    </div>
                    <div className="text-center border-l border-white/10">
                        <span className="block text-xl font-black text-white leading-none">{calculated.fat}g</span>
                        <span className="text-[7px] font-black text-white/70 uppercase">Fat</span>
                    </div>
                </div>
                
                <button 
                  onClick={handleSaveStrategy} 
                  disabled={status === 'saving'}
                  className="w-full bg-white text-black font-black uppercase text-[10px] py-4 rounded-2xl tracking-[0.2em] shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                    {status === 'saving' ? (
                        <> <Loader2 size={14} className="animate-spin" /> SYSTEM SYNCING... </>
                    ) : status === 'success' ? (
                        "UPGRADE COMPLETE ✓"
                    ) : status === 'error' ? (
                        "SYNC FAILED - TRY AGAIN"
                    ) : (
                        "Initialize System Upgrade"
                    )}
                </button>
            </div>
        )}
    </div>
  )
}