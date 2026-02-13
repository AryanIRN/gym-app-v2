'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

// DEFINITIE VAN ACTIVITEITSNIVEAUS
const ACTIVITY_LEVELS = [
  { 
    value: 1.2, 
    label: "Sedentair", 
    desc: "Kantoorbaan, weinig beweging, 0-1x sporten",
    icon: "🪑"
  },
  { 
    value: 1.375, 
    label: "Licht Actief", 
    desc: "Licht werk of 1-3x per week sporten",
    icon: "🚶"
  },
  { 
    value: 1.55, 
    label: "Gemiddeld", 
    desc: "Actieve lifestyle of 3-5x zwaar trainen",
    icon: "⚡️"
  },
  { 
    value: 1.725, 
    label: "Erg Actief", 
    desc: "Fysiek zwaar werk (bouw/horeca) of 6-7x sporten",
    icon: "🔥"
  },
  { 
    value: 1.9, 
    label: "Atleet", 
    desc: "Zwaar fysiek werk én dagelijks zwaar trainen",
    icon: "🚀"
  }
]

export function StrategyTab({ currentUser, currentWeight, onUpdateTargets }: any) {
  const [goal, setGoal] = useState<'cut' | 'maintain' | 'bulk'>('maintain')
  // Default op 1.375 (meest voorkomend voor casual sporters)
  const [activity, setActivity] = useState(1.375) 
  const [rate, setRate] = useState(0.5)
  const [calculated, setCalculated] = useState<any>(null)

  // Initial load
  useEffect(() => {
    const loadSettings = async () => {
        const { data } = await supabase.from('user_bio').select('*').eq('username', currentUser).maybeSingle()
        if (data) {
            setGoal(data.goal_type || 'maintain')
            setActivity(data.activity_level || 1.375)
        }
    }
    loadSettings()
  }, [])

  // Herberekenen als input verandert
  useEffect(() => {
    if (currentWeight) calculateMacros(currentWeight, goal, activity, rate)
  }, [currentWeight, goal, activity, rate])

  const calculateMacros = (kg: number, goalType: string, act: number, weeklyRate: number) => {
    // 1. TDEE Berekening
    const bmr = kg * 24 
    const tdee = bmr * act
    
    // 2. Doel aanpassing
    const dailyAdjustment = Math.round(weeklyRate * 1100) 

    let targetCals = tdee
    if (goalType === 'cut') targetCals -= dailyAdjustment
    if (goalType === 'bulk') targetCals += dailyAdjustment

    // Veiligheidscheck
    if (targetCals < 1500 && goalType === 'cut') targetCals = 1500; 

    // 3. Macro Split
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
    if (!calculated) return
    
    await supabase.from('user_bio').upsert({
      username: currentUser,
      goal_type: goal,
      activity_level: activity,
      target_calories: calculated.cals,
      target_protein: calculated.prot,
      target_carbs: calculated.carbs,
      target_fat: calculated.fat
    }, { onConflict: 'username' })

    if (onUpdateTargets) onUpdateTargets(calculated)
    alert("Strategie & Activiteit opgeslagen! 🚀")
  }

  return (
    <div className="animate-in fade-in slide-in-from-right-4 duration-300 space-y-8 pb-10">
        
        {/* --- STAP 1: ACTIVITEIT --- */}
        <div>
            <p className="text-[9px] font-bold text-zinc-500 uppercase mb-3 ml-1">1. Hoe actief ben je?</p>
            <div className="grid grid-cols-1 gap-2">
                {ACTIVITY_LEVELS.map((level) => (
                    <button 
                        key={level.value}
                        onClick={() => setActivity(level.value)}
                        className={`relative p-3 rounded-xl border text-left transition-all ${
                            activity === level.value 
                            ? 'bg-zinc-800 border-primary shadow-[0_0_15px_rgba(249,115,22,0.15)]' 
                            : 'bg-zinc-900 border-white/5 hover:border-white/20'
                        }`}
                    >
                        <div className="flex items-start gap-3">
                            <div className={`text-xl p-2 rounded-lg ${activity === level.value ? 'bg-black' : 'bg-white/5'}`}>
                                {level.icon}
                            </div>
                            <div>
                                <p className={`text-[10px] font-black uppercase tracking-wider ${activity === level.value ? 'text-white' : 'text-zinc-400'}`}>
                                    {level.label}
                                </p>
                                <p className="text-[9px] text-zinc-500 leading-tight mt-0.5">
                                    {level.desc}
                                </p>
                            </div>
                            {activity === level.value && (
                                <div className="absolute top-3 right-3 text-primary font-black text-xs">✓</div>
                            )}
                        </div>
                    </button>
                ))}
            </div>
        </div>

        {/* --- STAP 2: DOEL --- */}
        <div>
            <p className="text-[9px] font-bold text-zinc-500 uppercase mb-3 ml-1">2. Kies je doel</p>
            <div className="flex flex-col gap-2">
            {['cut', 'maintain', 'bulk'].map(g => (
                <button key={g} onClick={() => setGoal(g as any)}
                className={`p-4 rounded-xl border text-left transition-all group ${goal === g ? 'bg-white text-black border-white' : 'bg-zinc-900 border-white/5 text-zinc-500 hover:border-white/20'}`}
                >
                <div className="flex justify-between items-center">
                    <div>
                        <span className="text-xs font-black uppercase tracking-wider block">
                            {g === 'cut' ? '✂️ Cutting' : g === 'bulk' ? '💪 Bulking' : '⚖️ Maintain'}
                        </span>
                    </div>
                    {goal === g && <span className="font-bold">✓</span>}
                </div>
                </button>
            ))}
            </div>
        </div>

        {/* --- STAP 3: SNELHEID (Alleen bij Cut/Bulk) --- */}
        {goal !== 'maintain' && (
            <div className="bg-zinc-900 border border-white/5 rounded-xl p-4 animate-in fade-in slide-in-from-top-2">
                <div className="flex justify-between items-center mb-4">
                    <p className="text-[9px] font-bold text-zinc-500 uppercase">
                        Snelheid ({goal === 'cut' ? 'Afvallen' : 'Aankomen'})
                    </p>
                    <span className="text-xs font-black text-primary">
                        {rate} kg <span className="text-zinc-500 text-[9px]">/ week</span>
                    </span>
                </div>
                
                <input 
                    type="range" 
                    min="0.1" 
                    max="1.0" 
                    step="0.1" 
                    value={rate}
                    onChange={(e) => setRate(parseFloat(e.target.value))}
                    className="w-full accent-primary h-2 bg-black rounded-lg appearance-none cursor-pointer"
                />
                
                <div className="flex justify-between text-[8px] text-zinc-600 font-mono mt-2">
                    <span>Rustig (0.1)</span>
                    <span>Agressief (1.0)</span>
                </div>
            </div>
        )}

        {/* --- RESULTAAT --- */}
        {calculated && (
            <div className="sticky bottom-4 z-10 bg-black/80 backdrop-blur-xl border border-white/20 rounded-xl p-4 shadow-2xl">
                <p className="text-[9px] text-zinc-400 uppercase text-center mb-3 tracking-widest">Jouw Dagelijkse Fuel</p>
                <div className="flex justify-between text-center divide-x divide-white/10 mb-4">
                    <div className="flex-1 px-1"><span className="block text-xl font-black text-white">{calculated.cals}</span><span className="text-[7px] font-bold text-zinc-500">KCAL</span></div>
                    <div className="flex-1 px-1"><span className="block text-lg font-bold text-blue-500">{calculated.prot}</span><span className="text-[7px] font-bold text-zinc-500">PROT</span></div>
                    <div className="flex-1 px-1"><span className="block text-lg font-bold text-yellow-500">{calculated.carbs}</span><span className="text-[7px] font-bold text-zinc-500">CARB</span></div>
                    <div className="flex-1 px-1"><span className="block text-lg font-bold text-purple-500">{calculated.fat}</span><span className="text-[7px] font-bold text-zinc-500">FAT</span></div>
                </div>
                
                <button onClick={handleSaveStrategy} className="w-full bg-white text-black font-black uppercase text-xs py-3 rounded-xl hover:bg-zinc-200 transition-all shadow-lg active:scale-95">
                    Bevestig Nieuw Plan
                </button>
            </div>
        )}
    </div>
  )
}