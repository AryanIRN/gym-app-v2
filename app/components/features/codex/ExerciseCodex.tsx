'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import ProgressChart from './ProgressChart'
import OneRepMaxCalculator from './OneRepMaxCalculator'

interface CodexEntry {
  naam: string
  categorie: string
  spiergroep: string | null
  uitleg: string | null
  tips: string | null
  totalVolume: number
  allTimeMax: number // Dit blijft de zwaarste 'single' ooit getild
  timesPerformed: number
  lastDone: string | null
  history: { date: string; value: number }[] // Dit wordt de historie van e1RM
}

export default function ExerciseCodex({ currentUser, initialExerciseName, onBack }: { currentUser: string, initialExerciseName?: string | null, onBack?: () => void }) {
  const [exercises, setExercises] = useState<CodexEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedExercise, setSelectedExercise] = useState<CodexEntry | null>(null)
  const [showCalculator, setShowCalculator] = useState(false)

  useEffect(() => {
    const fetchData = async () => {
      const { data: dbExercises } = await supabase.from('oefeningen').select('*').order('naam')
      const { data: logs } = await supabase
        .from('logs')
        .select('oefening_naam, datum, sets_data')
        .eq('username', currentUser)
        .order('datum', { ascending: true })

      if (dbExercises) {
        const codexMap: { [key: string]: CodexEntry } = {}

        dbExercises.forEach((dbEx: any) => {
          codexMap[dbEx.naam] = {
            naam: dbEx.naam,
            categorie: dbEx.categorie || 'Overig',
            spiergroep: dbEx.spiergroep || null,
            uitleg: dbEx.uitleg || null,
            tips: dbEx.tips || null,
            totalVolume: 0,
            allTimeMax: 0,
            timesPerformed: 0,
            lastDone: null,
            history: [] 
          }
        })

        if (logs) {
          logs.forEach(log => {
            if (!codexMap[log.oefening_naam]) {
               codexMap[log.oefening_naam] = {
                 naam: log.oefening_naam, categorie: 'Custom', spiergroep: null,
                 uitleg: 'Geen beschrijving beschikbaar.', tips: null,
                 totalVolume: 0, allTimeMax: 0, timesPerformed: 0,
                 lastDone: null, history: []
               }
            }

            const entry = codexMap[log.oefening_naam]
            entry.timesPerformed += 1
            entry.lastDone = log.datum 

            let sessionMaxWeight = 0 

            if (Array.isArray(log.sets_data)) {
                log.sets_data.forEach((s: any) => {
                    const w = parseFloat(s.gewicht) || 0
                    const r = parseFloat(s.reps) || 0
                    
                    if (s.type !== 'warmup' && w > 0 && r > 0) {
                        entry.totalVolume += (w * r)
                        
                        // 1. All-time peak weight
                        if (w > entry.allTimeMax) entry.allTimeMax = w

                        // 2. Session peak weight tracking
                        if (w > sessionMaxWeight) sessionMaxWeight = w
                    }
                })
            }
            
            // Push actual peak weight to history
            if (sessionMaxWeight > 0) {
                entry.history.push({ 
                    date: log.datum, 
                    value: sessionMaxWeight 
                })
            }
          })
        }
        setExercises(Object.values(codexMap).sort((a, b) => a.naam.localeCompare(b.naam)))
      }
      setLoading(false)
    }
    fetchData()
  }, [currentUser])

  // EFFECT VOOR DEEP LINKING VANUIT HALL OF FAME
  useEffect(() => {
    if (initialExerciseName && exercises.length > 0) {
      const target = exercises.find(ex => ex.naam === initialExerciseName)
      if (target) {
        setSelectedExercise(target)
        setShowCalculator(false)
      }
    }
  }, [initialExerciseName, exercises])

  const filtered = exercises.filter(ex => 
    ex.naam.toLowerCase().includes(search.toLowerCase()) ||
    ex.categorie.toLowerCase().includes(search.toLowerCase()) ||
    (ex.spiergroep && ex.spiergroep.toLowerCase().includes(search.toLowerCase()))
  )

  if (selectedExercise) {
    return (
      <div className="space-y-4 animate-in fade-in slide-in-from-right-8 duration-300 pb-10">
          <button 
              onClick={() => { 
                setSelectedExercise(null); 
                setShowCalculator(false);
                if (onBack) onBack();
              }}
              className="flex items-center gap-2 text-[10px] font-black text-neutral-500 hover:text-white uppercase tracking-[0.2em] mb-2"
          >
              ← Titan Codex
          </button>

          {showCalculator ? (
             <OneRepMaxCalculator 
                initialWeight={selectedExercise.allTimeMax} 
                onClose={() => setShowCalculator(false)} 
             />
          ) : (
             <div className={`${THEME.card} ${THEME.surface} border-primary/20 shadow-[0_0_30px_rgba(var(--primary),0.15)] relative`}>
                <button 
                    onClick={() => setShowCalculator(true)}
                    className="absolute top-4 right-4 w-10 h-10 flex items-center justify-center bg-neutral-900 border border-white/10 hover:border-primary/50 rounded-xl group transition-all z-10 shadow-lg"
                >
                    <span className="text-xl grayscale group-hover:grayscale-0 group-hover:scale-110 transition-all">🔮</span>
                </button>

                <div className="flex justify-between items-start border-b border-white/5 pb-4 mb-4 pr-14">
                    <div className="w-full">
                        <div className="flex gap-2 mb-2">
                            <span className="px-2 py-0.5 rounded bg-primary/10 border border-primary/20 text-[8px] font-black text-primary uppercase tracking-widest">
                                {selectedExercise.categorie}
                            </span>
                            {selectedExercise.spiergroep && (
                                <span className="px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/20 text-[8px] font-black text-purple-400 uppercase tracking-widest">
                                    {selectedExercise.spiergroep}
                                </span>
                            )}
                        </div>
                        <h2 className="text-xl sm:text-2xl font-black text-white italic">{selectedExercise.naam}</h2>
                    </div>
                </div>

                <div className="mb-8">
                    <div className="flex items-center justify-between mb-2 px-1">
                        <div>
                            <h3 className="text-[10px] font-black text-neutral-400 uppercase tracking-widest">Peak Load History</h3>
                            <p className="text-[7px] text-neutral-600 font-bold uppercase tracking-tighter">Zwaarste Gewicht Per Sessie</p>
                        </div>
                        {selectedExercise.history.length > 1 && (
                            <div className="text-right">
                                <span className="text-[9px] font-black text-green-500 bg-green-500/10 px-2 py-0.5 rounded-full border border-green-500/20">
                                    +{(selectedExercise.history[selectedExercise.history.length - 1].value - selectedExercise.history[0].value).toFixed(0)}KG GROEI
                                </span>
                            </div>
                        )}
                    </div>
                    {/* De grafiek krijgt het zwaarste 'echte' gewicht mee als referentielijn */}
                    <ProgressChart data={selectedExercise.history} weightPR={selectedExercise.allTimeMax} />
                </div>

                <div className="grid grid-cols-3 gap-2 mb-6 border-t border-white/5 pt-6">
                    <div className="bg-black/40 rounded-xl p-3 border border-white/5 text-center">
                        <p className="text-[7px] text-neutral-500 font-black uppercase tracking-widest mb-1">Zwaarste Record</p>
                        <p className="text-lg font-black text-white">{selectedExercise.allTimeMax}<span className="text-[8px] ml-0.5 text-neutral-600">KG</span></p>
                    </div>
                    <div className="bg-black/40 rounded-xl p-3 border border-white/5 text-center">
                        <p className="text-[7px] text-neutral-500 font-black uppercase tracking-widest mb-1">Totale Tonnage</p>
                        <p className="text-lg font-black text-primary">{(selectedExercise.totalVolume / 1000).toFixed(1)}<span className="text-[8px] ml-0.5">K</span></p>
                    </div>
                    <div className="bg-black/40 rounded-xl p-3 border border-white/5 text-center">
                        <p className="text-[7px] text-neutral-500 font-black uppercase tracking-widest mb-1">Ervaring</p>
                        <p className="text-lg font-black text-white">{selectedExercise.timesPerformed}<span className="text-[8px] ml-0.5 text-neutral-600">SESS</span></p>
                    </div>
                </div>

                <div className="space-y-4">
                    {selectedExercise.uitleg && (
                        <div className="bg-neutral-950/50 rounded-xl p-4 border border-white/5">
                            <h3 className="text-[10px] font-black text-neutral-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <span className="w-1 h-3 bg-neutral-700 rounded-full"/> Uitvoering
                            </h3>
                            <p className="text-xs text-neutral-300 leading-relaxed whitespace-pre-line">{selectedExercise.uitleg}</p>
                        </div>
                    )}
                    {selectedExercise.tips && (
                        <div className="bg-amber-500/5 rounded-xl p-4 border border-amber-500/10">
                            <h3 className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <span className="w-1 h-3 bg-amber-500 rounded-full"/> Optimalisatie
                            </h3>
                            <p className="text-xs text-neutral-300 leading-relaxed italic">"{selectedExercise.tips}"</p>
                        </div>
                    )}
                </div>
             </div>
          )}
      </div>
    )
  }

  // ... rest van de lijstweergave blijft gelijk aan je huidige code ...
  // (Loading state en Exercise Grid weergave)
  if (loading) return <div className="py-20 text-center text-neutral-500 uppercase text-[10px] font-black tracking-[0.3em] animate-pulse">Verbinden met Titan Database...</div>

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className={THEME.heading + " text-2xl italic"}>Titan <span className="text-primary">Codex</span></h2>
        <p className={THEME.textMuted}>Kennisbank & Statistieken ({exercises.length})</p>
      </div>

      <input 
        type="text" 
        placeholder="Zoek op naam, spiergroep..." 
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className={THEME.input + " mb-4"}
      />

      <div className="grid gap-3">
        {filtered.map((ex, i) => (
          <button 
            key={i} 
            onClick={() => { setSelectedExercise(ex); setShowCalculator(false); }}
            className={`${THEME.surface} ${THEME.card} border border-white/5 group text-left transition-all hover:border-primary/30 hover:bg-neutral-900 active:scale-[0.98] relative overflow-hidden`}
          >
            {ex.timesPerformed > 0 && (
                <div className="absolute right-0 top-0 bottom-0 w-1 bg-primary/50" />
            )}
            <div className="flex justify-between items-center pr-3">
              <div>
                <div className="flex gap-2 items-center mb-1">
                    <span className="text-[7px] font-black text-primary uppercase tracking-widest">{ex.categorie}</span>
                    {ex.spiergroep && <span className="text-[7px] font-bold text-neutral-600 uppercase tracking-wider truncate max-w-[150px]">• {ex.spiergroep}</span>}
                </div>
                <h3 className="text-sm font-black text-white italic group-hover:text-primary transition-colors truncate">{ex.naam}</h3>
              </div>
              <div className="text-right shrink-0">
                 {ex.allTimeMax > 0 ? (
                     <div className="flex flex-col items-end">
                         <span className="text-[8px] text-neutral-500 uppercase font-bold">Max Gewicht</span>
                         <span className="text-xs font-mono font-bold text-white">{ex.allTimeMax}kg</span>
                     </div>
                 ) : (
                     <span className="text-xs opacity-20">?</span>
                 )}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}