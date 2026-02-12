'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import TemplateCreator from './TemplateCreator'

interface TemplateManagerProps {
  selectedDate: string
  onApply: (logs: any[]) => void
  currentUser: string
}

export default function TemplateManager({ selectedDate, onApply, currentUser }: TemplateManagerProps) {
  const [templates, setTemplates] = useState<any[]>([])
  const [isCreating, setIsCreating] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<any | null>(null) // Voor bewerken

  const fetchTemplates = async () => {
    const { data } = await supabase
      .from('templates')
      .select('*, template_oefeningen(*)')
      .eq('username', currentUser)
      .order('naam')
    
    if (data) setTemplates(data)
  }

  useEffect(() => { 
    fetchTemplates() 
  }, [currentUser])

  const deleteTemplate = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation() // Voorkom dat de template direct gestart wordt
    if (!confirm("Weet je zeker dat je dit schema wilt verwijderen?")) return

    const { error } = await supabase.from('templates').delete().eq('id', id)
    if (!error) fetchTemplates()
    else alert("Fout bij verwijderen")
  }

  const handleEdit = (template: any, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingTemplate(template)
    setIsCreating(true)
  }

  const applyTemplate = async (template: any) => {
    const logsToInsert = [];
    for (const oef of template.template_oefeningen) {
      const { data: lastLog } = await supabase
        .from('logs')
        .select('sets_data')
        .eq('oefening_naam', oef.oefening_naam)
        .eq('username', currentUser)
        .lt('datum', selectedDate)
        .order('datum', { ascending: false })
        .limit(1);

      logsToInsert.push({ 
        oefening_naam: oef.oefening_naam, 
        categorie: oef.categorie, 
        datum: selectedDate, 
        username: currentUser, 
        sets_data: lastLog?.[0]?.sets_data || [{ gewicht: 0, reps: 0 }] 
      });
    }

    const { data: inserted, error } = await supabase.from('logs').insert(logsToInsert).select('*');
    if (!error && inserted) onApply(inserted);
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center px-2">
        <h3 className={THEME.textMuted}>Library van <span className="text-white capitalize">{currentUser}</span></h3>
        <button 
            onClick={() => { setIsCreating(!isCreating); setEditingTemplate(null); }} 
            className={THEME.btnPrimary}
        >
          {isCreating ? 'Sluit' : '+ Nieuw'}
        </button>
      </div>
      
      {isCreating && (
        <TemplateCreator 
          currentUser={currentUser} 
          initialData={editingTemplate} // Geef data mee bij edit
          onSave={() => { setIsCreating(false); setEditingTemplate(null); fetchTemplates(); }} 
        />
      )}

      <div className="grid grid-cols-1 gap-3">
        {!isCreating && templates.map(t => (
          <div key={t.id} onClick={() => applyTemplate(t)} className={`${THEME.card} ${THEME.surface} cursor-pointer text-left flex justify-between items-center group hover:border-blue-500/30 transition-all`}>
            <div>
              <p className={THEME.heading}>{t.naam}</p>
              <p className="text-[10px] text-zinc-600 font-bold uppercase">{t.template_oefeningen?.length} Oefeningen</p>
            </div>
            
            <div className="flex gap-2">
                <button onClick={(e) => handleEdit(t, e)} className="p-2 bg-white/5 hover:bg-white/10 rounded-lg text-xs">✎</button>
                <button onClick={(e) => deleteTemplate(t.id, e)} className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg text-xs">✕</button>
                <span className="ml-2 text-blue-500 opacity-0 group-hover:opacity-100 transition-all text-xs font-black self-center">Start →</span>
            </div>
          </div>
        ))}

        {templates.length === 0 && !isCreating && (
          <div className="text-center py-10 opacity-30">
            <p className="text-xs italic">Geen persoonlijke schema's gevonden.</p>
          </div>
        )}
      </div>
    </div>
  )
}