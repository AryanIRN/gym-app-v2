'use client'
import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { Save, X } from 'lucide-react'
import { useToast } from '@/app/components/ui/Toast'

interface Props {
  currentUser: string
  logs: any[]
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
    const list: any[] = []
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
      <button
        onClick={() => setIsOpen(true)}
        className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white/[0.02] border border-dashed border-white/10 text-neutral-500 hover:text-primary hover:border-primary/30 hover:bg-primary/5 transition-all active:scale-[0.98] mb-3"
      >
        <Save size={12} />
        <span className="text-[10px] font-black uppercase tracking-widest">
          Sla deze sessie op als schema ({uniqueExercises.length} oef.)
        </span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => setIsOpen(false)}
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
                <h3 className="text-xs font-black text-white uppercase tracking-widest">Schema opslaan</h3>
                <button onClick={() => setIsOpen(false)} className="text-neutral-500 hover:text-white p-1">
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest block">Naam</label>
                <input
                  type="text"
                  value={name}
                  autoFocus
                  onChange={e => { setName(e.target.value.toUpperCase()); setError(null) }}
                  placeholder="BIJV. PUSH DAY"
                  className={THEME.input + ' py-3 text-[11px] font-black uppercase tracking-widest'}
                />
              </div>

              <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 space-y-1.5">
                <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest">Oefeningen ({uniqueExercises.length})</p>
                {uniqueExercises.map((ex, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-[8px] font-mono text-neutral-700 w-4">{i + 1}</span>
                    <span className="text-[10px] font-bold text-white uppercase tracking-tight truncate">{ex.oefening_naam}</span>
                    <span className="text-[8px] text-neutral-600 uppercase tracking-widest ml-auto shrink-0">{ex.categorie}</span>
                  </div>
                ))}
              </div>

              {error && (
                <div className="text-[10px] font-bold text-red-400 uppercase tracking-widest">{error}</div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setIsOpen(false)}
                  className="flex-1 py-3 rounded-xl bg-white/5 border border-white/5 text-neutral-300 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all active:scale-95"
                >
                  Annuleer
                </button>
                <button
                  onClick={save}
                  disabled={isSaving}
                  className={THEME.btnPrimary + ' flex-1 py-3 flex items-center justify-center gap-2 text-[10px] uppercase tracking-widest font-black'}
                >
                  {isSaving ? 'Opslaan...' : <><Save size={12} /> Opslaan</>}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
