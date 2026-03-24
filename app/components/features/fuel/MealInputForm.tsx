'use client'
import { useState, useEffect, useMemo } from 'react'
import { THEME } from '@/lib/theme'
import { searchGlobalFood } from '@/app/actions'
import { CategorySelector } from './CategorySelector'
import { Calculator, X, Search, Loader2, Home, Globe, ChevronDown, ChevronUp, Activity } from 'lucide-react'

export function MealInputForm({ onSave, currentData, editingMeal, onCancelEdit, templates = [] }: any) {
  const [mName, setMName] = useState('')
  const [globalResults, setGlobalResults] = useState<any[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [isSelected, setIsSelected] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false) // <--- TOGGLE VOOR EXTRA DATA
  
  const [mQty, setMQty] = useState('')
  const [mUnit, setMUnit] = useState<'g' | 'ml' | 'serving'>('g')
  const [servingSize, setServingSize] = useState('100')
  
  // Uitgebreide Macros State
  const [baseMacros, setBaseMacros] = useState({ 
    kcal: '', prot: '', carbs: '', fat: '', 
    sugar: '', fiber: '', satFat: '', salt: '' 
  })
  const [mCat, setMCat] = useState('ontbijt')

  const localMatches = useMemo(() => {
    if (mName.length < 2 || isSelected) return [];
    return templates.filter((t: any) => t.name.toLowerCase().includes(mName.toLowerCase())).slice(0, 3);
  }, [mName, templates, isSelected]);

  useEffect(() => {
    if (isSelected) return;
    const delayDebounceFn = setTimeout(async () => {
      if (mName.length > 2) {
        setIsSearching(true)
        const results = await searchGlobalFood(mName)
        setGlobalResults(results.filter((g: any) => !localMatches.some((l: any) => l.name.toLowerCase() === g.name.toLowerCase())))
        setIsSearching(false)
      } else {
        setGlobalResults([])
      }
    }, 500)
    return () => clearTimeout(delayDebounceFn)
  }, [mName, localMatches, isSelected])

  const selectFood = (food: any) => {
    setIsSelected(true)
    setMName(food.name.toUpperCase())
    setServingSize((food.servingSize || food.serving_size || '100').toString());

    setBaseMacros({
      kcal: (food.kcal ?? food.baseCals ?? 0).toString(),
      prot: (food.protein ?? food.prot ?? food.baseProt ?? 0).toString(),
      carbs: (food.carbs ?? food.baseCarbs ?? 0).toString(),
      fat: (food.fat ?? food.baseFat ?? 0).toString(),
      sugar: (food.sugar ?? food.baseSugar ?? 0).toString(),
      fiber: (food.fiber ?? food.baseFiber ?? 0).toString(),
      satFat: (food.satFat ?? food.baseSatFat ?? 0).toString(),
      salt: (food.salt ?? food.baseSalt ?? 0).toString(),
    })

    setMUnit(food.servingSize && food.servingSize !== '100' ? 'serving' : 'g')
    setMQty(food.servingSize && food.servingSize !== '100' ? '1' : '100')
    setGlobalResults([])
  }

  const factor = mUnit === 'serving' ? (parseFloat(servingSize) / 100) * (parseFloat(mQty) || 0) : (parseFloat(mQty) || 0) / 100

  // Alle calculaties uitvoeren
  const calc: any = {}
  Object.keys(baseMacros).forEach(key => {
    calc[key] = ((parseFloat((baseMacros as any)[key]) || 0) * factor).toFixed(key === 'kcal' ? 0 : 1)
  })

  const handleAdd = () => {
    if (!mName || !baseMacros.kcal || !mQty) return
    const final = {
      name: mName, category: mCat, qty: parseFloat(mQty), unit: mUnit, servingSize: parseFloat(servingSize),
      ...calc, // Alle berekende waarden (kcal, prot, carbs, fat, sugar, fiber, satFat, salt)
      baseMacros // Sla ook de bronwaarden op voor later editen
    }
    // De rest van je save logica (totals berekenen etc.) blijft hetzelfde
    onSave({ ...currentData, meals: [final, ...currentData.meals] })
    onCancelEdit()
  }

  return (
    <div className={`${THEME.surface} ${THEME.card} border-primary/20 relative overflow-hidden animate-in fade-in duration-300`}>
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-2">
            <Activity size={16} className="text-primary" />
            <h3 className="text-[10px] font-black text-white uppercase tracking-widest">Titan Nutrient Intel</h3>
        </div>
        <button onClick={onCancelEdit} className="text-neutral-600 hover:text-white transition-colors"><X size={18}/></button>
      </div>

      <div className="space-y-6">
        <CategorySelector activeCat={mCat} onSelect={setMCat} />

        <div className="space-y-4">
            <div className="relative">
                <input value={mName} onChange={e => {setMName(e.target.value); if(isSelected) setIsSelected(false)}} placeholder="PRODUCT NAAM..." className={THEME.input + " py-4 text-xs font-black tracking-wider border-b border-white/5 uppercase pr-10"} />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                    {isSearching && <Loader2 size={14} className="text-primary animate-spin" />}
                    <Search size={14} className="text-neutral-700" />
                </div>

                {/* DROPDOWN RESULTATEN */}
                {!isSelected && (localMatches.length > 0 || globalResults.length > 0) && (
                    <div className="absolute top-full left-0 w-full z-50 bg-neutral-950 border border-white/10 rounded-2xl mt-1 shadow-2xl max-h-72 overflow-y-auto no-scrollbar">
                        {localMatches.map((food: any) => (
                            <button key={food.id} onClick={() => selectFood(food)} className="w-full text-left p-4 border-b border-white/5 bg-primary/5 flex justify-between items-center">
                                <div><p className="text-[7px] font-black text-primary uppercase mb-1 flex items-center gap-1"><Home size={8}/> KEUKEN</p><p className="text-[10px] font-black text-white uppercase truncate">{food.name}</p></div>
                                <p className="text-[10px] font-black text-white">{food.kcal} <span className="text-[7px] text-neutral-500">KCAL</span></p>
                            </button>
                        ))}
                        {globalResults.map((food, i) => (
                            <button key={i} onClick={() => selectFood(food)} className="w-full text-left p-4 border-b border-white/5 hover:bg-white/5">
                                <p className="text-[7px] font-black text-neutral-600 uppercase mb-1 flex items-center gap-1"><Globe size={8}/> DATABASE</p>
                                <p className="text-[10px] font-black text-neutral-300 uppercase truncate">{food.name}</p>
                                <p className="text-[8px] text-neutral-600 mt-1 uppercase">{food.brand} • {food.kcal} KCAL</p>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* CORE MACROS (Bovenaan) */}
            <div className="grid grid-cols-4 gap-2">
                {[ ['KCAL', 'kcal'], ['PROT', 'prot'], ['CARB', 'carbs'], ['FAT', 'fat'] ].map(([label, key]) => (
                    <div key={key} className="bg-black/30 p-2 rounded-xl border border-white/5">
                        <p className="text-[7px] font-black text-neutral-500 uppercase text-center mb-1">{label}</p>
                        <input type="number" step="any" value={baseMacros[key as keyof typeof baseMacros]} onChange={e => setBaseMacros({...baseMacros, [key]: e.target.value})} className="w-full bg-transparent text-center text-xs font-mono font-bold text-white outline-none" placeholder="0" />
                    </div>
                ))}
            </div>

            {/* ADVANCED Intel Toggle */}
            <button 
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full py-2 flex items-center justify-center gap-2 text-[8px] font-black uppercase text-neutral-600 hover:text-neutral-400 transition-colors bg-white/5 rounded-lg border border-white/5"
            >
                {showAdvanced ? <ChevronUp size={12}/> : <ChevronDown size={12}/>}
                {showAdvanced ? 'Hide Detailed Intel' : 'Show Advanced Nutrients (Sugar, Fiber, Salt)'}
            </button>

            {/* ADVANCED MACROS (Klapbaar) */}
            {showAdvanced && (
                <div className="grid grid-cols-4 gap-2 animate-in slide-in-from-top-2 duration-300">
                    {[ ['SUGAR', 'sugar'], ['FIBER', 'fiber'], ['SATFAT', 'satFat'], ['SALT', 'salt'] ].map(([label, key]) => (
                        <div key={key} className="bg-primary/5 p-2 rounded-xl border border-primary/10">
                            <p className="text-[7px] font-black text-primary/50 uppercase text-center mb-1">{label}</p>
                            <input type="number" step="any" value={baseMacros[key as keyof typeof baseMacros]} onChange={e => setBaseMacros({...baseMacros, [key]: e.target.value})} className="w-full bg-transparent text-center text-[10px] font-mono font-bold text-neutral-300 outline-none" placeholder="0" />
                        </div>
                    ))}
                </div>
            )}
        </div>

        {/* INPUT UNIT & QTY SECTIE */}
        <div className="bg-neutral-950 p-6 rounded-3xl border border-white/5 space-y-6">
            <div className="flex justify-between items-center">
                <div className="flex bg-neutral-900 p-1 rounded-xl border border-white/5">
                    {['g', 'serving'].map((u) => (
                        <button key={u} onClick={() => setMUnit(u as any)} className={`px-4 py-1.5 rounded-lg text-[8px] font-black uppercase transition-all ${mUnit === u ? 'bg-neutral-700 text-white shadow-lg' : 'text-neutral-600'}`}>{u === 'serving' ? 'Portie' : u}</button>
                    ))}
                </div>
                <div className="flex flex-col items-end">
                    <span className="text-[7px] font-black text-neutral-600 uppercase tracking-widest mb-1">Serving Size</span>
                    <div className="flex items-center gap-1">
                        <input type="number" value={servingSize} onChange={e => setServingSize(e.target.value)} className="w-8 bg-transparent text-xs font-black text-primary text-right outline-none" />
                        <span className="text-[8px] font-black text-neutral-700 uppercase">g</span>
                    </div>
                </div>
            </div>

            <div className="flex flex-col items-center">
                <input type="number" value={mQty} onChange={e => setMQty(e.target.value)} placeholder="0" className="w-full bg-transparent text-6xl font-black text-white text-center outline-none" />
                <p className="text-[9px] font-black text-neutral-700 uppercase tracking-[0.4em] mt-3">Enter {mUnit === 'serving' ? 'Portions' : 'Grams'}</p>
            </div>

            {/* FINAL RESULT PREVIEW */}
            <div className="pt-5 border-t border-white/5 grid grid-cols-2 gap-4">
                <div className="space-y-1">
                    <span className="text-[8px] font-black text-neutral-600 uppercase tracking-widest italic">Calculated</span>
                    <p className="text-primary font-black text-2xl leading-none">{calc.kcal} <span className="text-[10px] text-neutral-500 font-normal">KCAL</span></p>
                </div>
                <div className="text-right space-y-1">
                    <div className="flex flex-wrap gap-x-2 gap-y-1 justify-end">
                        <span className="text-[9px] text-white font-bold">{calc.prot}g <span className="text-[7px] text-neutral-600">P</span></span>
                        <span className="text-[9px] text-white font-bold">{calc.carbs}g <span className="text-[7px] text-neutral-600">C</span></span>
                        <span className="text-[9px] text-white font-bold">{calc.fat}g <span className="text-[7px] text-neutral-600">F</span></span>
                    </div>
                    {/* Advanced Summary (Kleine extra info) */}
                    <div className="flex gap-2 justify-end opacity-40">
                         <span className="text-[7px] text-neutral-400">Sugar: {calc.sugar}g</span>
                         <span className="text-[7px] text-neutral-400">Fiber: {calc.fiber}g</span>
                    </div>
                </div>
            </div>
        </div>

        <button onClick={handleAdd} className={THEME.btnPrimary + " w-full py-4 uppercase font-black tracking-[0.2em] text-[10px] shadow-2xl active:scale-[0.98]"}>
            SAVE LOG TO DASHBOARD
        </button>
      </div>
    </div>
  )
}