'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { IntensitySelector } from './workout/IntensitySelector'
import RestTimer from './workout/RestTimer' 
import PRCard from './workout/PRCard'
import confetti from 'canvas-confetti'
import { SetRow } from './workout/SetRow'
import { Reorder } from 'framer-motion'
import { processVoiceCommand } from '@/app/actions' // Zorg dat deze in je actions.ts staat

type LogEntry = {
  id?: number
  oefening_naam: string
  sets_data: { gewicht: number; reps: number; type?: string }[]
  notitie?: string
  categorie?: string
}

interface WorkoutFormProps {
  selectedDate: string
  onSaved: () => void
  initialLog?: LogEntry | null
  onCancelEdit?: () => void
  currentUser: string
}

function WarmupWizard({ targetWeight, onClose }: { targetWeight: number, onClose: () => void }) {
    const steps = [
        { label: 'Bar',     pct: 0,    weight: 20, reps: 20 },
        { label: 'Flow',    pct: 0.40, weight: Math.round((targetWeight * 0.40) / 2.5) * 2.5, reps: 10 },
        { label: 'Prep',    pct: 0.60, weight: Math.round((targetWeight * 0.60) / 2.5) * 2.5, reps: 5 },
        { label: 'Ramp',    pct: 0.80, weight: Math.round((targetWeight * 0.80) / 2.5) * 2.5, reps: 3 },
        { label: 'Potent',  pct: 0.90, weight: Math.round((targetWeight * 0.90) / 2.5) * 2.5, reps: 1 },
    ].filter(s => s.weight < targetWeight && s.weight > 0)

    const uniqueSteps = steps.filter((s, i, self) => 
        i === self.findIndex((t) => (t.weight === s.weight))
    )

    return (
        <div className="bg-zinc-900 border border-primary/30 rounded-2xl p-4 mb-4 animate-in slide-in-from-top-4 duration-300 shadow-xl relative">
            <button onClick={onClose} className="absolute top-2 right-2 text-zinc-500 hover:text-white">✕</button>
            <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-2">
                <span className="text-lg">🔥</span>
                <div>
                    <h4 className="text-[10px] font-black text-primary uppercase tracking-widest">Warmup Protocol</h4>
                    <p className="text-[9px] text-zinc-500">Target: <span className="text-white font-bold">{targetWeight}kg</span></p>
                </div>
            </div>
            <div className="space-y-2">
                {uniqueSteps.map((s, i) => (
                    <div key={i} className="flex justify-between items-center group">
                        <div className="flex flex-col">
                            <span className="text-[8px] font-black uppercase text-zinc-500 group-hover:text-primary transition-colors">{s.label}</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="text-sm font-black text-white">{s.weight}kg</span>
                            <span className="text-[10px] font-bold text-zinc-600">x {s.reps}</span>
                        </div>
                    </div>
                ))}
                <div className="mt-2 pt-2 border-t border-dashed border-white/10 flex justify-between items-center opacity-50">
                    <span className="text-[8px] uppercase text-zinc-500 font-bold">Work Set</span>
                    <span className="text-sm font-black text-white">{targetWeight}kg</span>
                </div>
            </div>
        </div>
    )
}

