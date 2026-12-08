'use client'
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import TemplateCreator from './TemplateCreator'
import { Icon, ScreenTitle, SubBack, IconBadge, EmptyState } from '@/app/components/ui/titan'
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

export default function TemplateManager({ selectedDate, onStart, currentUser, onBack }: TemplateManagerProps) {
  const [templates, setTemplates] = useState<TemplateRow[]>([])
  const [isCreating, setIsCreating] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<TemplateRow | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  const [applyingId, setApplyingId] = useState<number | null>(null)
  const confirm = useConfirm()
  const toast = useToast()

  const queryTemplates = useCallback(() => supabase
    .from('templates')
    .select('*, template_oefeningen(*)')
    .eq('username', currentUser)
    .order('naam')
    .order('volgorde', { foreignTable: 'template_oefeningen', ascending: true }), [currentUser])

  /** Opnieuw laden na een wijziging. */
  const fetchTemplates = async () => {
    const { data } = await queryTemplates()
    if (data) setTemplates(data as TemplateRow[])
  }

  useEffect(() => {
    let live = true
    queryTemplates().then(({ data }) => { if (live && data) setTemplates(data as TemplateRow[]) })
    return () => { live = false }
  }, [queryTemplates])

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

  /* "Inplannen" — plan dit schema in op de geselecteerde dag. */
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
    toast({ message: `${template.naam} ingepland` })
  }

  if (isCreating) {
    return (
      <div className="page stack">
        <SubBack label="Schema's" onBack={() => { setIsCreating(false); setEditingTemplate(null) }} />
        <ScreenTitle
          eyebrow="Schema's"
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
        eyebrow="Training"
        title="Schema's"
        right={
          <button className="btn btn-soft btn-sm anim-up" onClick={() => openCreator(null)}>
            <Icon name="plus" size={14} stroke={2.2} /> Nieuw
          </button>
        }
      />

      {templates.length === 0 ? (
        <div className="card anim-up" style={{ padding: 0 }}>
          <EmptyState
            icon="layers"
            title="Nog geen schema's"
            text="Bouw een schema met je vaste oefeningen en start het met één tik."
            action={<button className="btn btn-primary btn-sm" style={{ marginTop: 'var(--s-2)' }} onClick={() => openCreator(null)}><Icon name="plus" size={14} stroke={2.2} /> Schema bouwen</button>}
          />
        </div>
      ) : (
        <div className="stack" style={{ '--stack': '10px' } as React.CSSProperties}>
          {templates.map((t, i) => {
            const open = sel === t.id
            const oefeningen = [...(t.template_oefeningen ?? [])].sort((x, y) => (x.volgorde ?? 0) - (y.volgorde ?? 0))
            const preview = oefeningen.map(e => e.oefening_naam).join(', ')
            return (
              <div
                key={t.id}
                className={'card anim-up d' + Math.min(i + 1, 6)}
                style={{ padding: 0, overflow: 'hidden', borderColor: open ? 'var(--accent-line)' : undefined }}
              >
                <button
                  className="row"
                  onClick={() => setSel(open ? null : t.id)}
                  aria-expanded={open}
                  style={{ width: '100%', padding: '14px 15px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-ui)', color: 'var(--text)' }}
                >
                  <IconBadge icon="layers" tone={open ? 'accent' : 'neutral'} />
                  <div className="row-main">
                    <p className="row-title">{t.naam}</p>
                    <p className="row-meta" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {oefeningen.length === 0
                        ? 'Nog leeg'
                        : <><span className="num">{oefeningen.length}</span> {oefeningen.length === 1 ? 'oefening' : 'oefeningen'} · {preview}</>}
                    </p>
                  </div>
                  <Icon name="chevD" size={17} color="var(--text-3)" style={{ flexShrink: 0, transition: 'transform .25s var(--ease)', transform: open ? 'rotate(180deg)' : 'none' }} />
                </button>

                {open && (
                  <div className="anim-up" style={{ padding: '0 15px 15px' }}>
                    <div className="hr" style={{ marginBottom: 'var(--s-3)' }} />
                    {oefeningen.length > 0 ? (
                      <ol className="ex-list">
                        {oefeningen.map((e, j) => (
                          <li key={e.id ?? j}>
                            <span className="num ex-idx">{j + 1}</span>
                            <span className="ex-name">{e.oefening_naam}</span>
                            {e.categorie && <span className="row-meta" style={{ marginTop: 0 }}>{e.categorie}</span>}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="row-meta" style={{ marginBottom: 'var(--s-3)' }}>Voeg oefeningen toe via Bewerk.</p>
                    )}

                    <button
                      className="btn btn-primary btn-block"
                      disabled={oefeningen.length === 0}
                      onClick={() => startSession(t)}
                    >
                      <Icon name="play" size={15} fill="var(--on-accent)" color="var(--on-accent)" /> Start nu
                    </button>
                    <div style={{ display: 'flex', gap: 'var(--s-2)', marginTop: 'var(--s-2)' }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ flex: 1 }}
                        disabled={applyingId === t.id || oefeningen.length === 0}
                        onClick={() => applyToToday(t)}
                      >
                        <Icon name="calendar" size={14} /> Inplannen
                      </button>
                      <button className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={() => openCreator(t)}>
                        <Icon name="edit2" size={14} /> Bewerk
                      </button>
                      <button className="icon-btn" style={{ width: 40, height: 40, color: 'var(--red)' }} onClick={() => deleteTemplate(t.id)} aria-label={`${t.naam} verwijderen`}>
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
