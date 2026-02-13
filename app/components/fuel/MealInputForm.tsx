'use client'
import { useState, useEffect, useRef } from 'react'
import { THEME } from '@/lib/theme'
import { analyzeNutritionLabel } from '@/app/actions'
import { supabase } from '@/lib/supabase'
import { CategorySelector } from './CategorySelector'

export function MealInputForm({ currentUser, onSave, currentData, editingMeal, onCancelEdit, onTemplateAdded }: any) {
  const [mName, setMName] = useState('')
  const [mCals, setMCals] = useState('')
  const [mProt, setMProt] = useState('')
  const [mCarbs, setMCarbs] = useState('')
  const [mFat, setMFat] = useState('')
  const [mCat, setMCat] = useState('ontbijt')
  const [mQty, setMQty] = useState('')
  const [mUnit, setMUnit] = useState<'g' | 'x'>('g')
  const [isScanning, setIsScanning] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // FIX: Zorgt dat waarden uit Bibliotheek (protein) en Tijdlijn (prot) beide werken
  useEffect(() => {
    if (editingMeal) {
      setMName(editingMeal.name || '');
      setMCat(editingMeal.category || 'ontbijt');
      setMQty(editingMeal.qty?.toString() || '');
      setMUnit(editingMeal.unit || 'g');
      
      // Calorieën
      setMCals(editingMeal.baseCals || editingMeal.kcal || '');
      // Proteïne (checkt alle varianten)
      setMProt(editingMeal.baseProt || editingMeal.prot || editingMeal.protein || '');
      // Koolhydraten
      setMCarbs(editingMeal.baseCarbs || editingMeal.carbs || editingMeal.carb || '');
      // Vetten
      setMFat(editingMeal.baseFat || editingMeal.fat || '');
    }
  }, [editingMeal])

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

    let newMeals = editingMeal && !editingMeal.isTemplate 
      ? currentData.meals.map((m: any) => m.id === editingMeal.id ? { ...m, ...final, name: mName, category: mCat, qty, unit: mUnit, baseCals: mCals, baseProt: mProt, baseCarbs: mCarbs, baseFat: mFat } : m)
      : [{ id: Date.now(), name: mName, category: mCat, qty, unit: mUnit, ...final, baseCals: mCals, baseProt: mProt, baseCarbs: mCarbs, baseFat: mFat }, ...currentData.meals]

    const totals = newMeals.reduce((acc: any, curr: any) => ({
      c: acc.c + (curr.kcal || 0), 
      p: acc.p + (curr.prot || 0), 
      ch: acc.ch + (curr.carbs || 0), 
      f: acc.f + (curr.fat || 0)
    }), { c: 0, p: 0, ch: 0, f: 0 })

    onSave({ ...currentData, meals: newMeals, calories: totals.c, protein: totals.p, carbs: totals.ch, fat: totals.f })
    reset()
  }

  const reset = () => {
    setMName(''); setMCals(''); setMProt(''); setMCarbs(''); setMFat(''); setMQty(''); onCancelEdit()
  }

const handleScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    setIsScanning(true)
    const reader = new FileReader()
    reader.onloadend = async () => {
      const res = await analyzeNutritionLabel(reader.result as string)
      
      if (res && res.data) {
        setMName(res.data.name.toUpperCase());
        
        // Als het een schatting is van een bord eten, vullen we de macros direct in
        // en zetten we de unit op 'x' met aantal 1 (omdat de AI het totaal al heeft berekend)
        if (res.data.isEstimate) {
          setMCals(res.data.kcal.toString());
          setMProt(res.data.protein.toString());
          setMCarbs(res.data.carbs.toString());
          setMFat(res.data.fat.toString());
          setMQty("1"); // 1 maaltijd
          setMUnit("x"); 
          alert(`Titan schatting: ${res.data.name} (~${res.data.estimatedWeight}g)`);
        } else {
          // Als het een label is, vullen we de waarden per 100g in
          setMCals(res.data.kcal.toString());
          setMProt(res.data.protein.toString());
          setMCarbs(res.data.carbs.toString());
          setMFat(res.data.fat.toString());
          setMQty("100");
          setMUnit("g");
        }
      }
      setIsScanning(false)
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-4">
      <CategorySelector activeCat={mCat} onSelect={setMCat} />

      <div className={`${THEME.surface} ${THEME.card} border-white/5 relative`}>
        {isScanning && <div className="absolute inset-0 bg-primary/20 backdrop-blur-md z-30 flex items-center justify-center font-black text-[10px] text-white animate-pulse uppercase">Scanning...</div>}
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-[10px] font-black text-primary uppercase italic">{editingMeal && !editingMeal.isTemplate ? 'Wijzig Maaltijd' : `Log ${mCat}`}</h3>
          {!editingMeal && <button onClick={() => fileInputRef.current?.click()} className="bg-zinc-800 p-2 px-3 rounded-lg text-[9px] font-black uppercase hover:text-primary transition-all">📷 Scan</button>}
          <input type="file" ref={fileInputRef} onChange={handleScan} accept="image/*" capture="environment" className="hidden" />
        </div>

        <div className="space-y-3">
          <input type="text" value={mName} onChange={e => setMName(e.target.value)} placeholder="Wat heb je gegeten?" className={THEME.input + " py-3 text-xs"} />
          <div className="flex gap-2">
            <input type="number" value={mQty} onChange={e => setMQty(e.target.value)} placeholder="Aantal / Gram" className={THEME.input + " py-3 text-center text-xs flex-1 border-primary/20"} />
            <div className="flex bg-black/20 rounded-xl p-1 border border-white/5">
              <button onClick={() => setMUnit('g')} className={`px-4 rounded-lg text-[9px] font-black uppercase ${mUnit === 'g' ? 'bg-zinc-700 text-white' : 'text-zinc-600'}`}>Gram</button>
              <button onClick={() => setMUnit('x')} className={`px-4 rounded-lg text-[9px] font-black uppercase ${mUnit === 'x' ? 'bg-zinc-700 text-white' : 'text-zinc-600'}`}>Stuks</button>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[{id:'kcal',v:mCals,s:setMCals},{id:'eiwit',v:mProt,s:setMProt},{id:'koolh',v:mCarbs,s:setMCarbs},{id:'vet',v:mFat,s:setMFat}].map(f => (
              <div key={f.id} className="relative">
                <input type="number" value={f.v} onChange={e => f.s(e.target.value)} placeholder="0" className={THEME.input + " py-3 text-center text-[10px]"} />
                <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[6px] text-zinc-500 font-black uppercase">{f.id}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <button onClick={handleAdd} className="flex-1 bg-primary text-white py-3 rounded-xl font-black text-xs shadow-lg shadow-primary/20 uppercase">
              {editingMeal && !editingMeal.isTemplate ? 'Update' : 'Toevoegen'}
            </button>
            {mName && !editingMeal && (
              <button onClick={async () => {
                await supabase.from('meal_templates').insert({ 
                  username: currentUser, name: mName, kcal: parseInt(mCals)||0, protein: parseInt(mProt)||0, carbs: parseInt(mCarbs)||0, fat: parseInt(mFat)||0 
                });
                onTemplateAdded(); alert("Bewaard in bieb!");
              }} className="px-4 bg-zinc-900 border border-white/10 rounded-xl">💾</button>
            )}
            {editingMeal && <button onClick={reset} className="px-4 bg-zinc-800 rounded-xl text-xs">✕</button>}
          </div>
        </div>
      </div>
    </div>
  )
}