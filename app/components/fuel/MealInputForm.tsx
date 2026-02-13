'use client'
import { useState, useEffect, useRef } from 'react'
import { THEME } from '@/lib/theme'
import { analyzeNutritionLabel } from '@/app/actions'
import { supabase } from '@/lib/supabase'
import { CategorySelector } from './CategorySelector'

// --- HELPER: AFBEELDING COMPRIMEREN ---
const compressImage = (base64Str: string): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image()
    img.src = base64Str
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const MAX_WIDTH = 1024 
      const MAX_HEIGHT = 1024
      let width = img.width
      let height = img.height

      if (width > height) {
        if (width > MAX_WIDTH) {
          height *= MAX_WIDTH / width
          width = MAX_WIDTH
        }
      } else {
        if (height > MAX_HEIGHT) {
          width *= MAX_HEIGHT / height
          height = MAX_HEIGHT
        }
      }
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx?.drawImage(img, 0, 0, width, height)
      resolve(canvas.toDataURL('image/jpeg', 0.7))
    }
  })
}

interface Ingredient {
  name: string
  amount: string
}

// NIEUWE PROPS: isAuthorized & onRequestAuth toegevoegd
export function MealInputForm({ currentUser, onSave, currentData, editingMeal, onCancelEdit, onTemplateAdded, isAuthorized, onRequestAuth }: any) {
  const [mName, setMName] = useState('')
  const [mCals, setMCals] = useState('')
  const [mProt, setMProt] = useState('')
  const [mCarbs, setMCarbs] = useState('')
  const [mFat, setMFat] = useState('')
  const [mCat, setMCat] = useState('ontbijt')
  const [mQty, setMQty] = useState('')
  const [mUnit, setMUnit] = useState<'g' | 'x'>('g')
  const [isScanning, setIsScanning] = useState(false)
  const [detectedIngredients, setDetectedIngredients] = useState<Ingredient[]>([])
  
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editingMeal) {
      setMName(editingMeal.name || '');
      setMCat(editingMeal.category || 'ontbijt');
      setMQty(editingMeal.qty?.toString() || '');
      setMUnit(editingMeal.unit || 'g');
      setMCals(editingMeal.baseCals || editingMeal.kcal || '');
      setMProt(editingMeal.baseProt || editingMeal.prot || editingMeal.protein || '');
      setMCarbs(editingMeal.baseCarbs || editingMeal.carbs || editingMeal.carb || '');
      setMFat(editingMeal.baseFat || editingMeal.fat || '');
      setDetectedIngredients([]);
    }
  }, [editingMeal])

  const reset = () => {
    setMName(''); setMCals(''); setMProt(''); setMCarbs(''); setMFat(''); setMQty(''); 
    setDetectedIngredients([]); onCancelEdit()
  }

  const handleAdd = () => {
    if (!mName || !mCals) return
    const qty = parseFloat(mQty) || 1
    const factor = mUnit === 'g' ? qty / 100 : qty
    
    const final = {
      kcal: Math.round((parseFloat(mCals) || 0) * factor),
      prot: Math.round((parseFloat(mProt) || 0) * factor),
      carbs: Math.round((parseFloat(mCarbs) || 0) * factor),
      fat: Math.round((parseFloat(mFat) || 0) * factor)
    }

    let notePrefix = '';
    if (detectedIngredients.length > 0) {
      const ingredientsString = detectedIngredients
        .map(i => `${i.name || 'Onbekend'} (${i.amount || '?'})`)
        .join(', ');
      notePrefix = `[TITAN SCAN: ${ingredientsString}] `;
    }

    let newMeals = editingMeal && !editingMeal.isTemplate 
      ? currentData.meals.map((m: any) => m.id === editingMeal.id ? { ...m, ...final, name: mName, category: mCat, qty, unit: mUnit, baseCals: mCals, baseProt: mProt, baseCarbs: mCarbs, baseFat: mFat, notitie: notePrefix + (m.notitie || '') } : m)
      : [{ id: Date.now(), name: mName, category: mCat, qty, unit: mUnit, ...final, baseCals: mCals, baseProt: mProt, baseCarbs: mCarbs, baseFat: mFat, notitie: notePrefix }, ...currentData.meals]

    const totals = newMeals.reduce((acc: any, curr: any) => ({
      c: acc.c + (curr.kcal || 0), 
      p: acc.p + (curr.prot || 0), 
      ch: acc.ch + (curr.carbs || 0), 
      f: acc.f + (curr.fat || 0)
    }), { c: 0, p: 0, ch: 0, f: 0 })

    onSave({ ...currentData, meals: newMeals, calories: totals.c, protein: totals.p, carbs: totals.ch, fat: totals.f })
    reset()
  }

  const handleScanClick = () => {
    if (isAuthorized) {
        // Als we al ingelogd zijn -> Open camera
        fileInputRef.current?.click()
    } else {
        // Zo niet -> Vraag om wachtwoord
        onRequestAuth()
    }
  }

  const handleScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    setIsScanning(true)
    setDetectedIngredients([])
    
    const reader = new FileReader()
    reader.onloadend = async () => {
      const originalBase64 = reader.result as string
      const compressedBase64 = await compressImage(originalBase64)
      const res = await analyzeNutritionLabel(compressedBase64)
      
      if (res && res.data) {
        setMName(res.data.name.toUpperCase());
        setMCals(res.data.kcal.toString());
        setMProt(res.data.protein.toString());
        setMCarbs(res.data.carbs.toString());
        setMFat(res.data.fat.toString());

        if (res.data.isEstimate) {
          setMQty("1"); 
          setMUnit("x");
          if (res.data.detected_ingredients) {
            setDetectedIngredients(res.data.detected_ingredients);
          }
        } else {
          setMQty("100");
          setMUnit("g");
        }
      }
      setIsScanning(false)
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-4">
      <CategorySelector activeCat={mCat} onSelect={setMCat} />

      <div className={`${THEME.surface} ${THEME.card} border-white/5 relative overflow-hidden`}>
        {isScanning && (
          <div className="absolute inset-0 bg-primary/20 backdrop-blur-md z-30 flex flex-col items-center justify-center font-black text-[10px] text-white animate-pulse uppercase tracking-widest">
            <div className="w-2 h-2 bg-white rounded-full animate-bounce mb-3 shadow-[0_0_10px_white]" />
            Titan Vision Analyzing...
          </div>
        )}

        <div className="flex justify-between items-center mb-4">
          <h3 className="text-[10px] font-black text-primary uppercase italic tracking-wider">
            {editingMeal && !editingMeal.isTemplate ? 'Wijzig Maaltijd' : `Log ${mCat}`}
          </h3>
          {!editingMeal && (
            <button 
                onClick={handleScanClick} // GEWIJZIGD: Checkt nu auth
                className={`p-2 px-3 rounded-lg text-[9px] font-black uppercase transition-all flex items-center gap-2 border border-white/5 ${isAuthorized ? 'bg-zinc-800 hover:text-primary' : 'bg-zinc-900 text-zinc-500'}`}
            >
              <span>{isAuthorized ? '📷' : '🔒'}</span> Scan Board / Label
            </button>
          )}
          
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleScan} 
            accept="image/*" 
            className="hidden" 
          />
        </div>

        <div className="space-y-3">
          {detectedIngredients.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2 animate-in fade-in slide-in-from-left-3 duration-500">
              {detectedIngredients.map((ing, i) => (
                <div key={i} className="bg-primary/10 border border-primary/30 px-2.5 py-1.5 rounded-lg flex flex-col">
                    <p className="text-[7px] font-black text-primary uppercase leading-none mb-0.5">{ing.name}</p>
                    <p className="text-[9px] font-bold text-white leading-none">{ing.amount}</p>
                </div>
              ))}
            </div>
          )}

          <input type="text" value={mName} onChange={e => setMName(e.target.value)} placeholder="Wat heb je gegeten?" className={THEME.input + " py-3 text-xs font-bold uppercase"} />
          
          <div className="flex gap-2">
            <input type="number" value={mQty} onChange={e => setMQty(e.target.value)} placeholder="Aantal / Gram" className={THEME.input + " py-3 text-center text-xs flex-1 border-primary/20 font-mono"} />
            <div className="flex bg-black/20 rounded-xl p-1 border border-white/5">
              <button onClick={() => setMUnit('g')} className={`px-4 rounded-lg text-[9px] font-black uppercase transition-all ${mUnit === 'g' ? 'bg-zinc-700 text-white' : 'text-zinc-500'}`}>Gram</button>
              <button onClick={() => setMUnit('x')} className={`px-4 rounded-lg text-[9px] font-black uppercase transition-all ${mUnit === 'x' ? 'bg-zinc-700 text-white' : 'text-zinc-500'}`}>Stuks</button>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[{id:'kcal',v:mCals,s:setMCals},{id:'eiwit',v:mProt,s:setMProt},{id:'koolh',v:mCarbs,s:setMCarbs},{id:'vet',v:mFat,s:setMFat}].map(f => (
              <div key={f.id} className="relative">
                <input type="number" value={f.v} onChange={e => f.s(e.target.value)} placeholder="0" className={THEME.input + " py-3 text-center text-[10px] font-mono"} />
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[6px] text-zinc-500 font-black uppercase tracking-tighter">{f.id}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-1">
            <button onClick={handleAdd} className="flex-1 bg-primary text-white py-3.5 rounded-xl font-black text-xs shadow-lg shadow-primary/20 uppercase active:scale-95 transition-all tracking-widest">
              {editingMeal && !editingMeal.isTemplate ? 'Update Log' : 'Save to Log'}
            </button>
            {mName && !editingMeal && (
              <button onClick={async () => {
                await supabase.from('meal_templates').insert({ 
                  username: currentUser, name: mName, kcal: parseInt(mCals)||0, protein: parseInt(mProt)||0, carbs: parseInt(mCarbs)||0, fat: parseInt(mFat)||0 
                });
                onTemplateAdded(); alert("Bewaard in bieb!");
              }} className="px-4 bg-zinc-900 border border-white/10 rounded-xl hover:text-primary transition-colors text-lg">💾</button>
            )}
            {editingMeal && <button onClick={reset} className="px-4 bg-zinc-800 rounded-xl text-[10px] font-black uppercase">✕</button>}
          </div>
        </div>
      </div>
    </div>
  )
}