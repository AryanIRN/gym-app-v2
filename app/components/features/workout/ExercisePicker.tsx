'use client'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '@/lib/supabase'
import { alternatives } from '@/lib/muscles'
import { mostUsed, searchExercises } from '@/lib/exerciseSearch'
import { useExerciseUsage } from '@/app/hooks/useExerciseUsage'
import { Icon, SearchField } from '@/app/components/ui/titan'
import ChipScroll from '@/app/components/ui/ChipScroll'
import { useBackHandler } from '@/app/hooks/useBackHandler'
import NewExerciseModal from './NewExerciseModal'

export interface PickedExercise { naam: string; categorie?: string | null }

interface Props {
  title: string
  sub?: string
  /** toon bovenaan oefeningen voor dezelfde spieren */
  like?: PickedExercise
  /** staat al in je sessie: niet nog eens aanbieden */
  exclude?: string[]
  currentUser: string
  onPick: (ex: PickedExercise) => void
  onClose: () => void
  footer?: ReactNode
}

/** Eén oefening kiezen: zoeken, op spiergroep filteren, of meteen een vervanger pakken. */
export default function ExercisePicker({ title, sub, like, exclude = [], currentUser, onPick, onClose, footer }: Props) {
  const [all, setAll] = useState<{ naam: string; categorie: string }[] | null>(null)
  const [search, setSearch] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const usage = useExerciseUsage(currentUser)
  useBackHandler(true, onClose)

  useEffect(() => {
    let live = true
    supabase.from('oefeningen').select('naam, categorie').order('naam').then(({ data }) => { if (live) setAll(data ?? []) })
    return () => { live = false }
  }, [])

  const skip = new Set(exclude.map(n => n.toLowerCase()))
  const list = (all ?? []).filter(o => !skip.has(o.naam.toLowerCase()))
  const cats = useMemo(() => [...new Set((all ?? []).map(o => o.categorie))].filter(Boolean), [all])
  const q = search.trim().toLowerCase()
  // "press dumb" vindt ook "Chest Press (Dumbbell)"; wat je vaak doet staat bovenaan
  const inCat = list.filter(o => !cat || o.categorie === cat)
  const found = q ? searchExercises(inCat, q, usage) : inCat
  const tips = q || cat ? [] : like ? alternatives(like.naam, like.categorie, list) : mostUsed(list, usage, 6)

  const row = (o: PickedExercise) => (
    <button key={o.naam} type="button" className="list-row" onClick={() => onPick(o)}>
      <span className="row-main">
        <span className="row-title" style={{ display: 'block', fontSize: 14.5 }}>{o.naam}</span>
        {o.categorie && <span className="row-meta" style={{ display: 'block' }}>{o.categorie}</span>}
      </span>
      <Icon name="chevR" size={16} color="var(--text-3)" />
    </button>
  )

  return createPortal(
    <>
      <div className="scrim anim-in xp-scrim" onClick={onClose} />
      <div className="sheet anim-sheet xp" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-grab" />
        <div className="xp-head">
          <div style={{ minWidth: 0 }}>
            <h2 className="h2">{title}</h2>
            {sub && <p className="sub" style={{ marginTop: 3, color: 'var(--text-3)' }}>{sub}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Sluiten"><Icon name="x" size={17} /></button>
        </div>
        <SearchField value={search} onChange={setSearch} placeholder="Zoek oefening" />
        <ChipScroll style={{ marginTop: 10 }}>
          {cats.map(c => (
            <button key={c} type="button" className={'chip' + (cat === c ? ' on' : '')} aria-pressed={cat === c} style={{ flexShrink: 0 }} onClick={() => setCat(cat === c ? null : c)}>{c}</button>
          ))}
        </ChipScroll>
        <div className="xp-list">
          {all === null && Array.from({ length: 6 }, (_, i) => <div key={i} className="skel" style={{ height: 52, marginBottom: 8 }} />)}
          {tips.length > 0 && (
            <>
              <p className="eyebrow">{like ? 'Zelfde spieren' : 'Doe je vaak'}</p>
              <div className="card list">{tips.map(row)}</div>
              <p className="eyebrow">Alles</p>
            </>
          )}
          {found.length > 0 && <div className="card list">{found.map(row)}</div>}
          {all !== null && (found.length === 0 || q) && (
            <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 12 }} onClick={() => setCreating(true)}>
              <Icon name="plus" size={16} /> <span className="xp-new">Nieuwe oefening{q ? `: ${search.trim()}` : ''}</span>
            </button>
          )}
        </div>
        {footer && <div className="xp-foot">{footer}</div>}
      </div>
      <NewExerciseModal
        isOpen={creating} initialName={search} existingCategories={cats} currentUser={currentUser}
        onCancel={() => setCreating(false)} onCreated={o => { setCreating(false); onPick(o) }}
      />
    </>,
    document.body,
  )
}
