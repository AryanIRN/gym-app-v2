'use client'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { Pencil, Trash2, Search, Plus, Check, X } from 'lucide-react'
import PageHeader from '@/app/components/ui/PageHeader'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { useToast } from '@/app/components/ui/Toast'
import NewExerciseModal from '@/app/components/features/workout/NewExerciseModal'

interface Props {
  currentUser: string
}

export default function ExerciseManager({ currentUser }: Props) {
  const [exercises, setExercises] = useState<any[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [selCat, setSelCat] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [editCat, setEditCat] = useState('')
  const [showNewModal, setShowNewModal] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const confirm = useConfirm()
  const toast = useToast()

  const fetch = async () => {
    setIsLoading(true)
    const [{ data: own }, { data: all }] = await Promise.all([
      supabase.from('oefeningen').select('*').eq('username', currentUser).order('naam'),
      supabase.from('oefeningen').select('categorie'),
    ])
    if (own) setExercises(own)
    if (all) setCategories(Array.from(new Set(all.map((o: any) => o.categorie))).filter(Boolean) as string[])
    setIsLoading(false)
  }

  useEffect(() => { fetch() }, [])

  const filtered = useMemo(() => {
    return exercises.filter(o => {
      const matchesCat = selCat ? o.categorie === selCat : true
      const matchesSearch = o.naam.toLowerCase().includes(search.toLowerCase())
      return matchesCat && matchesSearch
    })
  }, [exercises, selCat, search])

  const startEdit = (o: any) => {
    setEditingId(o.id)
    setEditName(o.naam)
    setEditCat(o.categorie || '')
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditName('')
    setEditCat('')
  }

  const saveEdit = async (original: any) => {
    const newName = editName.trim()
    const newCat = editCat.trim()
    if (!newName || !newCat) return
    if (newName === original.naam && newCat === original.categorie) {
      cancelEdit()
      return
    }

    const renameNeeded = newName !== original.naam
    if (renameNeeded) {
      const ok = await confirm({
        title: 'Naam wijzigen?',
        message: 'Alle bestaande logs en schema\'s met deze oefening worden ook bijgewerkt.',
        confirmLabel: 'Wijzig',
      })
      if (!ok) return
    }

    const { error: updErr } = await supabase
      .from('oefeningen')
      .update({ naam: newName, categorie: newCat })
      .eq('id', original.id)
    if (updErr) {
      toast({ message: 'Opslaan mislukt — probeer opnieuw' })
      return
    }

    if (renameNeeded) {
      await supabase.from('logs').update({ oefening_naam: newName }).eq('oefening_naam', original.naam)
      await supabase.from('template_oefeningen').update({ oefening_naam: newName }).eq('oefening_naam', original.naam)
    }
    if (newCat !== original.categorie) {
      await supabase.from('logs').update({ categorie: newCat }).eq('oefening_naam', newName)
      await supabase.from('template_oefeningen').update({ categorie: newCat }).eq('oefening_naam', newName)
    }

    cancelEdit()
    fetch()
  }

  const remove = async (o: any) => {
    const { count } = await supabase
      .from('logs')
      .select('*', { count: 'exact', head: true })
      .eq('oefening_naam', o.naam)
      .eq('username', currentUser)

    const usedMsg = count && count > 0
      ? `Je hebt deze oefening ${count}× gelogd. Logs blijven bestaan maar staan los van deze lijst.`
      : 'Deze oefening verdwijnt uit de keuzelijst.'

    const ok = await confirm({
      title: `${o.naam} verwijderen?`,
      message: usedMsg,
      destructive: true,
      confirmLabel: 'Verwijder',
    })
    if (!ok) return

    const { error: delErr } = await supabase.from('oefeningen').delete().eq('id', o.id)
    if (delErr) {
      toast({ message: 'Verwijderen mislukt — probeer opnieuw' })
      return
    }
    fetch()
  }

  return (
    <div className="space-y-6 pb-20">
      <PageHeader
        title="Oefeningen"
        accent="Mijn"
        subtitle="Eigen-gemaakte oefeningen — bewerk of verwijder"
        highlight={`${exercises.length} eigen`}
      />

      <div className="px-2 space-y-3">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-600" size={14} />
          <input
            type="text"
            placeholder="ZOEK OEFENING..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={THEME.input + ' py-3 pl-11 text-[10px] font-bold uppercase'}
          />
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setSelCat(null)}
            className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all ${!selCat ? 'bg-primary text-white' : 'bg-white/5 text-neutral-500'}`}
          >Alle</button>
          {categories.map(c => (
            <button
              key={c}
              onClick={() => setSelCat(selCat === c ? null : c)}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider whitespace-nowrap transition-all ${selCat === c ? 'bg-primary text-white' : 'bg-white/5 text-neutral-500'}`}
            >{c}</button>
          ))}
        </div>

        <button
          onClick={() => setShowNewModal(true)}
          className={THEME.btnPrimary + ' w-full py-3 flex items-center justify-center gap-2 text-[10px] uppercase tracking-widest font-black'}
        >
          <Plus size={12} /> Nieuwe oefening
        </button>
      </div>

      <div className="px-2 space-y-2">
        {isLoading && (
          <p className="text-[10px] text-neutral-600 uppercase tracking-widest text-center py-8">Laden...</p>
        )}

        {!isLoading && filtered.length === 0 && (
          <div className="py-12 border border-dashed border-white/5 rounded-2xl text-center space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-600 italic">
              {exercises.length === 0 ? 'Nog geen eigen oefeningen' : 'Geen resultaten'}
            </p>
            {exercises.length === 0 && (
              <p className="text-[9px] text-neutral-700 uppercase tracking-widest">Gebruik "+ Nieuwe oefening" hierboven</p>
            )}
          </div>
        )}

        {!isLoading && filtered.map(o => (
          <div key={o.id} className="p-3 bg-white/[0.02] border border-white/5 rounded-2xl">
            {editingId === o.id ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value.toUpperCase())}
                  className={THEME.input + ' py-2 text-[11px] font-black uppercase tracking-widest'}
                  autoFocus
                />
                <div className="flex gap-2 flex-wrap">
                  {categories.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditCat(c)}
                      className={`px-2.5 py-1 rounded-lg text-[8px] font-black uppercase tracking-wider transition-all ${editCat === c ? 'bg-primary text-white' : 'bg-white/5 text-neutral-500 hover:text-neutral-300'}`}
                    >{c}</button>
                  ))}
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={cancelEdit}
                    className="flex-1 py-2 rounded-lg bg-white/5 text-neutral-500 text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-1 hover:text-white transition-all active:scale-95"
                  ><X size={12} /> Annuleer</button>
                  <button
                    onClick={() => saveEdit(o)}
                    className={THEME.btnPrimary + ' flex-1 py-2 text-[10px] flex items-center justify-center gap-1 uppercase tracking-widest font-black'}
                  ><Check size={12} /> Opslaan</button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold text-white uppercase tracking-tight truncate">{o.naam}</p>
                  <p className="text-[8px] font-bold text-neutral-600 uppercase tracking-widest mt-0.5">{o.categorie}</p>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => startEdit(o)}
                    className="w-8 h-8 bg-white/5 rounded-xl flex items-center justify-center text-neutral-500 hover:text-white hover:bg-neutral-800 transition-all active:scale-90"
                    aria-label="Bewerken"
                  ><Pencil size={12} /></button>
                  <button
                    onClick={() => remove(o)}
                    className="w-8 h-8 bg-red-500/5 rounded-xl flex items-center justify-center text-red-500/50 hover:text-red-500 hover:bg-red-500/10 transition-all active:scale-90"
                    aria-label="Verwijderen"
                  ><Trash2 size={12} /></button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <NewExerciseModal
        isOpen={showNewModal}
        existingCategories={categories}
        currentUser={currentUser}
        onCancel={() => setShowNewModal(false)}
        onCreated={() => {
          setShowNewModal(false)
          fetch()
        }}
      />
    </div>
  )
}
