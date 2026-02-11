'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import TemplateCreator from './TemplateCreator'

export default function TemplateManager({ selectedDate, onApply }: any) {
  const [templates, setTemplates] = useState<any[]>([])
  const [isCreating, setIsCreating] = useState(false)

  const fetchTemplates = async () => {
    const { data } = await supabase.from('templates').select('*, template_oefeningen(*)').order('naam')
    if (data) setTemplates(data)
  }

  useEffect(() => { fetchTemplates() }, [])

  const applyTemplate = async (template: any) => {
    const logsToInsert = [];
    for (const oef of template.template_oefeningen) {
      const { data: lastLog } = await supabase.from('logs').select('sets_data').eq('oefening_naam', oef.oefening_naam).lt('datum', selectedDate).order('datum', { ascending: false }).limit(1);
      logsToInsert.push({ oefening_naam: oef.oefening_naam, categorie: oef.categorie, datum: selectedDate, sets_data: lastLog?.[0]?.sets_data || [{ gewicht: 0, reps: 0 }] });
    }
    const { data: inserted, error } = await supabase.from('logs').insert(logsToInsert).select('*');
    if (!error && inserted) onApply(inserted);
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center px-2">
        <h3 className={THEME.textMuted}>Library</h3>
        <button onClick={() => setIsCreating(!isCreating)} className={THEME.btnPrimary}>{isCreating ? 'Sluit' : '+ Nieuw'}</button>
      </div>
      {isCreating && <TemplateCreator onSave={() => { setIsCreating(false); fetchTemplates(); }} />}
      <div className="grid grid-cols-1 gap-3">
        {templates.map(t => (
          <button key={t.id} onClick={() => applyTemplate(t)} className={`${THEME.card} ${THEME.surface} text-left flex justify-between items-center group hover:border-blue-500/30`}>
            <div>
              <p className={THEME.heading}>{t.naam}</p>
              <p className="text-[10px] text-zinc-600 font-bold uppercase">{t.template_oefeningen?.length} Oefeningen</p>
            </div>
            <span className="text-blue-500 opacity-0 group-hover:opacity-100 transition-all">Start →</span>
          </button>
        ))}
      </div>
    </div>
  )
}