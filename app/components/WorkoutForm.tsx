'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { IntensitySelector } from './workout/IntensitySelector'
import { SetRow } from './workout/SetRow'
import { RestTimer } from './workout/RestTimer'
import { SessionAnalysis } from './workout/SessionAnalysis'
import confetti from 'canvas-confetti'

type LogEntry = {
  id?: number
  oefening_naam: string
  sets_data: { gewicht: number; reps: number }[]
  notitie?: string
  categorie?: string
}

interface WorkoutFormProps {
  selectedDate: string
  onSaved: () => void
  initialLog?: LogEntry | null
  onCancelEdit?: () => void
}

export default function WorkoutForm({ selectedDate, onSaved, initialLog, onCancelEdit }: WorkoutFormProps) {
  const [naam, setNaam] = useState('')
  const [sets, setSets] = useState<{ gewicht: number; reps: number }[]>([{ gewicht: 0, reps: 0 }])
  const [notitie, setNotitie] = useState('')
  const [intensity, setIntensity] = useState<'easy' | 'solid' | 'fail' | null>(null)
  
  const [isSaving, setIsSaving] = useState(false)
  const [smartLoad, setSmartLoad] = useState<string | null>(null)
  const [ghostSets, setGhostSets] = useState<any[] | null>(null)
  
  const [alleOefeningen, setAlleOefeningen] = useState<any[]>([])
  const [availableCategories, setAvailableCategories] = useState<string[]>([])
  const [selCat, setSelCat] = useState<string | null>(null)

  // 1. EDIT MODUS
  useEffect(() => {
    if (initialLog) {
      setNaam(initialLog.oefening_naam)
      setSets(initialLog.sets_data || [{ gewicht: 0, reps: 0 }])
      setSelCat(initialLog.categorie || null)
      
      let noteText = initialLog.notitie || ''
      if (noteText.includes('[EASY]')) { setIntensity('easy'); noteText = noteText.replace('[EASY]', '').trim(); }
      else if (noteText.includes('[SOLID]')) { setIntensity('solid'); noteText = noteText.replace('[SOLID]', '').trim(); }
      else if (noteText.includes('[FAIL]')) { setIntensity('fail'); noteText = noteText.replace('[FAIL]', '').trim(); }
      else { setIntensity(null); }
      
      setNotitie(noteText)
      setSmartLoad(null)
      setGhostSets(null)
    } else {
      setNaam('')
      setSets([{ gewicht: 0, reps: 0 }])
      setNotitie('')
      setIntensity(null)
      setSelCat(null)
    }
  }, [initialLog])

  // 2. Data laden
  useEffect(() => {
    const loadData = async () => {
      const { data } = await supabase.from('oefeningen').select('naam, categorie').order('naam')
      if (data) {
        setAlleOefeningen(data)
        setAvailableCategories(Array.from(new Set(data.map((o: any) => o.categorie))).filter(Boolean) as string[])
      }
    }
    loadData()
  }, [])

  // 3. Ghost Data
  useEffect(() => {
    if (initialLog) return

    const fetchGhost = async () => {
      if (naam.length < 3) return setSmartLoad(null)
      
      const { data } = await supabase
        .from('logs')
        .select('sets_data, notitie')
        .eq('oefening_naam', naam)
        .lt('datum', selectedDate)
        .order('datum', { ascending: false })
        .limit(1)

      if (data?.[0]) {
        const prevSets = data[0].sets_data
        setGhostSets(prevSets)
        
        const topSet = prevSets.reduce((prev: any, curr: any) => (curr.gewicht > prev.gewicht) ? curr : prev)
        const prevNote = data[0].notitie || ''

        if (sets.length === 1 && sets[0].gewicht === 0) {
          setSets(prevSets.map(() => ({ gewicht: 0, reps: 0 })))
        }

        setSmartLoad(`Vorige: ${prevSets.length} sets | Top: ${topSet.gewicht}kg × ${topSet.reps} ${prevNote ? `| 📝 ${prevNote}` : ''}`)
      } else {
        setSmartLoad(null)
        setGhostSets(null)
      }
    }
    fetchGhost()
  }, [naam, selectedDate, initialLog])

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    
    const matching = alleOefeningen.find(o => o.naam === naam)
    const finalNote = intensity ? `[${intensity.toUpperCase()}] ${notitie}` : notitie
    const cleanSets = sets.filter(s => s.gewicht > 0)

    const payload = {
      oefening_naam: naam,
      datum: selectedDate,
      sets_data: cleanSets,
      notitie: finalNote,
      categorie: selCat || matching?.categorie || 'Overig'
    }

    // --- NIEUW: Check wat je vandaag al hebt gedaan ---
    const { data: todayLogs } = await supabase
      .from('logs')
      .select('sets_data')
      .eq('oefening_naam', naam)
      .eq('datum', selectedDate)

    // Bereken het dag-record tot nu toe
    let maxToday = 0
    if (todayLogs) {
      todayLogs.forEach(log => {
        // Skip de log die we nu aan het editen zijn (anders vergelijk je met jezelf)
        // Maar aangezien confetti alleen bij nieuwe logs werkt, is dit vooral voor de zekerheid
        log.sets_data.forEach((s: any) => {
          if (s.gewicht > maxToday) maxToday = s.gewicht
        })
      })
    }
    // -------------------------------------------------

    let error;

    if (initialLog?.id) {
      const res = await supabase.from('logs').update(payload).eq('id', initialLog.id)
      error = res.error
    } else {
      const res = await supabase.from('logs').insert([payload])
      error = res.error
    }

    if (!error) {
      // --- SLIMME CONFETTI LOGICA ---
      // We vuren confetti alleen als:
      // 1. Het een nieuwe log is (geen edit)
      // 2. We ghost data hebben (vorige sessie historie)
      // 3. Je huidige max hoger is dan vorige sessie max
      // 4. NIEUW: Je huidige max OOK hoger is dan wat je vandaag al hebt gedaan
      if (!initialLog && ghostSets && ghostSets.length > 0) {
        const currentMax = Math.max(...cleanSets.map(s => s.gewicht))
        const prevMax = Math.max(...ghostSets.map((s: any) => s.gewicht))
        
        if (prevMax > 0 && currentMax > prevMax && currentMax > maxToday) {
           confetti({ particleCount: 150, spread: 70, origin: { y: 0.7 }, colors: ['#3b82f6', '#f59e0b'] })
        }
      }
      // -----------------------------------------

      setNaam('')
      setSets([{ gewicht: 0, reps: 0 }])
      setNotitie('')
      setIntensity(null)
      setSelCat(null)
      onSaved()
    }
    setIsSaving(false)
  }

  const filteredOefeningen = selCat ? alleOefeningen.filter(o => o.categorie === selCat) : alleOefeningen

  return (
    <section className="space-y-4">
      {!initialLog && <RestTimer />}

      <form onSubmit={save} className={`${THEME.card} ${THEME.surface} space-y-4 border ${initialLog ? 'border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.1)]' : 'border-transparent'}`}>
        
        {initialLog && (
          <div className="flex justify-between items-center pb-2 border-b border-white/5">
            <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest animate-pulse">⚠️ EDIT MODE</span>
            <button type="button" onClick={onCancelEdit} className="text-[10px] text-zinc-500 hover:text-white uppercase tracking-wider">Cancel</button>
          </div>
        )}

        <div className="space-y-2">
          <div className="relative">
            <input list="stealth-oef" value={naam} onChange={e => setNaam(e.target.value)} placeholder="OEFENING NAAM" className={THEME.input + " font-black pr-10 uppercase tracking-widest"} required />
            {!initialLog && smartLoad && <div className="absolute right-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse shadow-[0_0_8px_#3b82f6]" />}
          </div>
          
          {!initialLog && smartLoad && (
            <div className="bg-blue-600/5 border-l-2 border-blue-500/50 px-3 py-2 rounded-r-xl animate-in slide-in-from-top-1">
              <p className="text-[10px] text-blue-400 italic leading-relaxed">{smartLoad}</p>
            </div>
          )}
        </div>

        <datalist id="stealth-oef">{filteredOefeningen.map((o, i) => <option key={i} value={o.naam} />)}</datalist>

        <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
          {availableCategories.map(c => (
            <button key={c} type="button" onClick={() => setSelCat(selCat === c ? null : c)} className={`px-4 py-2 rounded-xl text-[9px] font-bold uppercase whitespace-nowrap transition-all ${selCat === c ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'bg-white/5 text-zinc-500'}`}>{c}</button>
          ))}
        </div>

        <div className="space-y-2 border-t border-white/5 pt-4">
          {sets.map((s, i) => (
            <SetRow key={i} index={i} set={s} ghost={ghostSets?.[i]} onChange={(data) => {const n=[...sets]; n[i]=data; setSets(n)}} onRemove={() => setSets(sets.filter((_, idx) => idx !== i))} showRemove={sets.length > 1} />
          ))}
        </div>

        <div className="pt-2 flex flex-col gap-2">
          <IntensitySelector value={intensity} onChange={setIntensity} />
          <input type="text" value={notitie} onChange={(e) => setNotitie(e.target.value)} placeholder="Notitie (bijv: volgende keer zwaarder)" className="w-full bg-transparent border-b border-white/10 p-2 text-xs text-zinc-300 outline-none focus:border-blue-500" />
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={() => setSets([...sets, {gewicht: 0, reps: 0}])} className={THEME.btnSecondary + " flex-1 py-4 text-[10px]"}>+ ADD SET</button>
          <button type="submit" disabled={isSaving} className={THEME.btnPrimary + " flex-[2] py-4"}>
            {isSaving ? 'SAVING...' : (initialLog ? 'UPDATE LOG' : 'SAVE LOG')}
          </button>
        </div>
      </form>

      {!initialLog && <SessionAnalysis selectedDate={selectedDate} />}
    </section>
  )
}