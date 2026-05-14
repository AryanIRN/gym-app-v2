'use client'
import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { Plus, X } from 'lucide-react'

interface Props {
  isOpen: boolean
  initialName?: string
  existingCategories: string[]
  currentUser: string
  onCreated: (exercise: { naam: string; categorie: string }) => void
  onCancel: () => void
}

export default function NewExerciseModal({ isOpen, initialName = '', existingCategories, currentUser, onCreated, onCancel }: Props) {
  const [naam, setNaam] = useState('')
  const [categorie, setCategorie] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setNaam(initialName.toUpperCase())
      setCategorie('')
      setError(null)
    }
  }, [isOpen, initialName])

  const save = async () => {
    const trimmedName = naam.trim()
    const trimmedCat = categorie.trim()
    if (!trimmedName) { setError('Naam is verplicht'); return }
    if (!trimmedCat) { setError('Categorie is verplicht'); return }

    setIsSaving(true)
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
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 12 }}
            transition={{ type: 'spring', duration: 0.25 }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-sm bg-surface border border-white/10 rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black text-white uppercase tracking-widest">Nieuwe oefening</h3>
              <button onClick={onCancel} className="text-neutral-500 hover:text-white p-1">
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest block">Naam</label>
              <input
                type="text"
                value={naam}
                autoFocus
                onChange={e => { setNaam(e.target.value.toUpperCase()); setError(null) }}
                placeholder="BIJV. CABLE FLY"
                className={THEME.input + ' py-3 text-[11px] font-black uppercase tracking-widest'}
              />
            </div>

            <div className="space-y-2">
              <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest block">Categorie</label>
              {existingCategories.length === 0 ? (
                <p className="text-[10px] text-red-400 uppercase tracking-widest">Geen categorieën beschikbaar</p>
              ) : (
                <div className="flex gap-2 flex-wrap">
                  {existingCategories.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => { setCategorie(c); setError(null) }}
                      className={`px-3 py-2 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${categorie === c ? 'bg-primary text-white' : 'bg-white/5 text-neutral-500 hover:text-neutral-300'}`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {error && (
              <div className="text-[10px] font-bold text-red-400 uppercase tracking-widest">{error}</div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                onClick={onCancel}
                className="flex-1 py-3 rounded-xl bg-white/5 border border-white/5 text-neutral-300 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all active:scale-95"
              >
                Annuleer
              </button>
              <button
                onClick={save}
                disabled={isSaving}
                className={THEME.btnPrimary + ' flex-1 py-3 flex items-center justify-center gap-2 text-[10px] uppercase tracking-widest font-black'}
              >
                {isSaving ? 'Opslaan...' : <><Plus size={12} /> Toevoegen</>}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
