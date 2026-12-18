'use client'
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '@/lib/supabase'
import { Icon } from '@/app/components/ui/titan'
import { useBackHandler } from '@/app/hooks/useBackHandler'
import { exerciseKey } from '@/lib/exercises'

interface Props {
  isOpen: boolean
  initialName?: string
  existingCategories: string[]
  currentUser: string
  onCreated: (exercise: { naam: string; categorie: string }) => void
  onCancel: () => void
}

/** "cable fly" → "Cable Fly" — nette startsuggestie; de gebruiker kan vrij aanpassen. */
function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s\-/(])\S/g, m => m.toUpperCase())
}

export default function NewExerciseModal({ isOpen, initialName = '', existingCategories, currentUser, onCreated, onCancel }: Props) {
  const [naam, setNaam] = useState('')
  const [categorie, setCategorie] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  useBackHandler(isOpen, onCancel)

  // Bij openen (of een andere startnaam) het formulier verversen — tijdens het
  // renderen, zodat de modal nooit eerst met oude waarden verschijnt.
  const openKey = isOpen ? initialName : null
  const [prevKey, setPrevKey] = useState<string | null>(null)
  if (openKey !== prevKey) {
    setPrevKey(openKey)
    if (openKey !== null) {
      setNaam(titleCase(initialName))
      setCategorie('')
      setError(null)
    }
  }

  const isValid = naam.trim().length > 0 && categorie.trim().length > 0

  const save = async () => {
    const trimmedName = naam.trim()
    const trimmedCat = categorie.trim()
    if (!trimmedName) { setError('Naam is verplicht'); return }
    if (!trimmedCat) { setError('Categorie is verplicht'); return }

    setIsSaving(true)
    // "hip thrust machine" en "Hip Thrust (Machine)" zijn dezelfde oefening
    const { data: bestaand } = await supabase.from('oefeningen').select('naam')
    const dubbel = (bestaand ?? []).find(o => exerciseKey(o.naam) === exerciseKey(trimmedName))
    if (dubbel) {
      setIsSaving(false)
      setError(`${dubbel.naam} bestaat al — kies die uit de lijst`)
      return
    }
    const { error: insErr } = await supabase
      .from('oefeningen')
      .insert([{ naam: trimmedName, categorie: trimmedCat, username: currentUser }])
    setIsSaving(false)

    if (insErr) {
      if (insErr.code === '23505') setError('Deze oefening bestaat al')
      else setError('Aanmaken mislukt — probeer opnieuw')
      return
    }
    onCreated({ naam: trimmedName, categorie: trimmedCat })
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)' }}
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 12 }}
            transition={{ type: 'spring', duration: 0.25 }}
            onClick={e => e.stopPropagation()}
            className="card"
            style={{ width: '100%', maxWidth: 380, boxShadow: '0 24px 60px rgba(0,0,0,0.55)' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <h2 className="h2">Nieuwe oefening</h2>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Sluiten"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            <div style={{ marginBottom: 18 }}>
              <p className="eyebrow" style={{ marginBottom: 8 }}>Naam</p>
              <input
                type="text"
                value={naam}
                autoFocus
                onChange={e => { setNaam(e.target.value); setError(null) }}
                placeholder="Bijv. Cable Fly"
                style={{
                  width: '100%', height: 48, padding: '0 14px',
                  background: 'var(--surface-2)', border: '1px solid var(--line)',
                  borderRadius: 'var(--r-input)', color: 'var(--text)',
                  fontFamily: 'var(--font-ui)', fontSize: 15, fontWeight: 600,
                  outline: 'none',
                }}
              />
            </div>

            <div style={{ marginBottom: error ? 14 : 22 }}>
              <p className="eyebrow" style={{ marginBottom: 8 }}>Categorie</p>
              {existingCategories.length === 0 ? (
                <p className="sub" style={{ color: 'var(--red)' }}>Geen categorieën beschikbaar</p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  {existingCategories.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => { setCategorie(c); setError(null) }}
                      className={'chip' + (categorie === c ? ' on' : '')}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
              <input
                type="text"
                value={categorie}
                onChange={e => { setCategorie(e.target.value); setError(null) }}
                placeholder="Of typ een nieuwe categorie"
                style={{
                  width: '100%', height: 44, padding: '0 14px',
                  background: 'var(--surface-2)', border: '1px solid var(--line)',
                  borderRadius: 'var(--r-input)', color: 'var(--text)',
                  fontFamily: 'var(--font-ui)', fontSize: 14, fontWeight: 500, outline: 'none',
                }}
              />
            </div>

            {error && (
              <p className="sub" style={{ color: 'var(--red)', marginBottom: 16 }}>{error}</p>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={onCancel}
                className="btn btn-ghost"
                style={{ flex: 1 }}
              >
                Annuleer
              </button>
              <button
                type="button"
                onClick={save}
                disabled={isSaving || !isValid}
                className="btn btn-primary"
                style={{ flex: 1, opacity: isSaving || !isValid ? 0.5 : 1 }}
              >
                {isSaving ? 'Opslaan…' : <><Icon name="plus" size={16} /> Aanmaken</>}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
