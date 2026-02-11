'use client'
import { useState } from 'react'
import { getGymAdvice, getTitanDeepAnalysis } from '@/app/actions'
import { supabase } from '@/lib/supabase'
import { getMuscleStatus } from '@/lib/recovery' 

interface AISectionProps {
  selectedDate: string;
  currentUser: string;
}

export default function AISection({ selectedDate, currentUser }: AISectionProps) {
  const [advice, setAdvice] = useState('')
  const [usage, setUsage] = useState<any>(null)
  const [loading, setLoading] = useState<'recovery' | 'forecast' | null>(null)
  const [loadingText, setLoadingText] = useState('')

  const startLoading = (type: 'recovery' | 'forecast') => {
    setLoading(type); setAdvice(''); setUsage(null);
    const texts = ["TITAN SCAN...", "CALCULATING...", "SYNCING..."];
    let i = 0;
    const interval = setInterval(() => { setLoadingText(texts[i % texts.length]); i++; }, 500);
    return interval;
  };

const askRecovery = async () => {
    const timer = startLoading('recovery');
    const cats = ['Borst', 'Rug', 'Schouders', 'Benen', 'Armen', 'Buik'];
    const summary: any = {};
    
    for (const cat of cats) {
      const { data } = await supabase.from('logs').select('datum').eq('categorie', cat).eq('username', currentUser).order('datum', { ascending: false }).limit(1);
      summary[cat] = getMuscleStatus(data?.[0]?.datum || null);
    }

    // Verbeterde prompt met duidelijke kleur-logica
    const prompt = `
      Jij bent TITAN Recovery AI. 
      Status ${currentUser}: ${JSON.stringify(summary)}. 
      
      LOGICA: 
      - "blue" = VOLLEDIG HERSTELD (veilig om te trainen).
      - "red"/"orange" = RUST NODIG (niet trainen).
      
      VRAAG: Welke BLAUWE groep moet ${currentUser} vandaag knallen? 
      Als alles rood is, adviseer een rustdag. Max 20 woorden. Direct en krachtig.
    `;

    const res = await getGymAdvice(prompt);
    setAdvice(res.text);
    setUsage(res.usage);
    clearInterval(timer); setLoading(null);
  };

  const askForecast = async () => {
    const timer = startLoading('forecast');
    const { data } = await supabase
      .from('logs')
      .select('oefening_naam, sets_data, datum')
      .eq('username', currentUser)
      .order('datum', { ascending: false })
      .limit(25);

    // DE NIEUWE STRIKTE PROMPT
    const prompt = `
      Analyseer de data van ${currentUser}: ${JSON.stringify(data)}.
      DOEL: PR naar **155kg** Bench Press.
      
      STRIKTE OPDRACHT:
      1. **PR VOORSPELLING**: Geef een specifieke datum en het gewicht voor de volgende recordpoging.
      2. **TRAJECT**: Geef precies 3 trainingssessies ter voorbereiding (Datum, Sets, Reps, Gewicht).
      3. **TITAN TIP**: Eén technische aanwijzing voor maximale kracht.

      REGELS: 
      - Start DIRECT met "**1. PR VOORSPELLING**".
      - Geen inleiding of beleefdheid. 
      - Max 80 woorden. Gebruik ** voor getallen.
    `;

    const res = await getTitanDeepAnalysis(prompt);
    setAdvice(res.text);
    setUsage(res.usage);
    clearInterval(timer); setLoading(null);
  };

  const formatText = (text: string) => text.split(/(\*\*.*?\*\*)/g).map((part, i) => 
    part.startsWith('**') ? <strong key={i} className="text-blue-500 font-black">{part.slice(2, -2)}</strong> : part
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button onClick={askRecovery} disabled={!!loading} className="py-4 rounded-2xl border border-blue-500/20 bg-zinc-900 text-[9px] font-black text-blue-500 uppercase tracking-widest active:scale-95 transition-all">
          {loading === 'recovery' ? loadingText : "RECOVERY CHECK ⚡"}
        </button>
        <button onClick={askForecast} disabled={!!loading} className="py-4 rounded-2xl border border-purple-500/20 bg-zinc-900 text-[9px] font-black text-purple-500 uppercase tracking-widest active:scale-95 transition-all">
          {loading === 'forecast' ? loadingText : "TITAN FORECAST 🔮"}
        </button>
      </div>

      {advice && (
        <div className="p-5 bg-black/40 border border-white/5 rounded-2xl animate-in zoom-in-95 shadow-2xl relative overflow-hidden">
          <p className="text-zinc-300 text-[11px] leading-relaxed italic whitespace-pre-line relative z-10">{formatText(advice)}</p>
          
          {usage && (
            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between opacity-50">
              <div className="flex gap-3">
                <span className="text-[7px] font-mono uppercase tracking-tighter text-zinc-500">In: {usage.promptTokenCount}</span>
                <span className="text-[7px] font-mono uppercase tracking-tighter text-zinc-500">Out: {usage.candidatesTokenCount}</span>
              </div>
              <span className="text-[7px] font-mono font-bold text-blue-500/50 uppercase tracking-widest">
                Cost: ${((usage.promptTokenCount / 1000000 * 0.10) + (usage.candidatesTokenCount / 1000000 * 0.40)).toFixed(6)}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}