export default function WorkoutForm({ selectedDate, onSaved, initialLog, onCancelEdit, currentUser }: WorkoutFormProps) {
  const [naam, setNaam] = useState('')
  const [sets, setSets] = useState<{ id: string; gewicht: number | string; reps: number | string; type?: string; locked: boolean }[]>([
    { id: 'init-1', gewicht: '', reps: '', type: 'normal', locked: false }
  ])
  const [notitie, setNotitie] = useState('')
  const [intensity, setIntensity] = useState<'easy' | 'solid' | 'fail' | 'failed' | null>(null)
  
  const [isSaving, setIsSaving] = useState(false)
  const [ghostSets, setGhostSets] = useState<any[] | null>(null)
  const [alleOefeningen, setAlleOefeningen] = useState<any[]>([])
  const [availableCategories, setAvailableCategories] = useState<string[]>([])
  const [selCat, setSelCat] = useState<string | null>(null)
  const [showPRCard, setShowPRCard] = useState<{exercise: string, weight: number, reps: number} | null>(null)
  
  const [showWarmupWizard, setShowWarmupWizard] = useState(false)
  const [warmupTarget, setWarmupTarget] = useState<string>('')

  // --- VOICE STATE ---
  const [isListening, setIsListening] = useState(false)

  const generateId = () => Math.random().toString(36).substr(2, 9)

  // --- TITAN VOICE PROTOCOL ---
  const startTitanProtocol = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return alert("Je browser ondersteunt geen spraakherkenning.");

    const recognition = new SpeechRecognition();
    recognition.lang = 'nl-NL';
    recognition.interimResults = false;

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setIsListening(false);

      const data = await processVoiceCommand(transcript);
      
      if (data) {
        // 1. Oefening naam invullen
        if (data.exercise) setNaam(data.exercise.toUpperCase());
        
        // 2. Sets verwerken
        const count = data.sets_count || 1;
        
        setSets(prev => {
          // Als het maar 1 set is, vullen we gewoon de laatste set aan die open staat
          if (count === 1) {
            const newSets = [...prev];
            const lastIndex = newSets.length - 1;
            if (data.weight) newSets[lastIndex].gewicht = data.weight;
            if (data.reps) newSets[lastIndex].reps = data.reps;
            return newSets;
          } 
          
          // Als er meer sets zijn (bijv. "10 sets"), maken we die in één keer aan
          const generatedSets = [];
          for (let i = 0; i < count; i++) {
            generatedSets.push({
              id: generateId(),
              gewicht: data.weight || '',
              reps: data.reps || '',
              type: 'normal',
              locked: false
            });
          }
          return generatedSets;
        });
      }
    };

    recognition.start();
  };

  useEffect(() => {
    if (initialLog) {
      setNaam(initialLog.oefening_naam)
      setSets(initialLog.sets_data.map(s => ({ ...s, id: generateId(), locked: true })) || [{ id: generateId(), gewicht: '', reps: '', locked: false }])
      setSelCat(initialLog.categorie || null)
      let noteText = initialLog.notitie || ''
      if (noteText.includes('[EASY]')) { setIntensity('easy'); noteText = noteText.replace('[EASY]', '').trim(); }
      else if (noteText.includes('[SOLID]')) { setIntensity('solid'); noteText = noteText.replace('[SOLID]', '').trim(); }
      else if (noteText.includes('[FAIL]')) { setIntensity('fail'); noteText = noteText.replace('[FAIL]', '').trim(); }
      else if (noteText.includes('[FAILED]')) { setIntensity('failed'); noteText = noteText.replace('[FAILED]', '').trim(); }
      else { setIntensity(null); }
      setNotitie(noteText)
      setGhostSets(null)
    } else {
      setNaam('')
      setSets([{ id: generateId(), gewicht: '', reps: '', locked: false }])
      setNotitie('')
      setIntensity(null)
      setSelCat(null)
    }
  }, [initialLog])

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

  useEffect(() => {
    if (initialLog) return
    const fetchGhost = async () => {
      if (naam.length < 3) { setGhostSets(null); return }
      const { data } = await supabase.from('logs').select('sets_data, notitie').eq('oefening_naam', naam).eq('username', currentUser).lt('datum', selectedDate).order('datum', { ascending: false }).limit(1)
      if (data?.[0]) {
          setGhostSets(data[0].sets_data)
          const maxGhost = Math.max(...data[0].sets_data.filter((s:any) => s.type !== 'warmup').map((s:any) => s.gewicht || 0))
          if (maxGhost > 0) setWarmupTarget(maxGhost.toString())
      } else {
          setGhostSets(null)
          setWarmupTarget('')
      }
    }
    fetchGhost()
  }, [naam, selectedDate, initialLog, currentUser])

  const handleSetChange = (index: number, updatedSet: any) => {
    const newSets = [...sets]
    newSets[index] = updatedSet
    setSets(newSets)
  }

  const addSet = () => {
    setSets([...sets, { id: generateId(), gewicht: '', reps: '', type: 'normal', locked: false }])
  }

  const toggleLock = (index: number) => {
    const newSets = [...sets]; const current = newSets[index];
    current.locked = !current.locked;
    setSets(newSets)
  }

  const removeSet = (index: number) => {
     const newSets = sets.filter((_, i) => i !== index)
     setSets(newSets.length ? newSets : [{ id: generateId(), gewicht: '', reps: '', locked: false }])
  }

  const renderPreviousSession = () => {
    if (!ghostSets || ghostSets.length === 0) return null;
    return (
      <div className="bg-zinc-900/40 border border-white/5 rounded-2xl p-4 mb-2 animate-in slide-in-from-top-2 duration-500">
        <div className="flex justify-between items-center mb-3 border-b border-white/5 pb-2">
          <h4 className="text-[10px] font-black text-zinc-500 uppercase tracking-[0.2em]">Previous Session</h4>
          <span className="text-[9px] font-bold text-blue-500/50 uppercase tracking-widest">{currentUser} History</span>
        </div>
        <div className="space-y-2">
          {ghostSets.map((s: any, i: number) => (
            <div key={i} className="flex justify-between items-center opacity-40">
              <span className="text-[9px] font-mono text-zinc-600 w-8">SET {i + 1}</span>
              <div className="flex gap-4 font-mono">
                <span className="text-xs font-bold text-white w-10 text-right">{s.gewicht}kg</span>
                <span className="text-xs text-zinc-600">×</span>
                <span className="text-xs font-bold text-white w-6 text-left">{s.reps}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    const matching = alleOefeningen.find(o => o.naam === naam)
    const finalNote = intensity ? `[${intensity.toUpperCase()}] ${notitie}` : notitie
    const cleanSets = sets.map(({ id, locked, gewicht, reps, ...rest }) => ({ ...rest, gewicht: typeof gewicht === 'string' ? (parseFloat(gewicht) || 0) : gewicht, reps: typeof reps === 'string' ? (parseFloat(reps) || 0) : reps }))
    const validSets = cleanSets.filter(s => s.reps > 0 || s.gewicht > 0 || (s.gewicht === 0 && s.reps > 0))

    const payload = { oefening_naam: naam, username: currentUser, datum: selectedDate, sets_data: validSets, notitie: finalNote, categorie: selCat || matching?.categorie || 'Overig' }

    const { data: todayLogs } = await supabase.from('logs').select('sets_data').eq('oefening_naam', naam).eq('username', currentUser).eq('datum', selectedDate)
    let maxToday = 0
    if (todayLogs) todayLogs.forEach(log => log.sets_data.forEach((s: any) => { if (s.gewicht > maxToday && s.type !== 'warmup') maxToday = s.gewicht }))

    let error;
    if (initialLog?.id) { const res = await supabase.from('logs').update(payload).eq('id', initialLog.id); error = res.error } 
    else { const res = await supabase.from('logs').insert([payload]); error = res.error }

    if (!error) {
      if (!initialLog && ghostSets && ghostSets.length > 0) {
        const currentMax = Math.max(...validSets.filter(s => s.type !== 'warmup').map(s => s.gewicht))
        const prevMax = Math.max(...ghostSets.filter((s:any) => s.type !== 'warmup').map((s: any) => s.gewicht))
        if (prevMax > 0 && currentMax > prevMax && currentMax > maxToday && intensity !== 'failed') {
           confetti({ particleCount: 150, spread: 70, origin: { y: 0.7 }, colors: ['#3b82f6', '#f59e0b'] })
           setShowPRCard({ exercise: naam, weight: currentMax, reps: validSets.find(s => s.gewicht === currentMax)?.reps || 0 })
        }
      }
      if (!initialLog) { setNaam(''); setSets([{ id: generateId(), gewicht: '', reps: '', locked: false }]); setNotitie(''); setIntensity(null); setSelCat(null); setWarmupTarget(''); setShowWarmupWizard(false); } 
      else { if (onCancelEdit) onCancelEdit() }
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
          <div className="flex gap-2">
              <div className="relative flex-1">
                <input list="stealth-oef" value={naam} onChange={e => setNaam(e.target.value)} placeholder="OEFENING NAAM" className={THEME.input + " font-black pr-10 uppercase tracking-widest"} required />
                {!initialLog && ghostSets && <div className="absolute right-3 top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-primary rounded-full animate-pulse shadow-[0_0_8px_var(--primary)]" />}
              </div>
              
              {/* TITAN VOICE CONTROL BUTTON */}
              {!initialLog && (
                <button 
                  type="button" 
                  onClick={startTitanProtocol}
                  className={`w-12 rounded-xl border flex items-center justify-center transition-all ${
                    isListening 
                    ? 'bg-red-500 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.5)] animate-pulse' 
                    : 'bg-zinc-900 border-white/10 text-zinc-500 hover:text-primary hover:border-primary/50'
                  }`}
                >
                  <span className="text-lg">{isListening ? '🛑' : '🎙️'}</span>
                </button>
              )}

              {!initialLog && naam.length > 2 && (
                  <button 
                    type="button" 
                    onClick={() => setShowWarmupWizard(!showWarmupWizard)}
                    className={`px-3 rounded-xl border flex items-center justify-center transition-all ${
                        showWarmupWizard 
                        ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' 
                        : 'bg-zinc-900 border-white/10 text-zinc-500 hover:text-primary hover:border-primary/50'
                    }`}
                  >
                      🔥
                  </button>
              )}
          </div>

          {showWarmupWizard && (
              <div className="bg-black/40 border border-white/10 rounded-2xl p-4 animate-in slide-in-from-top-2">
                  <div className="flex flex-col gap-2 mb-4">
                      <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Target Weight (kg)</label>
                      <input 
                        type="number" 
                        autoFocus
                        value={warmupTarget} 
                        onChange={e => setWarmupTarget(e.target.value)} 
                        placeholder="100" 
                        className="bg-transparent border-b-2 border-primary text-2xl font-black text-white focus:outline-none w-full pb-1"
                      />
                  </div>
                  {parseFloat(warmupTarget) > 20 && (
                      <WarmupWizard targetWeight={parseFloat(warmupTarget)} onClose={() => setShowWarmupWizard(false)} />
                  )}
              </div>
          )}

          {!initialLog && naam.length >= 3 && !showWarmupWizard && renderPreviousSession()}
        </div>

        <datalist id="stealth-oef">{filteredOefeningen.map((o, i) => <option key={i} value={o.naam} />)}</datalist>
        <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
          {availableCategories.map(c => <button key={c} type="button" onClick={() => setSelCat(selCat === c ? null : c)} className={`px-4 py-2 rounded-xl text-[9px] font-bold uppercase whitespace-nowrap transition-all ${selCat === c ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white/5 text-zinc-500 hover:text-zinc-300'}`}>{c}</button>)}
        </div>

        <div className="space-y-2 border-t border-white/5 pt-4">
             <Reorder.Group axis="y" values={sets} onReorder={setSets} className="space-y-2">
                 {sets.map((s, i) => (
                    <SetRow 
                        key={s.id} 
                        index={i} 
                        set={s} 
                        ghost={ghostSets?.[i] || null} 
                        onChange={(updated) => handleSetChange(i, updated)}
                        onToggleLock={() => toggleLock(i)}
                        onRemove={() => removeSet(i)}
                        showRemove={sets.length > 1}
                    />
                 ))}
             </Reorder.Group>

             <button type="button" onClick={addSet} className="w-full py-3 mt-2 border border-dashed border-white/10 rounded-xl text-[10px] font-black uppercase text-zinc-500 hover:text-white hover:border-white/30 hover:bg-white/5 transition-all active:scale-95">
               + Set Toevoegen
             </button>
        </div>
        
        <div className="pt-2 flex flex-col gap-2">
          <IntensitySelector value={intensity} onChange={setIntensity} />
          <input type="text" value={notitie} onChange={(e) => setNotitie(e.target.value)} placeholder="Notitie (bijv: volgende keer zwaarder)" className="w-full bg-transparent border-b border-white/10 p-2 text-xs text-zinc-300 outline-none focus:border-blue-500" />
        </div>

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={isSaving} className={THEME.btnPrimary + " flex-[2] py-4"}>
            {isSaving ? 'SAVING...' : (initialLog ? 'UPDATE LOG' : 'SAVE LOG')}
          </button>
        </div>
      </form>

      {showPRCard && (
        <PRCard exercise={showPRCard.exercise} weight={showPRCard.weight} reps={showPRCard.reps} date={new Date().toLocaleDateString('nl-NL')} onClose={() => setShowPRCard(null)} />
      )}
    </section>
  )
}