'use client'
import { useState, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { analyzeNutritionLabel } from '@/app/actions'

export function MealLibrary({ templates, onSelect, onRefresh, currentUser }: any) {
  const [showCreator, setShowCreator] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Form State voor nieuw product
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState('')
  const [prot, setProt] = useState('')
  const [carbs, setCarbs] = useState('')
  const [fat, setFat] = useState('')

  const handleScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return
    setIsScanning(true)
    const reader = new FileReader()
    reader.onloadend = async () => {
      const res = await analyzeNutritionLabel(reader.result as string)
      if (res?.data) {
        setName(res.data.name.toUpperCase())
        setKcal(res.data.kcal.toString())
        setProt(res.data.protein.toString())
        setCarbs(res.data.carbs.toString())
        setFat(res.data.fat.toString())
      }
      setIsScanning(false)
    }
    reader.readAsDataURL(file)
  }

  const saveProduct = async () => {
    if (!name || !kcal) return
    await supabase.from('meal_templates').insert({
      username: currentUser,
      name,
      kcal: parseFloat(kcal),
      protein: parseFloat(prot),
      carbs: parseFloat(carbs),
      fat: parseFloat(fat)
    })
    setName(''); setKcal(''); setProt(''); setCarbs(''); setFat('');
    setShowCreator(false)
    onRefresh()
  }

  // NIEUW: Functie om een product uit de bibliotheek te wissen
  const handleDeleteTemplate = async (id: number, name: string, e: React.MouseEvent) => {
    e.stopPropagation() // Voorkom dat het product ook direct geselecteerd wordt
    if (!window.confirm(`"${name}" permanent verwijderen uit je keuken?`)) return

    const { error } = await supabase
      .from('meal_templates')
      .delete()
      .eq('id', id)

    if (!error) {
      onRefresh()
    } else {
      alert("Fout bij verwijderen product.")
    }
  }

  return (
    <div className="space-y-6">
      <button 
        onClick={() => setShowCreator(!showCreator)}
        className="w-full py-4 border-2 border-dashed border-white/10 rounded-2xl text-[10px] font-black uppercase text-zinc-500 hover:text-white hover:border-white/30 transition-all"
      >
        {showCreator ? '✕ Annuleren' : '+ Nieuw Product Aanmaken'}
      </button>

      {showCreator && (
        <div className={`${THEME.surface} ${THEME.card} border-primary/30 animate-in slide-in-from-top-4`}>
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-[10px] font-black text-primary uppercase">Product Definiëren (per 100g/stuks)</h4>
            <button onClick={() => fileInputRef.current?.click()} className="p-2 bg-zinc-800 rounded-lg text-[9px] font-black uppercase flex items-center gap-2 border border-white/5">
              📷 AI Scan Label
            </button>
            <input type="file" ref={fileInputRef} onChange={handleScan} accept="image/*" className="hidden" />
          </div>

          <div className="space-y-3 relative">
            {isScanning && <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-10 flex items-center justify-center text-[10px] font-black text-white">Analyzing Label...</div>}
            <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Naam van product" className={THEME.input} />
            <div className="grid grid-cols-4 gap-2">
              {[['kcal', kcal, setKcal], ['eiwit', prot, setProt], ['koolh', carbs, setCarbs], ['vet', fat, setFat]].map(([label, val, set]: any) => (
                <div key={label}>
                  <p className="text-[7px] font-black text-zinc-500 uppercase mb-1 text-center">{label}</p>
                  <input type="number" step="any" value={val} onChange={e => set(e.target.value)} placeholder="0" className={THEME.input + " text-center font-mono text-xs"} />
                </div>
              ))}
            </div>
            <button onClick={saveProduct} className={THEME.btnPrimary + " w-full py-3 mt-2"}>Product Opslaan in Keuken</button>
          </div>
        </div>
      )}

      {/* LIJST MET BESTAANDE PRODUCTEN */}
      <div className="grid grid-cols-1 gap-2">
        <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest pl-2">Beschikbaar in je keuken</p>
        {templates.map((t: any) => (
          <button 
            key={t.id} 
            onClick={() => onSelect(t)}
            className="bg-zinc-900/50 border border-white/5 p-4 rounded-2xl flex justify-between items-center hover:border-primary/50 transition-all text-left group relative"
          >
            <div>
              <p className="text-xs font-bold text-white uppercase">{t.name}</p>
              <p className="text-[8px] text-zinc-500 font-mono mt-1 uppercase">
                {t.kcal}kcal • {t.protein}g P • {t.carbs}g C • {t.fat}g F
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              <span className="opacity-0 group-hover:opacity-100 text-primary text-[8px] font-black uppercase transition-all">Gebruik ➔</span>
              
              {/* DE VERWIJDERKNOP VOOR DE BIEB */}
              <div 
                onClick={(e) => handleDeleteTemplate(t.id, t.name, e)}
                className="p-2 bg-red-500/10 text-red-500 rounded-lg border border-red-500/20 hover:bg-red-500 hover:text-white transition-all"
              >
                <span className="text-[10px]">✕</span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}