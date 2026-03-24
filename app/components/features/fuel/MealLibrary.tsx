'use client'
import { useState, useRef, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { analyzeNutritionLabel, searchGlobalFood } from '@/app/actions'
import { compressImage } from './compressor'
import { 
  Plus, 
  X, 
  Camera, 
  Trash2, 
  ChevronRight, 
  PackagePlus, 
  ChefHat,
  Info,
  Search,
  Loader2,
  Globe,
  ChevronDown,
  ChevronUp,
  Scale
} from 'lucide-react'

export function MealLibrary({ templates, onSelect, onRefresh, currentUser }: any) {
  const [showCreator, setShowCreator] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [isSelected, setIsSelected] = useState(false)
  const [globalResults, setGlobalResults] = useState<any[]>([])
  const [showAdvanced, setShowAdvanced] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Form State
  const [name, setName] = useState('')
  const [mUnit, setMUnit] = useState<'g' | 'serving'>('g')
  const [servingSize, setServingSize] = useState('100')
  const [kcal, setKcal] = useState('')
  const [prot, setProt] = useState('')
  const [carbs, setCarbs] = useState('')
  const [fat, setFat] = useState('')
  const [sugar, setSugar] = useState('')
  const [fiber, setFiber] = useState('')
  const [satFat, setSatFat] = useState('')
  const [salt, setSalt] = useState('')

  // 1. LIVE SEARCH LOGICA
  useEffect(() => {
    if (isSelected || name.length < 3) {
      setGlobalResults([]);
      return;
    }
    const delayDebounceFn = setTimeout(async () => {
      setIsSearching(true)
      const results = await searchGlobalFood(name)
      setGlobalResults(results)
      setIsSearching(false)
    }, 500)
    return () => clearTimeout(delayDebounceFn)
  }, [name, isSelected])

  // 2. SCAN LOGICA (Gefixed!)
  const handleScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    setIsScanning(true)
    try {
      const reader = new FileReader();
      const rawBase64 = await new Promise<string>((resolve) => {
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      const optimizedImage = await compressImage(rawBase64);
      const res = await analyzeNutritionLabel(optimizedImage);
      if (res?.data) {
        setIsSelected(true)
        setName(res.data.name.toUpperCase())
        setKcal(res.data.kcal?.toString() || '')
        setProt(res.data.protein?.toString() || '')
        setCarbs(res.data.carbs?.toString() || '')
        setFat(res.data.fat?.toString() || '')
      }
    } catch (err) {
      alert("Fout bij het scannen.");
    } finally {
      setIsScanning(false)
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  // 3. MANUAL ENTRY HELPER
  const startManualEntry = () => {
    setGlobalResults([]);
    setIsSelected(true);
  }

  const selectFromGlobal = (food: any) => {
    setIsSelected(true)
    setName(food.name.toUpperCase())
    setKcal((food.kcal ?? 0).toString())
    setProt((food.protein ?? 0).toString())
    setCarbs((food.carbs ?? 0).toString())
    setFat((food.fat ?? 0).toString())
    setSugar((food.sugar ?? 0).toString())
    setFiber((food.fiber ?? 0).toString())
    setSatFat((food.satFat ?? 0).toString())
    setSalt((food.salt ?? 0).toString())
    
    if (food.servingSize && food.servingSize !== '100') {
        setMUnit('serving')
        setServingSize(food.servingSize.toString())
    } else {
        setMUnit('g')
        setServingSize('100')
    }
    setGlobalResults([])
  }

  const saveProduct = async () => {
    if (!name || !kcal) return
    await supabase.from('meal_templates').insert({
      username: currentUser,
      name: name.trim(),
      unit: mUnit,
      serving_size: parseFloat(servingSize) || 100,
      kcal: parseFloat(kcal) || 0,
      protein: parseFloat(prot) || 0,
      carbs: parseFloat(carbs) || 0,
      fat: parseFloat(fat) || 0,
      sugar: parseFloat(sugar) || 0,
      fiber: parseFloat(fiber) || 0,
      sat_fat: parseFloat(satFat) || 0,
      salt: parseFloat(salt) || 0
    })
    resetForm()
    onRefresh()
  }

  const resetForm = () => {
    setName(''); setKcal(''); setProt(''); setCarbs(''); setFat('');
    setSugar(''); setFiber(''); setSatFat(''); setSalt('');
    setMUnit('g'); setServingSize('100');
    setShowCreator(false); setIsSelected(false); setGlobalResults([]);
  }

  const handleDeleteTemplate = async (id: number, name: string, e: React.MouseEvent) => {
    e.stopPropagation() 
    if (!window.confirm(`"${name}" verwijderen?`)) return
    await supabase.from('meal_templates').delete().eq('id', id)
    onRefresh()
  }

  return (
    <div className="space-y-6">
      <button 
        onClick={() => { if(showCreator) resetForm(); setShowCreator(!showCreator); }}
        className={`w-full py-4 border border-dashed rounded-[1.5rem] text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all ${
          showCreator ? 'bg-red-500/5 border-red-500/20 text-red-500' : 'bg-neutral-900/50 border-white/10 text-neutral-500 hover:text-white'
        }`}
      >
        {showCreator ? <><X size={14} /> Close Creator</> : <><PackagePlus size={14} /> Add New Tactical Fuel</>}
      </button>

      {showCreator && (
        <div className="bg-[#0a0a0a] border border-blue-500/20 rounded-[2.5rem] p-6 animate-in slide-in-from-top-4 duration-300 relative overflow-hidden shadow-2xl">
          <div className="flex justify-between items-center mb-6 relative z-10">
            <div className="flex items-center gap-2">
              <ChefHat size={16} className="text-blue-500" />
              <h4 className="text-[10px] font-black text-white uppercase tracking-widest">Define Entry</h4>
            </div>
            <button onClick={() => fileInputRef.current?.click()} className="p-2.5 bg-neutral-900 border border-white/5 rounded-xl text-[9px] font-black uppercase flex items-center gap-2 hover:bg-neutral-800 transition-colors text-white">
              <Camera size={14} className="text-blue-500" /> AI Scan
            </button>
            <input type="file" ref={fileInputRef} onChange={handleScan} accept="image/*" className="hidden" />
          </div>

          {isScanning && (
            <div className="absolute inset-0 bg-black/80 backdrop-blur-md z-50 flex flex-col items-center justify-center rounded-[2.5rem]">
               <Loader2 size={32} className="text-blue-500 animate-spin mb-4" />
               <p className="text-[10px] font-black text-white uppercase tracking-[0.3em] animate-pulse">Titan Optical Analysis...</p>
            </div>
          )}

          <div className="space-y-6 relative z-10">
            <div className="relative">
                <input 
                  type="text" value={name} 
                  onChange={e => { setName(e.target.value); if(isSelected) setIsSelected(false); }} 
                  placeholder="SEARCH OR TYPE NAME..." 
                  className="w-full bg-black/40 border border-white/5 rounded-2xl py-4 px-6 text-[11px] font-bold uppercase tracking-widest text-white focus:outline-none focus:border-blue-500/50 transition-all" 
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                    {isSearching ? <Loader2 size={14} className="text-blue-500 animate-spin" /> : <Search size={14} className="text-neutral-700" />}
                </div>

                {!isSelected && globalResults.length > 0 && (
                    <div className="absolute top-full left-0 w-full z-50 bg-neutral-950 border border-white/10 rounded-2xl mt-1 shadow-2xl max-h-60 overflow-y-auto no-scrollbar">
                        {globalResults.map((food, i) => (
                            <button key={i} onClick={() => selectFromGlobal(food)} className="w-full text-left p-4 border-b border-white/5 hover:bg-white/5 group">
                                <p className="text-[8px] font-black text-blue-500 uppercase mb-1 flex items-center gap-1"><Globe size={8}/> Global DB</p>
                                <p className="text-[10px] font-black text-neutral-200 uppercase truncate">{food.name}</p>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className="bg-black rounded-3xl p-5 border border-white/5 space-y-4">
                <div className="flex justify-between items-center">
                    <p className="text-[8px] font-black text-neutral-500 uppercase tracking-widest flex items-center gap-2"><Scale size={10}/> Measurement Logic</p>
                    <div className="flex bg-neutral-900 p-1 rounded-lg border border-white/5">
                        <button onClick={() => {setMUnit('g'); setServingSize('100');}} className={`px-3 py-1 rounded text-[7px] font-black uppercase transition-all ${mUnit === 'g' ? 'bg-neutral-700 text-white' : 'text-neutral-600'}`}>Standard (100g)</button>
                        <button onClick={() => setMUnit('serving')} className={`px-3 py-1 rounded text-[7px] font-black uppercase transition-all ${mUnit === 'serving' ? 'bg-neutral-700 text-white' : 'text-neutral-600'}`}>Portion</button>
                    </div>
                </div>

                {mUnit === 'serving' && (
                    <div className="flex items-center justify-between pt-2 border-t border-white/5 animate-in slide-in-from-top-1">
                        <span className="text-[9px] font-bold text-neutral-400">Grams per single portion:</span>
                        <div className="flex items-center gap-2">
                            <input 
                                type="number" value={servingSize} onChange={e => setServingSize(e.target.value)} 
                                className="w-16 bg-neutral-900 border border-white/10 rounded-lg py-1 px-2 text-center text-xs font-bold text-blue-500 outline-none" 
                            />
                            <span className="text-[8px] font-black text-neutral-500 uppercase">G</span>
                        </div>
                    </div>
                )}
            </div>
            
            <div className="bg-black/30 p-5 rounded-3xl border border-white/5 space-y-5">
              <p className="text-[9px] font-black text-neutral-500 uppercase tracking-[0.2em] text-center italic">Values per 100g reference</p>
              <div className="grid grid-cols-4 gap-3">
                {[ ['KCAL', kcal, setKcal], ['PROT', prot, setProt], ['CARB', carbs, setCarbs], ['FAT', fat, setFat] ].map(([label, val, set]: any) => (
                  <div key={label} className="text-center">
                    <p className="text-[7px] font-black text-neutral-600 uppercase mb-2">{label}</p>
                    <input type="number" value={val} onFocus={startManualEntry} onChange={e => set(e.target.value)} placeholder="0" className="w-full bg-neutral-900 border border-white/5 rounded-xl py-3 text-center font-bold text-xs text-white outline-none focus:border-blue-500/50" />
                  </div>
                ))}
              </div>

              <button type="button" onClick={() => setShowAdvanced(!showAdvanced)} className="w-full py-1 text-[7px] font-black uppercase text-neutral-700 hover:text-neutral-400 transition-colors flex items-center justify-center gap-1">
                {showAdvanced ? <ChevronUp size={12}/> : <ChevronDown size={12}/>}
                {showAdvanced ? 'Simple Intel' : 'Advanced Intel (Sugar, Fiber, Salt)'}
              </button>

              {showAdvanced && (
                <div className="grid grid-cols-4 gap-3 animate-in slide-in-from-top-1">
                    {[ ['SUGAR', sugar, setSugar], ['FIBER', fiber, setFiber], ['SAT', satFat, setSatFat], ['SALT', salt, setSalt] ].map(([label, val, set]: any) => (
                    <div key={label} className="text-center">
                        <p className="text-[7px] font-black text-neutral-700 uppercase mb-2">{label}</p>
                        <input type="number" value={val} onFocus={startManualEntry} onChange={e => set(e.target.value)} placeholder="0" className="w-full bg-black/40 border border-white/5 rounded-xl py-2 text-center text-[10px] text-neutral-500 outline-none" />
                    </div>
                    ))}
                </div>
              )}
            </div>

            <button onClick={saveProduct} className="w-full bg-blue-600 hover:bg-blue-500 py-5 rounded-[1.5rem] text-[11px] font-black text-white uppercase tracking-[0.3em] shadow-2xl transition-all active:scale-[0.98]">
              Authorize & Save to Arsenal
            </button>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex items-center gap-2 px-2">
          <Info size={10} className="text-neutral-600" />
          <p className="text-[9px] font-black text-neutral-600 uppercase tracking-widest">Tactical Inventory Ready</p>
        </div>
        <div className="grid grid-cols-1 gap-2.5">
          {templates.map((t: any) => (
            <button key={t.id} onClick={() => onSelect(t)} className="bg-neutral-900/30 border border-white/5 p-5 rounded-[1.8rem] flex justify-between items-center hover:border-blue-500/30 transition-all text-left group active:scale-[0.98]">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                    <p className="text-[11px] font-black text-white uppercase tracking-tight truncate">{t.name}</p>
                    <span className="text-[7px] font-black bg-neutral-800 text-neutral-500 px-1.5 py-0.5 rounded border border-white/5 uppercase">
                        {t.unit === 'serving' ? `${t.serving_size}g Portion` : '100g Ref'}
                    </span>
                </div>
                <p className="text-[9px] text-neutral-600 font-mono">{Math.round(t.kcal)}kcal • P:{t.protein} C:{t.carbs} F:{t.fat}</p>
              </div>
              <div className="flex items-center gap-2 ml-4">
                <ChevronRight size={18} className="text-blue-500 opacity-0 group-hover:opacity-100 transition-all" />
                <div onClick={(e) => handleDeleteTemplate(t.id, t.name, e)} className="p-3 text-neutral-800 hover:text-red-500 hover:bg-red-500/5 rounded-2xl transition-all"><Trash2 size={16} /></div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}