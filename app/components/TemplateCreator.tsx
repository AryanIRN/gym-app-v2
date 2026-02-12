'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

interface TemplateCreatorProps {
  onSave: () => void
  currentUser: string
  initialData?: any
}

export default function TemplateCreator({ onSave, currentUser, initialData }: TemplateCreatorProps) {
  const [templateNaam, setTemplateNaam] = useState(initialData?.naam || '')
  const [gekozenOefeningen, setGekozenOefeningen] = useState<any[]>([])
  const [alleOefeningen, setAlleOefeningen] = useState<any[]>([])
  
  // Filters
  const [categories, setCategories] = useState<string[]>([])
  const [selCat, setSelCat] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('oefeningen').select('*').order('naam')
      if (data) {
        setAlleOefeningen(data)
        
        // Haal alleen unieke categorieën op
        const uniqueCats = Array.from(new Set(data.map((o: any) => o.categorie))).filter(Boolean) as string[]
        setCategories(uniqueCats)

        if (initialData?.template_oefeningen) {
            const mapped = initialData.template_oefeningen.map((to: any) => ({
                naam: to.oefening_naam,
                categorie: to.categorie
            }))
            setGekozenOefeningen(mapped)
        }
      }
    }
    load()
  }, [initialData])

  const voegToe = (oef: any) => {
    if (!gekozenOefeningen.find(o => o.naam === oef.naam)) {
      setGekozenOefeningen([...gekozenOefeningen, oef])
    }
  }

  const opslaan = async () => {
    if (!templateNaam || gekozenOefeningen.length === 0) return alert("Naam en oefeningen verplicht!")
    setIsSaving(true)
    try {
      let templateId = initialData?.id
      if (initialData) {
          await supabase.from('templates').update({ naam: templateNaam }).eq('id', initialData.id)
          await supabase.from('template_oefeningen').delete().eq('template_id', initialData.id)
      } else {
          const { data, error } = await supabase
            .from('templates')
            .insert([{ naam: templateNaam, username: currentUser }])
            .select().single()
          if (error) throw error
          templateId = data.id
      }

      const oefeningenData = gekozenOefeningen.map((oef, index) => ({
        template_id: templateId,
        oefening_naam: oef.naam,
        categorie: oef.categorie,
        volgorde: index
      }))

      await supabase.from('template_oefeningen').insert(oefeningenData)
      onSave()
    } catch (err) {
      alert("Fout bij opslaan")
    } finally {
      setIsSaving(false)
    }
  }

  // Filter logica op basis van Categorie en Zoekterm
  const filtered = alleOefeningen.filter(o => {
    const matchesCat = selCat ? o.categorie === selCat : true
    const matchesSearch = o.naam.toLowerCase().includes(search.toLowerCase())
    return matchesCat && matchesSearch
  })

  return (
    <div className={`${THEME.card} ${THEME.surface} border-dashed border-zinc-700 space-y-6 mb-8 animate-in fade-in zoom-in-95`}>
      <div className="text-center">
        <h3 className={THEME.textMuted}>{initialData ? 'Schema Bewerken' : 'Nieuw Schema Bouwen'}</h3>
      </div>
      
      <div className="space-y-4">
        <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">1. Schema Naam</label>
        <input 
          type="text" placeholder="bijv. Push Day Alpha..." 
          value={templateNaam} onChange={e => setTemplateNaam(e.target.value)}
          className={THEME.input}
        />
      </div>

      <div className="space-y-4 pt-4 border-t border-white/5">
        <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">2. Oefeningen Selecteren</label>
        
        {/* Categorie Filter */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button 
            onClick={() => setSelCat(null)}
            className={`px-3 py-1.5 rounded-lg text-[9px] font-bold uppercase transition-all whitespace-nowrap ${!selCat ? 'bg-blue-600 text-white' : 'bg-white/5 text-zinc-500'}`}
          >
            Alle Secties
          </button>
          {categories.map(c => (
            <button 
              key={c} onClick={() => setSelCat(c)}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-bold uppercase whitespace-nowrap transition-all ${selCat === c ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.3)]' : 'bg-white/5 text-zinc-500'}`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <input 
            type="text" placeholder="Zoek op naam..." 
            value={search} onChange={e => setSearch(e.target.value)}
            className={THEME.input + " py-3 text-xs"}
          />
          
          <div className="grid grid-cols-1 gap-1 max-h-64 overflow-y-auto pr-2 custom-scrollbar border border-white/5 rounded-xl bg-black/20 p-1">
            {filtered.map(o => {
              const isGeselecteerd = gekozenOefeningen.find(x => x.naam === o.naam);
              return (
                <button 
                  key={o.id} 
                  onClick={() => voegToe(o)}
                  disabled={!!isGeselecteerd}
                  className={`w-full p-3 text-left rounded-lg text-[11px] font-bold border transition-all flex justify-between items-center group
                    ${isGeselecteerd 
                      ? 'bg-blue-600/10 border-blue-500/20 text-blue-500 opacity-50 cursor-default' 
                      : 'bg-white/5 border-transparent hover:border-white/10 text-zinc-300 hover:bg-white/10'}`}
                >
                  <div className="flex flex-col">
                    <span>{o.naam}</span>
                    <span className="text-[8px] opacity-40 uppercase tracking-tighter">{o.categorie}</span>
                  </div>
                  <span>{isGeselecteerd ? '✓' : '+'}</span>
                </button>
              )
            })}
            {filtered.length === 0 && (
                <p className="text-center py-10 text-[10px] text-zinc-600 uppercase italic">Geen resultaten</p>
            )}
          </div>
        </div>
      </div>

      {/* Gekozen items (De 'Winkelwagen') */}
      <div className="space-y-3 pt-4 border-t border-white/5">
        <div className="flex justify-between items-center">
            <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">3. Gekozen Oefeningen ({gekozenOefeningen.length})</label>
            {gekozenOefeningen.length > 0 && (
                <button onClick={() => setGekozenOefeningen([])} className="text-[8px] font-black text-red-500 uppercase">Clear All</button>
            )}
        </div>
        <div className="flex flex-wrap gap-2 min-h-[40px]">
          {gekozenOefeningen.map((o, i) => (
            <div key={i} className="bg-blue-600 text-white pl-3 pr-1 py-1 rounded-lg flex items-center gap-2 animate-in fade-in slide-in-from-left-2 shadow-lg shadow-blue-900/20">
              <span className="text-[10px] font-black">{o.naam}</span>
              <button 
                onClick={() => setGekozenOefeningen(gekozenOefeningen.filter((_, idx) => idx !== i))} 
                className="w-6 h-6 hover:bg-black/20 rounded flex items-center justify-center transition-colors"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      <button 
        onClick={opslaan} 
        disabled={isSaving || !templateNaam || gekozenOefeningen.length === 0}
        className={`${THEME.btnPrimary} w-full py-4 mt-4 shadow-[0_0_30px_rgba(37,99,235,0.2)]`}
      >
        {isSaving ? 'Bezig met smeden...' : initialData ? 'Wijzigingen Opslaan' : 'Titan Schema Opslaan 💾'}
      </button>
    </div>
  )
}