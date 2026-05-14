'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { Reorder, useDragControls, AnimatePresence, motion } from 'framer-motion'
import {
  GripVertical,
  Plus,
  Search,
  Trash2,
  Save,
  LayoutList,
  ChevronDown
} from 'lucide-react'
import NewExerciseModal from './NewExerciseModal'

interface TemplateCreatorProps {
  onSave: () => void
  currentUser: string
  initialData?: any
}

const generateId = () => Math.random().toString(36).substring(2, 11)

export default function TemplateCreator({ onSave, currentUser, initialData }: TemplateCreatorProps) {
  const [templateNaam, setTemplateNaam] = useState(initialData?.naam || '')
  const [gekozenOefeningen, setGekozenOefeningen] = useState<any[]>([])
  const [alleOefeningen, setAlleOefeningen] = useState<any[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [selCat, setSelCat] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [foutmelding, setFoutmelding] = useState<string | null>(null)
  const [showNewExerciseModal, setShowNewExerciseModal] = useState(false)

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('oefeningen').select('*').order('naam')
      if (data) {
        setAlleOefeningen(data)
        const uniqueCats = Array.from(new Set(data.map((o: any) => o.categorie))).filter(Boolean) as string[]
        setCategories(uniqueCats)

        if (initialData?.template_oefeningen) {
          const sorted = [...initialData.template_oefeningen].sort((a, b) => a.volgorde - b.volgorde)
          setGekozenOefeningen(sorted.map((to: any) => ({
            id: generateId(),
            naam: to.oefening_naam,
            categorie: to.categorie
          })))
        }
      }
    }
    load()
  }, [initialData])

  const filtered = useMemo(() => {
    return alleOefeningen.filter(o => {
      const matchesCat = selCat ? o.categorie === selCat : true
      const matchesSearch = o.naam.toLowerCase().includes(search.toLowerCase())
      return matchesCat && matchesSearch
    })
  }, [alleOefeningen, selCat, search])

  const voegToe = (oef: any) => {
    if (!gekozenOefeningen.find(o => o.naam === oef.naam)) {
      setGekozenOefeningen([...gekozenOefeningen, { ...oef, id: generateId() }])
      if (foutmelding === "KIES MINIMAAL ÉÉN OEFENING") setFoutmelding(null)
    }
  }

  const opslaan = async () => {
    if (!templateNaam) return setFoutmelding("NAAM VAN SCHEMA ONTBREEKT")
    if (gekozenOefeningen.length === 0) return setFoutmelding("KIES MINIMAAL ÉÉN OEFENING")
    setFoutmelding(null)
    setIsSaving(true)
    try {
      let templateId = initialData?.id
      if (initialData) {
        const { error: updErr } = await supabase.from('templates').update({ naam: templateNaam }).eq('id', initialData.id)
        if (updErr) throw updErr
        const { error: delErr } = await supabase.from('template_oefeningen').delete().eq('template_id', initialData.id)
        if (delErr) throw delErr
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

      const { error: insErr } = await supabase.from('template_oefeningen').insert(oefeningenData)
      if (insErr) throw insErr
      onSave()
    } catch (err) {
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className={`${THEME.card} ${THEME.surface} space-y-6 mb-8 border-white/5`}>
      
      {/* HEADER */}
      <div className="flex items-center gap-3 border-b border-white/5 pb-4">
        <LayoutList size={18} className="text-primary" />
        <h3 className="text-xs font-bold text-white uppercase tracking-widest">
          {initialData ? 'Schema aanpassen' : 'Nieuw schema maken'}
        </h3>
      </div>
      
      {/* NAAM INVOER */}
      <div className="space-y-2">
        <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider ml-1">Naam van schema</label>
        <input 
          type="text" 
          placeholder="BIJV. BLAUW PROTOCOL, PUSH DAY..." 
          value={templateNaam} 
          onChange={e => { setTemplateNaam(e.target.value.toUpperCase()); if (foutmelding === "NAAM VAN SCHEMA ONTBREEKT") setFoutmelding(null); }}
          className={`${THEME.input} py-4 text-[10px] font-bold uppercase tracking-widest transition-colors ${foutmelding === "NAAM VAN SCHEMA ONTBREEKT" ? 'border-red-500 bg-red-500/5 ring-1 ring-red-500/50' : ''}`}
        />
      </div>

      {/* OEFENINGEN ZOEKEN */}
      <div className="space-y-4 pt-2">
        <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider ml-1">Oefeningen toevoegen</label>
        
        {/* Categorie Filter */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
          <button 
            onClick={() => setSelCat(null)}
            className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase whitespace-nowrap transition-all ${!selCat ? 'bg-primary text-white' : 'bg-white/5 text-neutral-500'}`}
          >Alle</button>
          {categories.map(cat => (
            <button 
              key={cat} 
              onClick={() => setSelCat(selCat === cat ? null : cat)}
              className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase whitespace-nowrap transition-all ${selCat === cat ? 'bg-primary text-white' : 'bg-white/5 text-neutral-500'}`}
            >{cat}</button>
          ))}
        </div>

        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-600" size={14} />
          <input 
            type="text" 
            placeholder="ZOEK OEFENING..." 
            value={search} 
            onChange={e => setSearch(e.target.value)} 
            className={THEME.input + " py-3 pl-11 text-[10px] font-bold uppercase"} 
          />
        </div>
        
        <div className="grid grid-cols-1 gap-1 max-h-40 overflow-y-auto border border-white/5 rounded-xl bg-black/20 p-1.5 no-scrollbar">
          {filtered.slice(0, 15).map(o => (
            <button
              key={o.id}
              onClick={() => voegToe(o)}
              className="w-full p-2.5 text-left rounded-lg text-[10px] font-bold hover:bg-white/5 flex justify-between items-center text-neutral-400 hover:text-white transition-all group"
            >
              <span className="uppercase">{o.naam}</span>
              <Plus size={14} className="text-primary" />
            </button>
          ))}
          {filtered.length === 0 && (
            <button
              type="button"
              onClick={() => setShowNewExerciseModal(true)}
              className="w-full p-2.5 text-left rounded-lg text-[10px] font-black uppercase tracking-widest text-primary hover:bg-primary/10 transition-all"
            >
              + Maak nieuwe oefening{search ? `: "${search.toUpperCase()}"` : ''}
            </button>
          )}
        </div>
      </div>

      {/* GEKOZEN LIJST (SLEEPBAAR) */}
      <div className="space-y-3 pt-2">
        <div className="flex justify-between items-center px-1">
          <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider">Gekozen volgorde</label>
          <span className="text-[9px] font-bold text-neutral-600 uppercase">{gekozenOefeningen.length} items</span>
        </div>
        
        <Reorder.Group axis="y" values={gekozenOefeningen} onReorder={setGekozenOefeningen} className="space-y-2">
          <AnimatePresence mode="popLayout">
            {gekozenOefeningen.map((o, i) => (
              <OrderItem 
                key={o.id} 
                item={o} 
                index={i} 
                onRemove={() => setGekozenOefeningen(gekozenOefeningen.filter(x => x.id !== o.id))} 
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>

        {gekozenOefeningen.length === 0 && (
          <div className={`py-10 border border-dashed rounded-2xl flex flex-col items-center justify-center transition-colors ${foutmelding === "KIES MINIMAAL ÉÉN OEFENING" ? 'border-red-500/50 opacity-100 bg-red-500/5' : 'border-white/5 opacity-30'}`}>
            <p className={`text-[9px] font-bold uppercase tracking-widest ${foutmelding === "KIES MINIMAAL ÉÉN OEFENING" ? 'text-red-500' : 'text-neutral-500'}`}>Kies oefeningen hierboven</p>
          </div>
        )}
      </div>

      {/* OPSLAAN KNOP */}
      <div className="space-y-3 pt-2">
        <AnimatePresence>
          {foutmelding && (
            <motion.div 
              initial={{ opacity: 0, height: 0, scale: 0.95 }}
              animate={{ opacity: 1, height: 'auto', scale: 1 }}
              exit={{ opacity: 0, height: 0, scale: 0.95 }}
              className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-[10px] font-bold uppercase tracking-widest text-center"
            >
              {foutmelding}
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={opslaan}
          disabled={isSaving}
          className={THEME.btnPrimary + " w-full py-4 flex items-center justify-center gap-2 uppercase font-black tracking-widest text-[10px] active:scale-95 transition-all"}
        >
          {isSaving ? 'Bezig...' : <><Save size={14} /> Schema opslaan</>}
        </button>
      </div>

      <NewExerciseModal
        isOpen={showNewExerciseModal}
        initialName={search}
        existingCategories={categories}
        currentUser={currentUser}
        onCancel={() => setShowNewExerciseModal(false)}
        onCreated={async (ex) => {
          setShowNewExerciseModal(false)
          const { data } = await supabase.from('oefeningen').select('*').order('naam')
          if (data) {
            setAlleOefeningen(data)
            setCategories(Array.from(new Set(data.map((o: any) => o.categorie))).filter(Boolean) as string[])
          }
          voegToe({ naam: ex.naam, categorie: ex.categorie })
          setSearch('')
        }}
      />
    </div>
  )
}

function OrderItem({ item, index, onRemove }: { item: any, index: number, onRemove: () => void }) {
  const controls = useDragControls()

  return (
    <Reorder.Item 
      value={item} 
      dragListener={false} 
      dragControls={controls}
      className="bg-black/40 border border-white/5 rounded-xl p-3 flex items-center gap-3 group transition-colors"
    >
      <div 
        className="text-neutral-700 cursor-grab active:cursor-grabbing p-1 touch-none hover:text-neutral-500" 
        onPointerDown={(e) => controls.start(e)}
      >
        <GripVertical size={16} />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-bold text-white leading-none mb-1 uppercase truncate">{item.naam}</p>
        <p className="text-[8px] font-bold text-neutral-600 uppercase tracking-tighter">{item.categorie}</p>
      </div>

      <button 
        onClick={onRemove} 
        className="w-8 h-8 flex items-center justify-center text-neutral-700 hover:text-red-500 transition-all"
      >
        <Trash2 size={14} />
      </button>
    </Reorder.Item>
  )
}