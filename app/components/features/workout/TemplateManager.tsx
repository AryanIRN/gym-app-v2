'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import TemplateCreator from './TemplateCreator'
import { Icon, ScreenTitle, SubBack } from '@/app/components/ui/titan'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { useToast } from '@/app/components/ui/Toast'

interface TemplateManagerProps {
  selectedDate: string
  currentUser: string
  onStart: (template: TemplateRow) => void
  onBack: () => void
}

interface TemplateExercise {
  id?: number
  oefening_naam: string
  categorie?: string | null
  volgorde?: number
}

interface TemplateRow {
  id: number
  naam: string
  username?: string
  created_at?: string
  template_oefeningen?: TemplateExercise[]
}

/* Stabiele kleur per template — geen opgeslagen kleur in de database,
   dus afgeleid van een eenvoudige naam-hash over een klein palet. */
const PALETTE = ['var(--accent)', '#9B7BFF', '#FF7A38', '#51E08B']
const colorFor = (t: TemplateRow): string => {
  let h = 0
  const key = t.naam || String(t.id)
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0
  return PALETTE[Math.abs(h) % PALETTE.length]
}

const formatLaatst = (iso?: string): string => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })
}

export default function TemplateManager({ selectedDate, onStart, currentUser, onBack }: TemplateManagerProps) {
  const [templates, setTemplates] = useState<TemplateRow[]>([])
  const [isCreating, setIsCreating] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<TemplateRow | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const [applyingId, setApplyingId] = useState<number | null>(null)
  const confirm = useConfirm()
  const toast = useToast()

  const fetchTemplates = async () => {
    const { data } = await supabase
      .from('templates')
      .select('*, template_oefeningen(*)')
      .eq('username', currentUser)
      .order('naam')
      .order('volgorde', { foreignTable: 'template_oefeningen', ascending: true })
    if (data) setTemplates(data as TemplateRow[])
  }

  useEffect(() => { fetchTemplates() }, [currentUser])

  const openCreator = (template: TemplateRow | null) => {
    setEditingTemplate(template)
    setIsCreating(true)
  }

  const deleteTemplate = async (id: number) => {
    const ok = await confirm({ title: 'Schema verwijderen?', message: 'Dit kan niet ongedaan gemaakt worden.', destructive: true, confirmLabel: 'Verwijder' })
    if (!ok) return
    const { error } = await supabase.from('templates').delete().eq('id', id)
    if (error) {
      console.error('Fout bij verwijderen template:', error)
      toast({ message: 'Verwijderen mislukt — probeer opnieuw' })
      return
    }
    if (sel === id) setSel(null)
    fetchTemplates()
  }

  const startSession = (template: TemplateRow) => {
    if (!template?.template_oefeningen?.length) {
      toast({ message: 'Dit schema heeft geen oefeningen — voeg er eerst een paar toe.' })
      return
    }
    onStart(template)
  }

  /* "Naar vandaag" — plan dit schema in op de geselecteerde dag. */
  const applyToToday = async (template: TemplateRow) => {
    if (!template?.template_oefeningen?.length) {
      toast({ message: 'Dit schema heeft geen oefeningen — voeg er eerst een paar toe.' })
      return
    }
    setApplyingId(template.id)
    const { error } = await supabase.from('workout_schedule').insert({
      username: currentUser,
      template_id: template.id,
      scheduled_date: selectedDate,
      is_completed: false,
    })
    setApplyingId(null)
    if (error) {
      console.error('Fout bij inplannen:', error)
      toast({ message: 'Inplannen mislukt — probeer opnieuw' })
      return
    }
    toast({ message: 'Template geladen' })
  }

  if (isCreating) {
    return (
      <div className="page stack">
        <SubBack label="Templates" onBack={() => { setIsCreating(false); setEditingTemplate(null) }} />
        <ScreenTitle
          eyebrow="Jouw schema's"
          title={editingTemplate ? 'Bewerk schema' : 'Nieuw schema'}
        />
        <TemplateCreator
          currentUser={currentUser}
          initialData={editingTemplate}
          onSave={() => { setIsCreating(false); setEditingTemplate(null); fetchTemplates() }}
        />
      </div>
    )
  }

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />

      <ScreenTitle
        eyebrow="Jouw schema's"
        title="Templates"
        right={
          <button
            className="icon-btn anim-up"
            onClick={() => openCreator(null)}
            aria-label="Nieuw schema"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-2)' }}
          >
            <Icon name="plus" size={20} />
          </button>
        }
      />

      <div className="stack" style={{ '--stack': '12px' } as React.CSSProperties}>
        {templates.map((t, i) => {
          const color = colorFor(t)
          const open = sel === t.id
          const oefeningen = t.template_oefeningen ?? []
          return (
            <div
              key={t.id}
              className={'card tap anim-up d' + Math.min(i + 1, 6)}
              onClick={() => setSel(open ? null : t.id)}
              style={{ borderColor: open ? color : 'var(--line)', overflow: 'hidden' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 4, alignSelf: 'stretch', borderRadius: 99, background: color, minHeight: 44 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p className="eyebrow" style={{ color }}>Schema</p>
                  <p style={{ fontWeight: 600, fontSize: 16.5, marginTop: 4 }}>{t.naam}</p>
                  <p className="sub" style={{ color: 'var(--text-3)', marginTop: 3 }}>
                    <span className="num">{oefeningen.length}</span> oefeningen · laatst {formatLaatst(t.created_at)}
                  </p>
                </div>
                <Icon name={open ? 'chevD' : 'chevR'} size={18} color="var(--text-4)" />
              </div>

              {open && (
                <div className="anim-up" style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
                  {oefeningen.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
                      {oefeningen.map((e, j) => (
                        <span key={e.id ?? j} style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-2)', background: 'var(--surface-2)', padding: '5px 10px', borderRadius: 8 }}>
                          {e.oefening_naam}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="sub" style={{ color: 'var(--text-3)', marginBottom: 14 }}>Nog geen oefeningen in dit schema.</p>
                  )}

                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      className="btn btn-ghost"
                      style={{ flex: 1, opacity: applyingId === t.id ? 0.6 : 1 }}
                      disabled={applyingId === t.id}
                      onClick={(ev) => { ev.stopPropagation(); applyToToday(t) }}
                    >
                      <Icon name="copy" size={16} /> Naar vandaag
                    </button>
                    <button
                      className="btn btn-primary"
                      style={{ flex: 1.3 }}
                      onClick={(ev) => { ev.stopPropagation(); startSession(t) }}
                    >
                      <Icon name="play" size={16} fill="var(--on-accent)" color="var(--on-accent)" /> Start nu
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                    <button
                      className="btn btn-ghost"
                      style={{ flex: 1 }}
                      onClick={(ev) => { ev.stopPropagation(); openCreator(t) }}
                    >
                      <Icon name="edit2" size={16} /> Bewerk
                    </button>
                    <button
                      className="btn btn-ghost"
                      style={{ flex: 1, color: 'var(--red)' }}
                      onClick={(ev) => { ev.stopPropagation(); deleteTemplate(t.id) }}
                    >
                      <Icon name="trash" size={16} color="var(--red)" /> Verwijder
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}

        {templates.length === 0 && (
          <div className="card flat anim-up" style={{ textAlign: 'center', padding: '34px 20px' }}>
            <p className="sub" style={{ color: 'var(--text-3)' }}>Geen schema&apos;s gevonden</p>
          </div>
        )}
      </div>

      <button
        className="btn btn-ghost btn-block anim-up d4"
        onClick={() => openCreator(null)}
        style={{ borderRadius: 'var(--r-card)', padding: 18, border: '1px dashed var(--line-strong)', background: 'transparent', color: 'var(--text-3)', marginTop: 4 }}
      >
        <Icon name="plus" size={18} /> Nieuw schema bouwen
      </button>
    </div>
  )
}
