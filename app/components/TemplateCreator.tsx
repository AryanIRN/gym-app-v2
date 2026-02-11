'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

export default function TemplateCreator({ onSave }: { onSave: () => void }) {
  const [templateNaam, setTemplateNaam] = useState('')
  const [gekozenOefeningen, setGekozenOefeningen] = useState<any[]>([])
  const [alleOefeningen, setAlleOefeningen] = useState<any[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [selCat, setSelCat] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('oefeningen').select('*').order('naam')
      if (data) {
        setAlleOefeningen(data)
        // Haal unieke categorieën uit de database
        const uniqueCats = Array.from(new Set(data.map((o: any) => o.categorie))).filter(Boolean) as string[]
        setCategories(uniqueCats)
      }
    }
    load()
  }, [])

  const voegToe = (oef: any) => {
    if (!gekozenOefeningen.find(o => o.naam === oef.naam)) {
      setGekozenOefeningen([...gekozenOefeningen, oef])
    }
    setSearch('')
  }

  const opslaan = async () => {
    if (!templateNaam || gekozenOefeningen.length === 0) return alert("Naam en oefeningen verplicht!")
    setIsSaving(true)
    try {
      const { data: template, error: tErr } = await supabase.from('templates').insert([{ naam: templateNaam }]).select().single()
      if (tErr) throw tErr

      const oefeningenData = gekozenOefeningen.map((oef, index) => ({
        template_id: template.id,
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

  // Filter logica: filter op categorie ÉN op zoekterm
  const filtered = alleOefeningen.filter(o => {
    const matchesCat = selCat ? o.categorie === selCat : true
    const matchesSearch = o.naam.toLowerCase().includes(search.toLowerCase())
    return matchesCat && matchesSearch
  })

  return (
    <div className={`${THEME.card} ${THEME.surface} border-dashed border-zinc-700 space-y-6 mb-8`}>
      <div className="text-center">
        <h3 className={THEME.textMuted}>Template Builder</h3>
        <p className="text-[10px] text-zinc-600 font-bold uppercase mt-1 text-center">Stel je nieuwe routine samen</p>
      </div>
      
      {/* 1. Template Naam */}
      <input 
        type="text" placeholder="Naam van je schema..." 
        value={templateNaam} onChange={e => setTemplateNaam(e.target.value)}
        className={THEME.input}
      />

      <div className="space-y-4 pt-4 border-t border-white/5">
        <p className={THEME.textMuted}>Stap 1: Kies Categorie</p>
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button 
            onClick={() => setSelCat(null)}
            className={`px-4 py-2 rounded-xl text-[9px] font-bold uppercase transition-all ${!selCat ? 'bg-blue-600 text-white' : 'bg-white/5 text-zinc-500'}`}
          >
            Alles
          </button>
          {categories.map(c => (
            <button 
              key={c} onClick={() => setSelCat(c)}
              className={`px-4 py-2 rounded-xl text-[9px] font-bold uppercase whitespace-nowrap transition-all ${selCat === c ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.3)]' : 'bg-white/5 text-zinc-500'}`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* 2. Oefening Selectie */}
        <p className={THEME.textMuted}>Stap 2: Voeg Oefeningen toe</p>
        <div className="space-y-3">
          <input 
            type="text" placeholder={`Zoek in ${selCat || 'alle oefeningen'}...`} 
            value={search} onChange={e => setSearch(e.target.value)}
            className={THEME.input + " py-3 text-xs"}
          />
          
          <div className="grid grid-cols-1 gap-1 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
            {filtered.slice(0, 20).map(o => (
              <button 
                key={o.id} onClick={() => voegToe(o)}
                className="w-full p-3 text-left bg-white/5 hover:bg-blue-600/20 rounded-xl text-[11px] font-bold text-zinc-300 border border-transparent hover:border-blue-500/30 transition-all flex justify-between items-center group"
              >
                <span>{o.naam}</span>
                <span className="text-blue-500 opacity-0 group-hover:opacity-100">+</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Geselecteerde lijst */}
      {gekozenOefeningen.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-white/5">
          <p className={THEME.textMuted}>Jouw Selectie ({gekozenOefeningen.length})</p>
          <div className="flex flex-wrap gap-2">
            {gekozenOefeningen.map(o => (
              <div key={o.id} className="bg-zinc-800 border border-white/10 pl-3 pr-1 py-1 rounded-lg flex items-center gap-2">
                <span className="text-[10px] font-bold text-zinc-200">{o.naam}</span>
                <button 
                  onClick={() => setGekozenOefeningen(gekozenOefeningen.filter(x => x.id !== o.id))}
                  className="w-6 h-6 flex items-center justify-center text-red-500/50 hover:text-red-500 transition-colors"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <button 
        onClick={opslaan} disabled={isSaving || !templateNaam || gekozenOefeningen.length === 0}
        className={`${THEME.btnPrimary} w-full py-4 mt-4 disabled:opacity-20 disabled:grayscale`}
      >
        {isSaving ? 'Bezig met opslaan...' : 'Schema Definitief Opslaan 💾'}
      </button>
    </div>
  )
}