'use client'
import { useState, useEffect } from 'react'
import { getTitanDeepAnalysis } from '@/app/actions'
import { supabase } from '@/lib/supabase'

interface AISectionProps {
  selectedDate: string;
  currentUser: string;
}

export default function AISection({ selectedDate, currentUser }: AISectionProps) {
  const [advice, setAdvice] = useState('')
  const [usage, setUsage] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  
  // Cooldown State
  const [cooldown, setCooldown] = useState(0)
  const COOLDOWN_DURATION = 150 // 120 seconden = 2 minuten

  const [todaysExercises, setTodaysExercises] = useState<string[]>([])
  const [selectedExercise, setSelectedExercise] = useState('')
  const [targetWeight, setTargetWeight] = useState('')

  // 1. HAAL COOLDOWN OP UIT DATABASE BIJ LADEN
  useEffect(() => {
    const fetchCooldown = async () => {
      const { data } = await supabase
        .from('user_cooldowns')
        .select('last_forecast_usage')
        .eq('username', currentUser)
        .single()

      if (data?.last_forecast_usage) {
        const lastUsage = new Date(data.last_forecast_usage).getTime()
        const now = Date.now()
        const secondsPassed = (now - lastUsage) / 1000
        const remaining = COOLDOWN_DURATION - secondsPassed
        
        if (remaining > 0) {
          setCooldown(Math.ceil(remaining))
        }
      }
    }
    
    if (currentUser) fetchCooldown()
  }, [currentUser])

  // 2. TIMER LOOP (Telt lokaal af voor soepele UI)
  useEffect(() => {
    if (cooldown <= 0) return

    const timer = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) return 0
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [cooldown])

  // Reset advice bij nieuwe datum
  useEffect(() => {
    setAdvice('');
    setUsage(null);
  }, [selectedDate]);

  // Haal oefeningen van vandaag op
  useEffect(() => {
    const fetchTodaysMoves = async () => {
      const { data } = await supabase
        .from('logs')
        .select('oefening_naam')
        .eq('username', currentUser)
        .eq('datum', selectedDate);

      if (data) {
        const uniqueNames = Array.from(new Set(data.map(d => d.oefening_naam)));
        setTodaysExercises(uniqueNames);
        if (uniqueNames.length > 0) setSelectedExercise(uniqueNames[0]);
        else setSelectedExercise('');
      }
    };
    fetchTodaysMoves();
  }, [selectedDate, currentUser]);

  const askForecast = async () => {
    if (cooldown > 0) return;
    if (!selectedExercise || !targetWeight) return alert("Selecteer een oefening en vul een doel in!");
    
    setLoading(true);
    setAdvice('');

    const { data: history, error } = await supabase
      .from('logs')
      .select('datum, sets_data, notitie')
      .eq('username', currentUser)
      .eq('oefening_naam', selectedExercise)
      .order('datum', { ascending: false })
      .limit(15);

    if (error || !history || history.length === 0) {
      setLoading(false);
      return alert("Geen geschiedenis gevonden voor deze oefening.");
    }

const prompt = `
      Jij bent TITAN AI Power Coach. 
      STARTPUNT: ${JSON.stringify(history[0])} 
      HISTORIE: ${JSON.stringify(history.slice(1))}
      DOEL: **${targetWeight}kg** op **${selectedExercise}**.
      
      STRIKTE OPDRACHT:
      1. Check of doel al gehaald is vandaag.
      2. Zo niet, bereken datum en progressiepad.
      3. **CONTEXT CHECK**: Lees de 'notitie' velden in de historie. Als de gebruiker klaagt over pijn, vermoeidheid of "zwaar", pas de voorspelling dan aan (maak het trager/veiliger). Als er staat "easy" of "RPE 6", mag het agressiever.
      
      OUTPUT (Markdown):
      1. **HUIDIGE STATUS**: Korte analyse (noem relevante notities indien aanwezig).
      2. **DATUM & KANS**: Schatting.
      3. **PROGRESSIE PAD**: Wekelijks schema.
      4. **CRITICAL CUE**: 1 technische tip.
    `;

    const res = await getTitanDeepAnalysis(prompt);
    
    // 3. UPDATE DATABASE MET NIEUWE TIJD
    const nowISO = new Date().toISOString()
    await supabase
      .from('user_cooldowns')
      .upsert({ username: currentUser, last_forecast_usage: nowISO })
      .select()

    setAdvice(res.text);
    setUsage(res.usage);
    setCooldown(COOLDOWN_DURATION); 
    setLoading(false);
  };

  const formatText = (text: string) => text.split(/(\*\*.*?\*\*)/g).map((part, i) => 
    part.startsWith('**') ? <strong key={i} className="text-purple-400 font-black">{part.slice(2, -2)}</strong> : part
  );

  return (
    <div className="space-y-4">
      <div className="bg-zinc-900/50 p-4 rounded-2xl border border-white/5 space-y-3">
        <div className="flex items-center gap-2 mb-2">
            <span className="text-lg">🔮</span>
            <span className="text-[10px] font-black text-purple-500 uppercase tracking-widest">Titan Predictor</span>
        </div>

        {todaysExercises.length > 0 ? (
            <div className="flex gap-2">
                <select value={selectedExercise} onChange={(e) => setSelectedExercise(e.target.value)} className="bg-black border border-white/10 text-white text-xs rounded-xl px-3 py-3 w-2/3 outline-none focus:border-purple-500">
                    {todaysExercises.map(ex => <option key={ex} value={ex}>{ex}</option>)}
                </select>
                <div className="relative w-1/3">
                    <input type="number" placeholder="KG?" value={targetWeight} onChange={(e) => setTargetWeight(e.target.value)} className="bg-black border border-white/10 text-white text-xs rounded-xl pl-3 pr-8 py-3 w-full outline-none focus:border-purple-500 font-bold" />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] text-zinc-500 font-black">KG</span>
                </div>
            </div>
        ) : (
            <div className="text-center py-2 text-[10px] text-zinc-500 italic">Log eerst een oefening vandaag.</div>
        )}

        <button 
            onClick={askForecast} 
            disabled={loading || cooldown > 0 || todaysExercises.length === 0} 
            className={`w-full py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border ${
              cooldown > 0 
                ? 'bg-zinc-800 border-white/5 text-zinc-500 cursor-not-allowed' 
                : 'bg-purple-600/10 border-purple-500/20 text-purple-400 active:scale-95 hover:bg-purple-600/20'
            }`}
        >
            {loading 
              ? "CALCULATING..." 
              : cooldown > 0 
                ? `COOLDOWN (${cooldown}s)` 
                : "CALCULATE PATH"
            }
        </button>
      </div>

      {advice && (
        <div className="p-5 bg-black/40 border border-purple-500/10 rounded-2xl animate-in zoom-in-95 shadow-2xl relative overflow-hidden">
          <p className="text-zinc-300 text-[11px] leading-relaxed italic whitespace-pre-line relative z-10">{formatText(advice)}</p>
          
          {usage && (
            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between opacity-50">
              <span className="text-[7px] font-mono text-zinc-500">TITAN AI 1.5 FLASH</span>
              <span className="text-[7px] font-mono font-bold text-purple-500/50">
                Cost: ${((usage.promptTokenCount / 1000000 * 0.10) + (usage.candidatesTokenCount / 1000000 * 0.40)).toFixed(6)}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}