'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { getGymAdvice } from '@/app/actions'

export default function WorkoutForm({ selectedDate, onSaved }: { selectedDate: string, onSaved: () => void }) {
  // FORM STATES
  const [naam, setNaam] = useState('')
  const [sets, setSets] = useState([{ gewicht: 0, reps: 0 }])
  const [isSaving, setIsSaving] = useState(false)
  
  // DATA STATES
  const [alleOefeningen, setAlleOefeningen] = useState<any[]>([])
  const [availableCategories, setAvailableCategories] = useState<string[]>([])
  const [selCat, setSelCat] = useState<string | null>(null)
  
  // INTELLIGENCE STATES
  const [smartLoad, setSmartLoad] = useState<string | null>(null)
  const [ghostSets, setGhostSets] = useState<any[] | null>(null)
  
  // REPORT STATES
  const [sessionReport, setSessionReport] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)

  // TIMER STATES
  const [seconds, setSeconds] = useState(0)
  const [totalSeconds, setTotalSeconds] = useState(0)
  const [isActive, setIsActive] = useState(false)

  // 1. TIMER LOGICA
  useEffect(() => {
    let interval: any = null;
    if (isActive && seconds > 0) {
      interval = setInterval(() => setSeconds(s => s - 1), 1000);
    } else if (seconds === 0 && isActive) {
      setIsActive(false);
    }
    return () => clearInterval(interval);
  }, [isActive, seconds]);

  // 2. DATA LADEN
  useEffect(() => {
    const loadData = async () => {
      const { data } = await supabase.from('oefeningen').select('naam, categorie').order('naam');
      if (data) {
        setAlleOefeningen(data);
        const cats = Array.from(new Set(data.map((o: any) => o.categorie))).filter(Boolean) as string[];
        setAvailableCategories(cats);
      }
    }
    loadData();
  }, []);

  // 3. GHOSTING LOGICA
  useEffect(() => {
    const fetchGhost = async () => {
      if (naam.length < 3) {
        setSmartLoad(null);
        setGhostSets(null);
        return;
      }
      
      const { data } = await supabase
        .from('logs')
        .select('sets_data, datum')
        .eq('oefening_naam', naam)
        .lt('datum', selectedDate)
        .order('datum', { ascending: false })
        .limit(1);

      if (data?.[0]) {
        const prevSets = data[0].sets_data;
        setGhostSets(prevSets);
        
        if (sets.length === 1 && sets[0].gewicht === 0 && sets[0].reps === 0) {
           const newStructure = prevSets.map(() => ({ gewicht: 0, reps: 0 }));
           setSets(newStructure);
        }

        const best = prevSets.reduce((prev: any, curr: any) => (curr.gewicht > prev.gewicht) ? curr : prev);
        setSmartLoad(`Vorige sessie: ${prevSets.length} sets | Top: ${best.gewicht}kg`);
      } else {
        setGhostSets(null);
        setSmartLoad(null);
      }
    }
    fetchGhost();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [naam, selectedDate]);

  // 4. SAVE FUNCTIE
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    if (sessionReport) setSessionReport(null); 

    const matching = alleOefeningen.find(o => o.naam === naam);
    
    const setsToSave = sets.map((s, i) => ({
        gewicht: s.gewicht || (ghostSets?.[i]?.gewicht || 0),
        reps: s.reps || (ghostSets?.[i]?.reps || 0)
    })).filter(s => s.gewicht > 0 || s.reps > 0);

    if (setsToSave.length === 0) {
      setIsSaving(false);
      return;
    }

    const { error } = await supabase.from('logs').insert([{ 
      oefening_naam: naam, 
      datum: selectedDate, 
      sets_data: setsToSave, 
      categorie: selCat || matching?.categorie || 'Overig' 
    }]);

    if (!error) {
      setNaam(''); 
      setSets([{ gewicht: 0, reps: 0 }]); 
      onSaved();
      setTotalSeconds(90); 
      setSeconds(90); 
      setIsActive(true);
    }
    setIsSaving(false);
  }

  // 5. FINISH SESSION FUNCTIE
  const finishSession = async () => {
    setIsGenerating(true);
    
    const { data: todayLogs } = await supabase
      .from('logs')
      .select('*')
      .eq('datum', selectedDate);

    if (!todayLogs || todayLogs.length === 0) {
      setSessionReport("Geen trainingen gevonden om te analyseren.");
      setIsGenerating(false);
      return;
    }

    const prompt = `
      Dit is de training van vandaag:
      ${JSON.stringify(todayLogs)}
      
      Geef een professionele analyse als een Elite Strength Coach.
      - Toon: Serieuze, data-gedreven taal. Geen militair jargon, geen 'operatie'.
      - Analyseer kort het volume en de inzet.
      - Geef 1 concreet verbeterpunt voor de volgende keer.
      - Maximaal 50 woorden.
      - Gebruik ** sterretjes ** om belangrijke cijfers of spiergroepen dikgedrukt te maken.
    `;

    try {
      const advice = await getGymAdvice(prompt);
      setSessionReport(advice);
    } catch (e) {
      setSessionReport("Kan sessie niet analyseren. Titan uplink offline.");
    }
    setIsGenerating(false);
  }

  // 6. HELPER VOOR STYLING
  const formatTitanText = (text: string) => {
    return text.split(/(\*\*.*?\*\*)/g).map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="text-blue-500 font-black">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  // Timer helpers
  const startTimer = (s: number) => { setTotalSeconds(s); setSeconds(s); setIsActive(true); }
  const resetTimer = () => { setIsActive(false); setSeconds(0); setTotalSeconds(0); }

  const filteredOefeningen = selCat ? alleOefeningen.filter(o => o.categorie === selCat) : alleOefeningen;

  return (
    <section className="space-y-4">
      
      {/* TIMER CONTROLS */}
      <div className={`${THEME.card} ${isActive ? 'bg-blue-600 border-blue-400 shadow-[0_0_30px_rgba(37,99,235,0.2)]' : THEME.surface} transition-all duration-500`}>
        <div className="flex items-center justify-between px-2 mb-4">
          <div className="flex flex-col">
            <span className={isActive ? 'text-blue-100 text-[10px] font-bold uppercase tracking-widest' : THEME.textMuted}>
              {isActive ? 'Rust Actief' : 'Rust Timer'}
            </span>
            <span className={`text-4xl font-mono font-black ${isActive ? 'text-white' : 'text-zinc-500'}`}>
              {Math.floor(seconds/60)}:{(seconds%60).toString().padStart(2,'0')}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {seconds > 0 ? (
              <div className="flex gap-2">
                <button type="button" onClick={() => setIsActive(!isActive)} className="bg-white/20 hover:bg-white/30 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase">
                  {isActive ? 'Pauze' : 'Hervat'}
                </button>
                <button type="button" onClick={resetTimer} className="bg-black/20 hover:bg-red-500/40 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase">
                  Stop
                </button>
              </div>
            ) : (
              <div className="flex gap-1.5">
                {[45, 60, 90, 120].map(t => (
                  <button type="button" key={t} onClick={() => startTimer(t)} className="bg-white/5 hover:bg-white/10 text-zinc-400 px-3 py-2 rounded-lg text-[9px] font-bold border border-white/5">
                    {t}s
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        
        {seconds > 0 && (
          <div className="h-1 w-full bg-black/20 rounded-full overflow-hidden">
            <div className="h-full bg-white transition-all duration-1000 ease-linear" style={{ width: `${(seconds / totalSeconds) * 100}%` }} />
          </div>
        )}
      </div>

      {/* WORKOUT FORMULIER */}
      <form onSubmit={save} className={`${THEME.card} ${THEME.surface} space-y-4`}>
        <div className="relative">
          <input 
            list="stealth-oef" 
            value={naam} 
            onChange={e => setNaam(e.target.value)} 
            placeholder="OEFENING NAAM" 
            className={THEME.input + " font-black tracking-wider uppercase"} 
            required 
            autoComplete="off"
          />
          {smartLoad && <div className="absolute right-3 top-3.5 text-[9px] text-blue-500 font-bold bg-blue-900/20 px-2 py-0.5 rounded border border-blue-500/20">{smartLoad}</div>}
        </div>
        <datalist id="stealth-oef">{filteredOefeningen.map((o, i) => <option key={i} value={o.naam} />)}</datalist>

        {/* Categorie Selectie */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
          {availableCategories.map(c => (
            <button key={c} type="button" onClick={() => setSelCat(selCat === c ? null : c)} 
              className={`px-4 py-2 rounded-xl text-[9px] font-bold uppercase whitespace-nowrap transition-all ${selCat === c ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'bg-white/5 text-zinc-500'}`}>
              {c}
            </button>
          ))}
        </div>

        {/* Sets Invoer met STABIEL 1RM in de rij */}
        <div className="space-y-2 border-t border-white/5 pt-4">
          {sets.map((s, i) => {
            // 1RM BEREKENING
            const currentWeight = s.gewicht || (ghostSets?.[i]?.gewicht || 0);
            const currentReps = s.reps || (ghostSets?.[i]?.reps || 0);
            const e1rm = currentWeight > 0 && currentReps > 0 
              ? Math.round(currentWeight * (1 + currentReps / 30)) 
              : 0;

            return (
              <div key={i} className="flex gap-2 items-center animate-in slide-in-from-left-2 duration-300" style={{animationDelay: `${i * 50}ms`}}>
                <span className="w-6 text-[10px] font-mono text-zinc-600 text-right">#{i+1}</span>
                
                <input 
                  type="number" 
                  placeholder={ghostSets?.[i]?.gewicht ? `${ghostSets[i].gewicht}` : "KG"} 
                  value={s.gewicht || ''}
                  onChange={e => {const n=[...sets]; n[i].gewicht=parseFloat(e.target.value); setSets(n)}} 
                  className={THEME.input + " py-3 text-center placeholder:text-zinc-600 font-bold"} 
                />
                
                <input 
                  type="number" 
                  placeholder={ghostSets?.[i]?.reps ? `${ghostSets[i].reps}` : "REPS"} 
                  value={s.reps || ''}
                  onChange={e => {const n=[...sets]; n[i].reps=parseFloat(e.target.value); setSets(n)}} 
                  className={THEME.input + " py-3 text-center placeholder:text-zinc-600 font-bold"} 
                />

                {/* --- 1RM KOLOM (Vast in de rij, niet zwevend) --- */}
                <div className="w-10 flex flex-col items-center justify-center shrink-0">
                  {e1rm > 0 ? (
                    <>
                      <span className="text-[10px] font-black text-amber-500 leading-none">{e1rm}</span>
                      <span className="text-[7px] font-bold text-zinc-600 leading-none uppercase">1RM</span>
                    </>
                  ) : (
                    <span className="text-[10px] text-zinc-800">-</span>
                  )}
                </div>
                
                {sets.length > 1 && (
                  <button type="button" onClick={() => setSets(sets.filter((_, idx) => idx !== i))} className="h-10 w-8 flex items-center justify-center text-zinc-600 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors">✕</button>
                )}
              </div>
            )
          })}
        </div>

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={() => setSets([...sets, {gewicht: 0, reps: 0}])} className={THEME.btnSecondary + " flex-1 py-4 text-[10px]"}>
            + ADD SET
          </button>
          <button type="submit" disabled={isSaving} className={THEME.btnPrimary + " flex-[2] relative overflow-hidden group"}>
            <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
            <span className="relative z-10">{isSaving ? 'LOGGING...' : 'SAVE LOG'}</span>
          </button>
        </div>
      </form>

      {/* FINISH SESSION KNOP */}
      <div className="pt-4 border-t border-white/5">
        {!sessionReport ? (
          <button 
            onClick={finishSession} 
            disabled={isGenerating}
            className="w-full py-4 bg-zinc-900 border border-blue-500/30 text-blue-500 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-600/10 transition-all disabled:opacity-50"
          >
            {isGenerating ? "ANALYSING DATA..." : "FINISH SESSION & ANALYZE 🏁"}
          </button>
        ) : (
          <div className="bg-blue-600/10 border border-blue-500/30 p-5 rounded-2xl animate-in zoom-in-95 duration-500 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-20">
               <div className="w-16 h-16 bg-blue-500 blur-3xl rounded-full" />
            </div>
            <div className="flex items-center gap-2 mb-3 relative z-10">
              <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse shadow-[0_0_10px_#3b82f6]" />
              <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest italic">Mission De-brief</span>
            </div>
            <p className="text-xs text-zinc-300 italic leading-relaxed font-medium relative z-10 whitespace-pre-wrap">
              {formatTitanText(sessionReport)}
            </p>
            <button 
              onClick={() => setSessionReport(null)}
              className="mt-4 text-[9px] text-zinc-500 uppercase tracking-widest hover:text-white transition-colors"
            >
              Close Report
            </button>
          </div>
        )}
      </div>

    </section>
  )
}