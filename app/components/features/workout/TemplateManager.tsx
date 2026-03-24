'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import TemplateCreator from './TemplateCreator'
import { Plus, ChevronRight, Trash2, Pencil, Clock, History } from 'lucide-react'

export default function TemplateManager({ selectedDate, onApply, currentUser }: any) {
  const [templates, setTemplates] = useState<any[]>([])
  const [isCreating, setIsCreating] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<any | null>(null)
  const [isApplying, setIsApplying] = useState<number | null>(null)

  const fetchTemplates = async () => {
    const { data } = await supabase
      .from('templates')
      .select('*, template_oefeningen(*)')
      .eq('username', currentUser)
      .order('naam')
      .order('volgorde', { foreignTable: 'template_oefeningen', ascending: true })
    if (data) setTemplates(data)
  }

  useEffect(() => { fetchTemplates() }, [currentUser])

  const deleteTemplate = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation() 
    if (!confirm("Dit schema permanent verwijderen?")) return
    await supabase.from('templates').delete().eq('id', id)
    fetchTemplates()
  }

  const handleEdit = (template: any, e: React.MouseEvent) => {
    e.stopPropagation() 
    setEditingTemplate(template)
    setIsCreating(true)
  }

  const applyTemplate = async (template: any) => {
    if (isApplying) return
    setIsApplying(template.id)
    const logsToInsert = []
    for (const oef of template.template_oefeningen) {
      const { data: lastLog } = await supabase
        .from('logs').select('sets_data')
        .eq('oefening_naam', oef.oefening_naam).eq('username', currentUser)
        .lt('datum', selectedDate).order('datum', { ascending: false }).limit(1)

      logsToInsert.push({ 
        oefening_naam: oef.oefening_naam, categorie: oef.categorie, 
        datum: selectedDate, username: currentUser, 
        sets_data: lastLog?.[0]?.sets_data || [{ gewicht: 0, reps: 0 }] 
      })
    }
    const { data: inserted, error } = await supabase.from('logs').insert(logsToInsert).select('*')
    if (!error && inserted) onApply(inserted)
    setIsApplying(null)
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center px-2">
        <div>
           <h3 className="text-white text-xs font-bold uppercase tracking-widest">Jouw Schema's</h3>
           <p className="text-[10px] text-neutral-500">Klik op de kaart om toe te voegen</p>
        </div>
        <button onClick={() => { setIsCreating(!isCreating); setEditingTemplate(null); }} className={THEME.btnPrimary + " py-2 px-4 text-[10px]"}>
          {isCreating ? 'Sluit' : '+ Nieuw'}
        </button>
      </div>

      {/* --- UITLEG SECTIE --- */}
      {!isCreating && (
        <div className="mx-2 p-5 bg-white/[0.02] border border-white/5 rounded-[1.8rem] space-y-4">
            <div className="flex items-start gap-3">
                <div className="mt-1 text-primary">
                    <Clock size={16} />
                </div>
                <div>
                    <p className="text-[10px] font-bold text-neutral-200 uppercase tracking-wide">Bespaar tijd</p>
                    <p className="text-[10px] text-neutral-500 leading-relaxed">Start direct met je volledige routine zonder elke oefening los te hoeven zoeken.</p>
                </div>
            </div>
            <div className="flex items-start gap-3">
                <div className="mt-1 text-blue-400">
                    <History size={16} />
                </div>
                <div>
                    <p className="text-[10px] font-bold text-neutral-200 uppercase tracking-wide">Data overname</p>
                    <p className="text-[10px] text-neutral-500 leading-relaxed">We vullen automatisch je <b>laatste gewichten en reps</b> in als je een schema toevoegt.</p>
                </div>
            </div>
        </div>
      )}

      {isCreating && (
        <TemplateCreator 
          currentUser={currentUser} 
          initialData={editingTemplate}
          onSave={() => { setIsCreating(false); setEditingTemplate(null); fetchTemplates(); }} 
        />
      )}

      {/* LIST */}
      <div className="grid grid-cols-1 gap-3">
        {!isCreating && templates.map(t => (
          <div 
            key={t.id} 
            onClick={() => applyTemplate(t)} 
            className="group relative bg-neutral-900/40 border border-white/5 rounded-[1.8rem] hover:border-primary/40 transition-all active:scale-[0.98] cursor-pointer overflow-hidden"
          >
            {isApplying === t.id && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center">
                    <span className="text-[10px] font-black text-primary animate-pulse uppercase tracking-widest">Inladen...</span>
                </div>
            )}

            <div className="p-5 flex justify-between items-center">
              <div className="flex items-center gap-4 flex-1">
                <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-neutral-600 group-hover:text-primary transition-colors">
                  <Plus size={20} />
                </div>
                <div>
                  <p className="text-white text-xs font-bold uppercase tracking-tight">{t.naam}</p>
                  <p className="text-[9px] text-neutral-600 font-bold uppercase mt-1">{t.template_oefeningen?.length} Oefeningen</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex gap-2 mr-2">
                    <button 
                        onClick={(e) => handleEdit(t, e)} 
                        className="w-9 h-9 bg-white/5 rounded-xl flex items-center justify-center text-neutral-500 hover:text-white hover:bg-neutral-800 transition-all active:scale-90"
                    >
                        <Pencil size={14} />
                    </button>
                    <button 
                        onClick={(e) => deleteTemplate(t.id, e)} 
                        className="w-9 h-9 bg-red-500/5 rounded-xl flex items-center justify-center text-red-500/40 hover:text-red-500 hover:bg-red-500/10 transition-all active:scale-90"
                    >
                        <Trash2 size={14} />
                    </button>
                </div>
                <div className="pl-4 border-l border-white/5 hidden sm:flex items-center gap-1">
                   <ChevronRight size={18} className="text-neutral-800 group-hover:text-primary transition-colors" />
                </div>
              </div>
            </div>
          </div>
        ))}

        {!isCreating && templates.length === 0 && (
            <div className="text-center py-12 border border-dashed border-white/5 rounded-[2rem]">
                <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-600 italic">Geen schema's gevonden</p>
            </div>
        )}
      </div>
    </div>
  )
}