'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { matchSchema, type CoachSchema } from '@/lib/coachSchema'
import { createTemplate } from '@/lib/templates'
import { useToast } from '@/app/components/ui/Toast'
import { Icon } from '@/app/components/ui/titan'

/** Schema uit een antwoord van de coach, met een knop om het te bewaren. */
export default function SchemaCard({ schema, currentUser }: { schema: CoachSchema; currentUser: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'saved'>('idle')
  const toast = useToast()

  const save = async () => {
    setState('busy')
    const { data } = await supabase.from('oefeningen').select('naam, categorie').order('naam')
    const { found, missing } = matchSchema(schema, data ?? [])
    if (!found.length) {
      setState('idle')
      toast({ message: data ? 'Deze oefeningen staan niet in de app' : 'Opslaan mislukt. Probeer opnieuw' })
      return
    }
    const list = found.map(o => ({ oefening_naam: o.naam, categorie: o.categorie }))
    let res = await createTemplate(currentUser, schema.naam, list)
    if (res.duplicate) res = await createTemplate(currentUser, `${schema.naam} (coach)`, list)
    setState(res.ok ? 'saved' : 'idle')
    toast({ message: !res.ok ? 'Opslaan mislukt. Probeer opnieuw' : missing.length ? `Opgeslagen zonder ${missing.length === 1 ? missing[0] : `${missing.length} onbekende oefeningen`}` : 'Staat bij je schema\'s' })
  }

  return (
    <div className="coach-schema">
      <p className="row-title">{schema.naam}</p>
      <ol>{schema.oefeningen.map(o => <li key={o}>{o}</li>)}</ol>
      <button type="button" className="btn btn-soft btn-block btn-sm" disabled={state !== 'idle'} onClick={save}>
        <Icon name={state === 'saved' ? 'check' : 'plus'} size={15} /> {state === 'saved' ? 'Opgeslagen' : state === 'busy' ? 'Opslaan…' : 'Bewaar schema'}
      </button>
    </div>
  )
}
