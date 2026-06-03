'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { Reorder, useDragControls, AnimatePresence, motion } from 'framer-motion'
import { Icon, Eyebrow } from '@/app/components/ui/titan'
import NewExerciseModal from './NewExerciseModal'

interface OefeningRow {
  id: number
  naam: string
  categorie?: string | null
}

interface TemplateOefeningRow {
  id?: number
  oefening_naam: string
  categorie?: string | null
  volgorde?: number
}

interface InitialTemplate {
  id: number
  naam: string
  template_oefeningen?: TemplateOefeningRow[]
}

interface ChosenExercise {
  id: string
  naam: string
  categorie?: string | null
}

interface TemplateCreatorProps {
  onSave: () => void
  currentUser: string
  initialData?: InitialTemplate | null
}

const generateId = () => Math.random().toString(36).substring(2, 11)

export default function TemplateCreator({ onSave, currentUser, initialData }: TemplateCreatorProps) {
  const [templateNaam, setTemplateNaam] = useState(initialData?.naam || '')
  const [gekozenOefeningen, setGekozenOefeningen] = useState<ChosenExercise[]>([])
  const [alleOefeningen, setAlleOefeningen] = useState<OefeningRow[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [selCat, setSelCat] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [foutmelding, setFoutmelding] = useState<string | null>(null)
  const [showNewExerciseModal, setShowNewExerciseModal] = useState(false)

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase.from('oefeningen').select('*').order('naam')
      if (data) {
        setAlleOefeningen(data as OefeningRow[])
        const uniqueCats = Array.from(new Set((data as OefeningRow[]).map(o => o.categorie))).filter(Boolean) as string[]
        setCategories(uniqueCats)

        if (initialData?.template_oefeningen) {
          const sorted = [...initialData.template_oefeningen].sort((a, b) => (a.volgorde ?? 0) - (b.volgorde ?? 0))
          setGekozenOefeningen(sorted.map((to) => ({
            id: generateId(),
            naam: to.oefening_naam,
            categorie: to.categorie
          })))
        }
      }
    }
    load()
  }, [initialData])

  const filtered = useMemo(() => {
    return alleOefeningen.filter(o => {
      const matchesCat = selCat ? o.categorie === selCat : true
      const matchesSearch = o.naam.toLowerCase().includes(search.toLowerCase())
      return matchesCat && matchesSearch
    })
  }, [alleOefeningen, selCat, search])

  const voegToe = (oef: { naam: string; categorie?: string | null }) => {
    if (!gekozenOefeningen.find(o => o.naam === oef.naam)) {
      setGekozenOefeningen([...gekozenOefeningen, { ...oef, id: generateId() }])
      if (foutmelding === "KIES MINIMAAL ÉÉN OEFENING") setFoutmelding(null)
    }
  }

  const opslaan = async () => {
    if (!templateNaam) return setFoutmelding("NAAM VAN SCHEMA ONTBREEKT")
    if (gekozenOefeningen.length === 0) return setFoutmelding("KIES MINIMAAL ÉÉN OEFENING")
    setFoutmelding(null)
    setIsSaving(true)
    try {
      let templateId = initialData?.id
      if (initialData) {
        const { error: updErr } = await supabase.from('templates').update({ naam: templateNaam }).eq('id', initialData.id)
        if (updErr) throw updErr
        const { error: delErr } = await supabase.from('template_oefeningen').delete().eq('template_id', initialData.id)
        if (delErr) throw delErr
      } else {
        const { data, error } = await supabase
          .from('templates')
          .insert([{ naam: templateNaam, username: currentUser }])
          .select().single()
        if (error) throw error
        templateId = data.id
      }

      const oefeningenData = gekozenOefeningen.map((oef, index) => ({
        template_id: templateId,
        oefening_naam: oef.naam,
        categorie: oef.categorie,
        volgorde: index
      }))

      const { error: insErr } = await supabase.from('template_oefeningen').insert(oefeningenData)
      if (insErr) throw insErr
      onSave()
    } catch (err) {
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  const naamError = foutmelding === "NAAM VAN SCHEMA ONTBREEKT"
  const lijstError = foutmelding === "KIES MINIMAAL ÉÉN OEFENING"

  const inputBase: React.CSSProperties = {
    width: '100%', padding: '0 14px',
    background: 'var(--surface-2)', border: '1px solid var(--line)',
    borderRadius: 'var(--r-input)', color: 'var(--text)',
    fontFamily: 'var(--font-ui)', fontSize: 15, fontWeight: 600,
    outline: 'none', transition: 'border-color .2s',
  }

  return (
    <div className="card anim-up" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>

      {/* HEADER */}
      <Eyebrow icon="layers">{initialData ? 'Schema aanpassen' : 'Nieuw schema maken'}</Eyebrow>

      {/* NAAM INVOER */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <p className="eyebrow">Naam van schema</p>
        <input
          type="text"
          placeholder="BIJV. BLAUW PROTOCOL, PUSH DAY..."
          value={templateNaam}
          onChange={e => { setTemplateNaam(e.target.value.toUpperCase()); if (naamError) setFoutmelding(null); }}
          style={{
            ...inputBase, height: 52, letterSpacing: '0.04em', textTransform: 'uppercase',
            ...(naamError ? { borderColor: 'var(--red)', background: 'rgba(251,94,94,0.06)' } : {}),
          }}
        />
      </div>

      <hr className="hr" />

      {/* OEFENINGEN ZOEKEN */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p className="eyebrow">Oefeningen toevoegen</p>

        {/* Categorie Filter */}
        <div className="no-scrollbar" style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
          <button
            type="button"
            onClick={() => setSelCat(null)}
            className={'chip' + (!selCat ? ' on' : '')}
          >Alle</button>
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelCat(selCat === cat ? null : cat)}
              className={'chip' + (selCat === cat ? ' on' : '')}
            >{cat}</button>
          ))}
        </div>

        {/* Zoeken */}
        <div style={{ position: 'relative' }}>
          <Icon
            name="target"
            size={15}
            color="var(--text-4)"
            style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
          />
          <input
            type="text"
            placeholder="ZOEK OEFENING..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ ...inputBase, height: 46, paddingLeft: 40, fontSize: 14, letterSpacing: '0.03em', textTransform: 'uppercase' }}
          />
        </div>

        {/* Resultaten */}
        <div
          className="no-scrollbar"
          style={{
            display: 'flex', flexDirection: 'column', gap: 6,
            maxHeight: 200, overflowY: 'auto',
            background: 'var(--bg-2)', border: '1px solid var(--line)',
            borderRadius: 'var(--r-input)', padding: 6,
          }}
        >
          {filtered.slice(0, 15).map(o => {
            const alGekozen = gekozenOefeningen.some(g => g.naam === o.naam)
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => voegToe(o)}
                disabled={alGekozen}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                  width: '100%', textAlign: 'left', padding: '10px 12px',
                  background: 'transparent', border: 'none', borderRadius: 10, cursor: alGekozen ? 'default' : 'pointer',
                  color: alGekozen ? 'var(--text-4)' : 'var(--text)', opacity: alGekozen ? 0.55 : 1,
                  fontFamily: 'var(--font-ui)', transition: 'background .15s',
                }}
                onMouseEnter={e => { if (!alGekozen) e.currentTarget.style.background = 'var(--surface-2)' }}
                onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
              >
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 600, letterSpacing: '0.02em', textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.naam}</span>
                  {o.categorie && <span className="eyebrow" style={{ fontSize: 9.5 }}>{o.categorie}</span>}
                </span>
                <Icon name={alGekozen ? 'check' : 'plus'} size={16} color={alGekozen ? 'var(--green)' : 'var(--accent-2)'} />
              </button>
            )
          })}
          {filtered.length === 0 && (
            <button
              type="button"
              onClick={() => setShowNewExerciseModal(true)}
              style={{
                display: 'flex', alignItems: 'center', gap: 8,
                width: '100%', textAlign: 'left', padding: '11px 12px',
                background: 'var(--accent-soft)', border: '1px solid var(--accent-line)', borderRadius: 10, cursor: 'pointer',
                color: 'var(--accent-2)', fontFamily: 'var(--font-ui)', fontSize: 13.5, fontWeight: 600, letterSpacing: '0.02em',
              }}
            >
              <Icon name="plus" size={15} color="var(--accent-2)" />
              Maak nieuwe oefening{search ? `: "${search.toUpperCase()}"` : ''}
            </button>
          )}
        </div>

        {/* Nieuwe oefening trigger */}
        <button
          type="button"
          onClick={() => setShowNewExerciseModal(true)}
          className="btn btn-ghost btn-block"
          style={{ fontSize: 14 }}
        >
          <Icon name="plus" size={16} /> Nieuwe oefening
        </button>
      </div>

      <hr className="hr" />

      {/* GEKOZEN LIJST (SLEEPBAAR) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <p className="eyebrow">Gekozen volgorde</p>
          <span className="eyebrow"><span className="num">{gekozenOefeningen.length}</span> items</span>
        </div>

        <Reorder.Group axis="y" values={gekozenOefeningen} onReorder={setGekozenOefeningen} style={{ display: 'flex', flexDirection: 'column', gap: 8, listStyle: 'none', padding: 0, margin: 0 }}>
          <AnimatePresence mode="popLayout">
            {gekozenOefeningen.map((o, i) => (
              <OrderItem
                key={o.id}
                item={o}
                index={i}
                onRemove={() => setGekozenOefeningen(gekozenOefeningen.filter(x => x.id !== o.id))}
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>

        {gekozenOefeningen.length === 0 && (
          <div
            style={{
              padding: '32px 20px', borderRadius: 'var(--r-card)', textAlign: 'center',
              border: '1px dashed ' + (lijstError ? 'var(--accent-line)' : 'var(--line-strong)'),
              background: lijstError ? 'rgba(251,94,94,0.06)' : 'transparent',
            }}
          >
            <p className="eyebrow" style={{ color: lijstError ? 'var(--red)' : 'var(--text-4)' }}>Kies oefeningen hierboven</p>
          </div>
        )}
      </div>

      {/* FOUTMELDING + OPSLAAN */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <AnimatePresence>
          {foutmelding && (
            <motion.div
              initial={{ opacity: 0, height: 0, scale: 0.95 }}
              animate={{ opacity: 1, height: 'auto', scale: 1 }}
              exit={{ opacity: 0, height: 0, scale: 0.95 }}
              className="eyebrow"
              style={{
                padding: '12px 14px', borderRadius: 'var(--r-input)', textAlign: 'center',
                background: 'rgba(251,94,94,0.10)', border: '1px solid rgba(251,94,94,0.30)', color: 'var(--red)',
              }}
            >
              {foutmelding}
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={opslaan}
          disabled={isSaving}
          className="btn btn-primary btn-block"
          style={{ opacity: isSaving ? 0.6 : 1 }}
        >
          {isSaving ? 'Bezig…' : <><Icon name="check" size={16} /> Schema opslaan</>}
        </button>
      </div>

      <NewExerciseModal
        isOpen={showNewExerciseModal}
        initialName={search}
        existingCategories={categories}
        currentUser={currentUser}
        onCancel={() => setShowNewExerciseModal(false)}
        onCreated={async (ex) => {
          setShowNewExerciseModal(false)
          const { data } = await supabase.from('oefeningen').select('*').order('naam')
          if (data) {
            setAlleOefeningen(data as OefeningRow[])
            setCategories(Array.from(new Set((data as OefeningRow[]).map(o => o.categorie))).filter(Boolean) as string[])
          }
          voegToe({ naam: ex.naam, categorie: ex.categorie })
          setSearch('')
        }}
      />
    </div>
  )
}

function OrderItem({ item, index, onRemove }: { item: ChosenExercise, index: number, onRemove: () => void }) {
  const controls = useDragControls()

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      style={{
        display: 'flex', alignItems: 'center', gap: 12, listStyle: 'none',
        background: 'var(--surface-2)', border: '1px solid var(--line)',
        borderRadius: 'var(--r-input)', padding: 10,
      }}
    >
      {/* index tag (set-tag style) */}
      <div
        style={{
          width: 34, height: 40, borderRadius: 10, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'var(--accent-soft)', color: 'var(--accent-2)', border: '1px solid var(--accent-line)',
          fontFamily: 'var(--font-num)', fontWeight: 700, fontSize: 15,
        }}
        className="num"
      >
        {index + 1}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 14, fontWeight: 600, letterSpacing: '0.02em', textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text)' }}>{item.naam}</p>
        {item.categorie && <p className="eyebrow" style={{ fontSize: 9.5, marginTop: 2 }}>{item.categorie}</p>}
      </div>

      {/* drag handle */}
      <button
        type="button"
        aria-label="Versleep"
        onPointerDown={(e) => controls.start(e)}
        className="icon-btn"
        style={{ width: 34, height: 34, cursor: 'grab', touchAction: 'none', background: 'transparent', border: 'none', color: 'var(--text-4)' }}
      >
        <Icon name="more" size={18} />
      </button>

      {/* remove */}
      <button
        type="button"
        onClick={onRemove}
        aria-label="Verwijder"
        className="icon-btn"
        style={{ width: 34, height: 34, background: 'transparent', border: 'none', color: 'var(--text-4)' }}
        onMouseEnter={e => { e.currentTarget.style.color = 'var(--red)' }}
        onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-4)' }}
      >
        <Icon name="trash" size={16} />
      </button>
    </Reorder.Item>
  )
}
