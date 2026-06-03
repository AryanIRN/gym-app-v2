'use client'
import { useState, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '@/lib/supabase'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { LogEntry } from '@/app/types'

interface Props {
  currentUser: string
  logs: LogEntry[]
}

export default function SaveSessionAsTemplate({ currentUser, logs }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const [name, setName] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()

  // Unique exercises in chronological order (logs come newest-first from useWorkoutData).
  const uniqueExercises = useMemo(() => {
    const seen = new Set<string>()
    const list: LogEntry[] = []
    for (let i = logs.length - 1; i >= 0; i--) {
      const log = logs[i]
      if (seen.has(log.oefening_naam)) continue
      seen.add(log.oefening_naam)
      list.push(log)
    }
    return list
  }, [logs])

  if (uniqueExercises.length < 2) return null

  const save = async () => {
    const trimmed = name.trim()
    if (!trimmed) { setError('Naam is verplicht'); return }
    setIsSaving(true)

    const { data: tpl, error: tplErr } = await supabase
      .from('templates')
      .insert({ naam: trimmed, username: currentUser })
      .select()
      .single()

    if (tplErr || !tpl) {
      setIsSaving(false)
      setError(tplErr?.code === '23505' ? 'Schema-naam bestaat al' : 'Aanmaken mislukt')
      return
    }

    const rows = uniqueExercises.map((log, i) => ({
      template_id: tpl.id,
      oefening_naam: log.oefening_naam,
      categorie: log.categorie,
      volgorde: i,
    }))

    const { error: insErr } = await supabase.from('template_oefeningen').insert(rows)
    setIsSaving(false)

    if (insErr) {
      toast({ message: 'Oefeningen koppelen mislukt' })
      return
    }

    toast({ message: `Schema "${trimmed}" opgeslagen — ${uniqueExercises.length} oefeningen` })
    setIsOpen(false)
    setName('')
    setError(null)
  }

  return (
    <>
      {/* TRIGGER */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="btn btn-ghost btn-block"
        style={{
          borderRadius: 'var(--r-input)',
          border: '1px dashed var(--line-strong)',
          background: 'transparent',
          color: 'var(--text-3)',
          fontSize: 13,
          marginBottom: 12,
        }}
      >
        <Icon name="layers" size={15} />
        <span>
          Sla deze sessie op als schema (<span className="num">{uniqueExercises.length}</span> oef.)
        </span>
      </button>

      {/* SHEET — portaled to <body> for a true full-screen sheet */}
      {isOpen && typeof document !== 'undefined' && createPortal(
        <>
          <div className="scrim anim-in" style={{ position: 'fixed' }} onClick={() => setIsOpen(false)} />
          <div className="sheet anim-sheet" style={{ position: 'fixed' }} onClick={e => e.stopPropagation()}>
            <div className="sheet-grab" />

            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 18 }}>
              <div>
                <Eyebrow icon="layers">Sessie opslaan</Eyebrow>
                <h2 className="h2" style={{ marginTop: 6 }}>Schema opslaan</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="icon-btn"
                title="Sluit"
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            {/* NAME INPUT */}
            <div style={{ marginBottom: 18 }}>
              <p className="stat-label" style={{ marginBottom: 9 }}>Naam</p>
              <input
                type="text"
                value={name}
                autoFocus
                onChange={e => { setName(e.target.value.toUpperCase()); setError(null) }}
                placeholder="BIJV. PUSH DAY"
                style={{
                  width: '100%', height: 48, padding: '0 14px',
                  borderRadius: 'var(--r-input)', outline: 'none',
                  background: 'var(--surface-2)',
                  border: `1px solid ${error ? 'var(--red)' : 'var(--line)'}`,
                  color: 'var(--text)', fontFamily: 'var(--font-ui)',
                  fontSize: 15, fontWeight: 600, letterSpacing: '0.02em',
                }}
              />
              {error && (
                <p className="sub" style={{ marginTop: 8, color: 'var(--red)', fontWeight: 600 }}>{error}</p>
              )}
            </div>

            {/* EXERCISE CHIPS */}
            <div style={{ marginBottom: 20 }}>
              <p className="stat-label" style={{ marginBottom: 9 }}>
                Oefeningen (<span className="num">{uniqueExercises.length}</span>)
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {uniqueExercises.map((ex, i) => (
                  <div
                    key={i}
                    className="chip"
                    style={{ cursor: 'default', color: 'var(--text-2)', maxWidth: '100%' }}
                    title={ex.categorie}
                  >
                    <span className="num" style={{ fontSize: 11, color: 'var(--text-4)' }}>{i + 1}</span>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ex.oefening_naam}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* ACTIONS */}
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="btn btn-ghost"
                style={{ flex: 1 }}
              >
                Annuleer
              </button>
              <button
                type="button"
                onClick={save}
                disabled={isSaving}
                className="btn btn-primary"
                style={{ flex: 1, opacity: isSaving ? 0.6 : 1 }}
              >
                {isSaving ? 'Opslaan…' : (<><Icon name="check" size={16} /> Opslaan</>)}
              </button>
            </div>
          </div>
        </>,
        document.body,
      )}
    </>
  )
}
