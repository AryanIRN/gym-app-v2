'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Icon, IconBadge } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'

interface CardioEntry {
  id: number
  incline: number | null
  snelheid: number | null
  duur_min: number | null
}

interface CardioCardProps {
  currentUser: string
  selectedDate: string
}

/**
 * Per-day cardio card. A row in `cardio_logs` means "cardio gedaan" for that
 * day; tapping "Ja" creates it immediately, "Nee" deletes it. Incline,
 * snelheid en duur zijn optionele details die je daarna invult.
 */
export default function CardioCard({ currentUser, selectedDate }: CardioCardProps) {
  const toast = useToast()
  const [loaded, setLoaded] = useState(false)
  const [entry, setEntry] = useState<CardioEntry | null>(null)
  const [incline, setIncline] = useState('')
  const [snelheid, setSnelheid] = useState('')
  const [duur, setDuur] = useState('')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    // live: een trage reactie van een vorige datum mag de nieuwe niet overschrijven
    let live = true
    supabase
      .from('cardio_logs')
      .select('id, incline, snelheid, duur_min')
      .eq('username', currentUser)
      .eq('datum', selectedDate)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!live) return
        if (error) {
          console.error('Cardio laden mislukt:', error)
          return
        }
        setEntry(data)
        setIncline(data?.incline != null ? String(data.incline) : '')
        setSnelheid(data?.snelheid != null ? String(data.snelheid) : '')
        setDuur(data?.duur_min != null ? String(data.duur_min) : '')
        setDirty(false)
        setLoaded(true)
      })
    return () => { live = false }
  }, [currentUser, selectedDate])

  const choose = async (ja: boolean) => {
    if (busy || ja === !!entry) return
    setBusy(true)
    if (ja) {
      const { data, error } = await supabase
        .from('cardio_logs')
        .upsert(
          { username: currentUser, datum: selectedDate },
          { onConflict: 'username,datum' }
        )
        .select('id, incline, snelheid, duur_min')
        .single()
      setBusy(false)
      if (error || !data) {
        console.error('Cardio opslaan mislukt:', error)
        toast({ message: 'Opslaan mislukt' })
        return
      }
      setEntry(data)
      setDirty(false)
    } else {
      const { error } = await supabase.from('cardio_logs').delete().eq('id', entry!.id)
      setBusy(false)
      if (error) {
        console.error('Cardio verwijderen mislukt:', error)
        toast({ message: 'Verwijderen mislukt' })
        return
      }
      setEntry(null)
      setIncline('')
      setSnelheid('')
      setDuur('')
      setDirty(false)
      toast({ message: 'Cardio verwijderd' })
    }
  }

  const save = async () => {
    if (!entry || busy) return
    setBusy(true)
    const num = (v: string) => (v.trim() === '' ? null : Number(v))
    const { error } = await supabase
      .from('cardio_logs')
      .update({ incline: num(incline), snelheid: num(snelheid), duur_min: num(duur) })
      .eq('id', entry.id)
    setBusy(false)
    if (error) {
      console.error('Cardio opslaan mislukt:', error)
      toast({ message: 'Opslaan mislukt' })
      return
    }
    setDirty(false)
    toast({ message: 'Cardio opgeslagen' })
  }

  // Number inputs accept a comma as decimal separator (Dutch keyboards).
  const onNum = (set: (v: string) => void) => (v: string) => {
    set(v.replace(',', '.'))
    setDirty(true)
  }

  const didCardio = !!entry

  return (
    <div className="card anim-up">
      <div className="row">
        <IconBadge icon="heart" tone="red" size="sm" />
        <div className="row-main">
          <p className="row-title">Cardio</p>
          <p className="row-meta">{didCardio ? 'Gedaan' : 'Vandaag gedaan?'}</p>
        </div>
        <div className="seg" style={{ width: 116, opacity: loaded ? 1 : 0.5 }}>
          <button className={didCardio ? 'on' : ''} onClick={() => choose(true)} disabled={!loaded || busy}>
            Ja
          </button>
          <button className={!didCardio ? 'on' : ''} onClick={() => choose(false)} disabled={!loaded || busy}>
            Nee
          </button>
        </div>
      </div>

      {didCardio && (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <div className="field">
              <input
                type="number"
                inputMode="decimal"
                placeholder="0"
                value={incline}
                onChange={e => onNum(setIncline)(e.target.value)}
                className="set-input"
              />
              <span className="field-label">INCLINE</span>
            </div>
            <div className="field">
              <input
                type="number"
                inputMode="decimal"
                placeholder="0"
                value={snelheid}
                onChange={e => onNum(setSnelheid)(e.target.value)}
                className="set-input"
              />
              <span className="field-label">KM/U</span>
            </div>
            <div className="field">
              <input
                type="number"
                inputMode="numeric"
                placeholder="0"
                value={duur}
                onChange={e => onNum(setDuur)(e.target.value)}
                className="set-input"
              />
              <span className="field-label">MIN</span>
            </div>
          </div>

          {dirty && (
            <button onClick={save} disabled={busy} className="btn btn-soft btn-sm btn-block">
              <Icon name="check" size={14} stroke={2.2} /> Cardio opslaan
            </button>
          )}
        </div>
      )}
    </div>
  )
}
