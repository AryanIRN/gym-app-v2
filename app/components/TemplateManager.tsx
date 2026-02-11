'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import TemplateCreator from './TemplateCreator'

interface TemplateManagerProps {
  selectedDate: string
  onApply: (logs: any[]) => void
  currentUser: string // <--- TOEGEVOEGD
}

export default function TemplateManager({ selectedDate, onApply, currentUser }: TemplateManagerProps) {
  const [templates, setTemplates] = useState<any[]>([])
  const [isCreating, setIsCreating] = useState(false)

  const fetchTemplates = async () => {
    // Filter nu op de huidige gebruiker
    const { data } = await supabase
      .from('templates')
      .select('*, template_oefeningen(*)')
      .eq('username', currentUser) // <--- FILTER TOEGEVOEGD
      .order('naam')
    
    if (data) setTemplates(data)
  }

  useEffect(() => { 
    fetchTemplates() 
  }, [currentUser]) // Refresh als user wisselt

  const applyTemplate = async (template: any) => {
    const logsToInsert = [];
    for (const oef of template.template_oefeningen) {
      // Zoek laatste set data SPECIFIEK voor deze user
      const { data: lastLog } = await supabase
        .from('logs')
        .select('sets_data')
        .eq('oefening_naam', oef.oefening_naam)
        .eq('username', currentUser) // <--- FILTER OP USER
        .lt('datum', selectedDate)
        .order('datum', { ascending: false })
        .limit(1);

      logsToInsert.push({ 
        oefening_naam: oef.oefening_naam, 
        categorie: oef.categorie, 
        datum: selectedDate, 
        username: currentUser, // <--- BELANGRIJK: zet de user op het nieuwe log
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
        <button onClick={() => setIsCreating(!isCreating)} className={THEME.btnPrimary}>
          {isCreating ? 'Sluit' : '+ Nieuw'}
        </button>
      </div>
      
      {isCreating && (
        <TemplateCreator 
          currentUser={currentUser} 
          onSave={() => { setIsCreating(false); fetchTemplates(); }} 
        />
      )}

      <div className="grid grid-cols-1 gap-3">
        {templates.map(t => (
          <button key={t.id} onClick={() => applyTemplate(t)} className={`${THEME.card} ${THEME.surface} text-left flex justify-between items-center group hover:border-blue-500/30 transition-all`}>
            <div>
              <p className={THEME.heading}>{t.naam}</p>
              <p className="text-[10px] text-zinc-600 font-bold uppercase">{t.template_oefeningen?.length} Oefeningen</p>
            </div>
            <span className="text-blue-500 opacity-0 group-hover:opacity-100 transition-all text-xs font-black">Start Routine →</span>
          </button>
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