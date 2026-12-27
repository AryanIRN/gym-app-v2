'use client'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { matchesName } from '@/lib/exerciseSearch'
import { supabase } from '@/lib/supabase'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { useToast } from '@/app/components/ui/Toast'
import NewExerciseModal from '@/app/components/features/workout/NewExerciseModal'
import { nameMatch } from '@/lib/logs'
import { Icon, SubBack, SearchField, EmptyState } from '@/app/components/ui/titan'

interface Exercise {
  id: number
  naam: string
  categorie: string | null
}

interface Props {
  currentUser: string
  onBack: () => void
}

export default function ExerciseManager({ currentUser, onBack }: Props) {
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [editCat, setEditCat] = useState('')
  const [showNewModal, setShowNewModal] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const confirm = useConfirm()
  const toast = useToast()

  const load = useCallback(() => Promise.all([
    supabase.from('oefeningen').select('*').eq('username', currentUser).order('naam'),
    supabase.from('oefeningen').select('categorie'),
  ]), [currentUser])

  const apply = useCallback(([{ data: own }, { data: all }]: Awaited<ReturnType<typeof load>>) => {
    if (own) setExercises(own as Exercise[])
    if (all) setCategories(Array.from(new Set(all.map((o: { categorie: string | null }) => o.categorie))).filter(Boolean) as string[])
    setIsLoading(false)
  }, [])

  /** Opnieuw laden na een wijziging. */
  const fetch = async () => {
    setIsLoading(true)
    apply(await load())
  }

  useEffect(() => {
    let live = true
    load().then(r => { if (live) apply(r) })
    return () => { live = false }
  }, [load, apply])

  const filtered = useMemo(() => {
    return exercises.filter(o => matchesName(o.naam, search))
  }, [exercises, search])

  const startEdit = (o: Exercise) => {
    setEditingId(o.id)
    setEditName(o.naam)
    setEditCat(o.categorie || '')
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditName('')
    setEditCat('')
  }

  const saveEdit = async (original: Exercise) => {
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

    // Alleen je éígen logs en schema's bijwerken — nooit die van anderen met
    // toevallig dezelfde oefeningnaam.
    const { data: myTemplates } = await supabase.from('templates').select('id').eq('username', currentUser)
    const myTemplateIds = (myTemplates ?? []).map(t => t.id)

    if (renameNeeded) {
      // ilike: pak ook logs met afwijkende hoofdletters (bv. oude 'CABLE FLY')
      await supabase.from('logs').update({ oefening_naam: newName })
        .eq('username', currentUser).ilike('oefening_naam', nameMatch(original.naam))
      if (myTemplateIds.length) await supabase.from('template_oefeningen').update({ oefening_naam: newName })
        .in('template_id', myTemplateIds).ilike('oefening_naam', nameMatch(original.naam))
      // je afstelling van die machine gaat mee
      await supabase.from('machine_settings').update({ oefening_naam: newName })
        .eq('username', currentUser).ilike('oefening_naam', nameMatch(original.naam))
    }
    if (newCat !== original.categorie) {
      await supabase.from('logs').update({ categorie: newCat }).eq('username', currentUser).eq('oefening_naam', newName)
      if (myTemplateIds.length) await supabase.from('template_oefeningen').update({ categorie: newCat })
        .in('template_id', myTemplateIds).eq('oefening_naam', newName)
    }

    cancelEdit()
    fetch()
  }

  const remove = async (o: Exercise) => {
    const { count } = await supabase
      .from('logs')
      .select('*', { count: 'exact', head: true })
      .ilike('oefening_naam', nameMatch(o.naam))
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
    <div className="page stack">
      <SubBack onBack={onBack} />

      {/* ── title row ── */}
      <div
        className="anim-up"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', padding: '2px 4px 4px' }}
      >
        <div>
          <p className="eyebrow" style={{ marginBottom: 5 }}>Beheer</p>
          <h1 className="h1">Mijn oefeningen</h1>
        </div>
        <button
          className="icon-btn"
          onClick={() => setShowNewModal(true)}
          aria-label="Nieuwe oefening"
          style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-text)' }}
        >
          <Icon name="plus" size={20} />
        </button>
      </div>

      {/* ── search ── */}
      <SearchField className="anim-up d1" value={search} onChange={setSearch} placeholder="Zoek oefening" />

      {/* ── list ── */}
      <div className="stack" style={{ '--stack': '9px' } as React.CSSProperties}>
        {isLoading && (
          <p className="sub" style={{ color: 'var(--text-3)', textAlign: 'center', padding: '32px 0' }}>Laden…</p>
        )}

        {!isLoading && filtered.length === 0 && (
          <div className="card" style={{ padding: 0 }}>
            {exercises.length === 0
              ? <EmptyState icon="dumbbell" title="Nog geen eigen oefeningen" text="Voeg een oefening toe met de + rechtsboven." />
              : <EmptyState icon="search" title="Geen resultaten" text={`Niets gevonden voor “${search}”.`} />}
          </div>
        )}

        {!isLoading && filtered.map((o, i) => (
          <div
            key={o.id}
            className="card anim-up"
            style={{ animationDelay: (i * 0.04) + 's', padding: 14 }}
          >
            {editingId === o.id ? (
              <div className="stack" style={{ '--stack': '10px' } as React.CSSProperties}>
                <input
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  autoFocus
                  style={{
                    width: '100%', background: 'var(--surface-2)', border: '1px solid var(--line)',
                    borderRadius: 11, padding: '11px 13px', color: 'var(--text)', outline: 'none',
                    fontSize: 15, fontWeight: 600, fontFamily: 'var(--font-ui)',
                  }}
                />
                <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                  {categories.map(c => (
                    <button
                      key={c}
                      type="button"
                      className={'chip' + (editCat === c ? ' on' : '')}
                      onClick={() => setEditCat(c)}
                    >{c}</button>
                  ))}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    className="btn btn-ghost"
                    onClick={() => remove(o)}
                    aria-label="Verwijderen"
                    style={{ color: 'var(--red)', padding: '11px 14px' }}
                  ><Icon name="trash" size={16} /></button>
                  <button
                    className="btn btn-ghost"
                    style={{ flex: 1 }}
                    onClick={cancelEdit}
                  ><Icon name="x" size={16} /> Annuleer</button>
                  <button
                    className="btn btn-primary"
                    style={{ flex: 1 }}
                    onClick={() => saveEdit(o)}
                  ><Icon name="check" size={16} /> Opslaan</button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 11, background: 'var(--surface-2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                  <Icon name="dumbbell" size={17} color="var(--text-3)" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 600, fontSize: 14.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.naam}</p>
                  <p className="sub" style={{ color: 'var(--text-3)', marginTop: 1 }}>{o.categorie}</p>
                </div>
                <button
                  className="icon-btn"
                  onClick={() => startEdit(o)}
                  aria-label="Bewerken"
                  style={{ width: 34, height: 34 }}
                ><Icon name="pen" size={15} /></button>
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
