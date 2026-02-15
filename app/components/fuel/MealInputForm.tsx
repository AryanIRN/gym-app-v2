'use client'
import { useState, useEffect, useRef } from 'react'
import { THEME } from '@/lib/theme'
import { analyzeNutritionLabel, verifyChatPassword } from '@/app/actions' // verifyChatPassword toegevoegd
import { CategorySelector } from './CategorySelector'

export function MealInputForm({ onSave, currentData, editingMeal, onCancelEdit, templates }: any) {
  const [mName, setMName] = useState('')
  const [mQty, setMQty] = useState('')
  const [mUnit, setMUnit] = useState<'g' | 'x'>('g')
  
  // Macros
  const [mCals, setMCals] = useState('')
  const [mProt, setMProt] = useState('')
  const [mCarbs, setMCarbs] = useState('')
  const [mFat, setMFat] = useState('')
  const [mCat, setMCat] = useState('ontbijt')

  const [isScanning, setIsScanning] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // AUTH STATE VOOR SCANNER
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [showAuthInput, setShowAuthInput] = useState(false)
  const [password, setPassword] = useState('')
  const [verifying, setVerifying] = useState(false)

  // Als we een template (product) selecteren
  useEffect(() => {
    if (editingMeal) {
      setMName(editingMeal.name || '');
      setMCat(editingMeal.category || 'ontbijt');
      setMUnit(editingMeal.unit || 'g');
      setMCals(editingMeal.baseCals || editingMeal.kcal || '');
      setMProt(editingMeal.baseProt || editingMeal.prot || editingMeal.protein || '');
      setMCarbs(editingMeal.baseCarbs || editingMeal.carbs || editingMeal.carb || '');
      setMFat(editingMeal.baseFat || editingMeal.fat || '');
      
      if (editingMeal.isTemplate) {
        setMQty(editingMeal.unit === 'x' ? '1' : '100')
      } else {
        setMQty(editingMeal.qty?.toString() || '');
      }
    }
  }, [editingMeal])

  const handleAdd = () => {
    if (!mName || !mCals || !mQty) return
    const qty = parseFloat(mQty) || 1
    const factor = mUnit === 'g' ? qty / 100 : qty
    
    const final = {
      name: mName,
      category: mCat,
      qty,
      unit: mUnit,
      kcal: parseFloat(((parseFloat(mCals) || 0) * factor).toFixed(1)),
      prot: parseFloat(((parseFloat(mProt) || 0) * factor).toFixed(1)),
      carbs: parseFloat(((parseFloat(mCarbs) || 0) * factor).toFixed(1)),
      fat: parseFloat(((parseFloat(mFat) || 0) * factor).toFixed(1)),
      baseCals: mCals, baseProt: mProt, baseCarbs: mCarbs, baseFat: mFat
    }

    let newMeals = editingMeal && !editingMeal.isTemplate 
      ? currentData.meals.map((m: any) => m.id === editingMeal.id ? { ...m, ...final } : m)
      : [{ id: Date.now(), ...final }, ...currentData.meals]

    const totals = newMeals.reduce((acc: any, curr: any) => ({
      c: parseFloat((acc.c + (curr.kcal || 0)).toFixed(1)), 
      p: parseFloat((acc.p + (curr.prot || 0)).toFixed(1)), 
      ch: parseFloat((acc.ch + (curr.carbs || 0)).toFixed(1)), 
      f: parseFloat((acc.f + (curr.fat || 0)).toFixed(1))
    }), { c: 0, p: 0, ch: 0, f: 0 })

    onSave({ ...currentData, meals: newMeals, calories: totals.c, protein: totals.p, carbs: totals.ch, fat: totals.f })
    reset()
  }

  const reset = () => {
    setMName(''); setMCals(''); setMProt(''); setMCarbs(''); setMFat(''); setMQty(''); onCancelEdit()
  }

  // AUTH FUNCTIE VOOR SCANNER
  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    setVerifying(true)
    const success = await verifyChatPassword(password)
    setVerifying(false)
    
    if (success) {
        setIsAuthorized(true)
        setShowAuthInput(false)
        setPassword('')
        // Direct openen na succes
        setTimeout(() => fileInputRef.current?.click(), 100)
    } else {
        alert("TOEGANG GEWEIGERD")
        setPassword('')
    }
  }

  return (
    <div className="space-y-4">
      <CategorySelector activeCat={mCat} onSelect={setMCat} />

      <div className={`${THEME.surface} ${THEME.card} border-white/5 relative`}>
        {isScanning && <div className="absolute inset-0 bg-primary/10 backdrop-blur-md z-30 flex items-center justify-center font-black text-[10px] text-white uppercase tracking-widest animate-pulse">Titan Vision Analyzing...</div>}

        <div className="flex justify-between items-center mb-4">
          <h3 className="text-[10px] font-black text-primary uppercase italic">{editingMeal ? 'Hoeveelheid Aanpassen' : 'Quick Log'}</h3>
          
          {/* SCANNER KNOP MET SLOTJE LOGICA */}
          {!editingMeal && (
             isAuthorized ? (
                // OPEN: Gewone knop
                <button onClick={() => fileInputRef.current?.click()} className="p-2 px-3 rounded-lg text-[9px] font-black uppercase bg-zinc-800 border border-white/5 transition-all hover:bg-zinc-700">
                    📷 Snel Scannen
                </button>
             ) : (
                // GESLOTEN: Toon slot of input veld
                showAuthInput ? (
                    <form onSubmit={handleUnlock} className="flex gap-1 animate-in slide-in-from-right-2">
                        <input 
                            type="password" 
                            autoFocus
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="CODE.."
                            className="w-20 bg-black border border-amber-500/50 rounded-lg px-2 text-[10px] text-white outline-none focus:border-amber-500 transition-colors placeholder:text-zinc-700"
                        />
                        <button type="submit" disabled={verifying} className="px-3 bg-amber-500 text-black text-[10px] font-black rounded-lg hover:bg-amber-400">
                            {verifying ? '...' : '🔓'}
                        </button>
                    </form>
                ) : (
                    <button onClick={() => setShowAuthInput(true)} className="p-2 px-3 rounded-lg text-[9px] font-black uppercase bg-zinc-900 border border-amber-500/30 text-amber-600 hover:text-amber-500 hover:border-amber-500/60 transition-all flex items-center gap-2">
                        🔒 Scan
                    </button>
                )
             )
          )}
          
          <input type="file" ref={fileInputRef} onChange={async (e) => {
            const file = e.target.files?.[0]; if (!file) return
            setIsScanning(true)
            const res = await analyzeNutritionLabel(await new Promise(r => { const rd = new FileReader(); rd.onload = () => r(rd.result as string); rd.readAsDataURL(file); }))
            if (res?.data) {
              setMName(res.data.name.toUpperCase()); setMCals(res.data.kcal.toString()); setMProt(res.data.protein.toString()); setMCarbs(res.data.carbs.toString()); setMFat(res.data.fat.toString());
              setMQty(res.data.isEstimate ? "1" : "100"); setMUnit(res.data.isEstimate ? "x" : "g");
            }
            setIsScanning(false)
          }} accept="image/*" className="hidden" />
        </div>

        <div className="space-y-3">
          <input type="text" value={mName} onChange={e => setMName(e.target.value)} placeholder="Product naam..." className={THEME.input + " py-3 text-xs font-bold uppercase"} />
          
          <div className="bg-black/40 p-4 rounded-2xl border border-white/5 space-y-4">
            <div className="flex justify-between items-center">
               <label className="text-[9px] font-black text-zinc-500 uppercase">Hoeveelheid</label>
               <div className="flex bg-zinc-900 rounded-lg p-0.5 border border-white/5">
                <button onClick={() => setMUnit('g')} className={`px-3 py-1 rounded-md text-[8px] font-bold uppercase ${mUnit === 'g' ? 'bg-zinc-700 text-white' : 'text-zinc-600'}`}>Gram</button>
                <button onClick={() => setMUnit('x')} className={`px-3 py-1 rounded-md text-[8px] font-bold uppercase ${mUnit === 'x' ? 'bg-zinc-700 text-white' : 'text-zinc-600'}`}>Stuks</button>
               </div>
            </div>
            <input type="number" step="any" value={mQty} onChange={e => setMQty(e.target.value)} placeholder={mUnit === 'g' ? "bv. 150" : "bv. 2"} className="w-full bg-transparent text-4xl font-black text-white text-center outline-none" autoFocus />
          </div>

          <div className="grid grid-cols-4 gap-2 opacity-60 hover:opacity-100 transition-opacity">
            {[['kcal', mCals, setMCals], ['eiwit', mProt, setMProt], ['koolh', mCarbs, setMCarbs], ['vet', mFat, setMFat]].map(([label, val, set]: any) => (
              <div key={label}>
                <p className="text-[6px] font-black text-zinc-600 uppercase text-center mb-1">{label} (base)</p>
                <input type="number" step="any" value={val} onChange={e => set(e.target.value)} className={THEME.input + " text-center text-[10px] font-mono py-2"} />
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2">
            <button onClick={handleAdd} className={THEME.btnPrimary + " flex-1 py-4 uppercase text-[10px] tracking-widest"}>
              {editingMeal ? 'Log Bijwerken' : 'Toevoegen aan Dag'}
            </button>
            {editingMeal && <button onClick={reset} className="px-6 bg-zinc-800 rounded-xl text-[10px] font-black uppercase transition-all active:scale-95">✕</button>}
          </div>
        </div>
      </div>
    </div>
  )
}