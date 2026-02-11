'use client'
import { useState } from 'react'
import { getGymAdvice } from '@/app/actions'
import { supabase } from '@/lib/supabase'
import { getMuscleStatus } from '@/lib/recovery' 

export default function AISection({ selectedDate }: { selectedDate: string }) {
  const [advice, setAdvice] = useState('')
  const [loading, setLoading] = useState(false)
  const categories = ['Borst', 'Rug', 'Schouders', 'Benen', 'Armen', 'Buik']

const askAI = async () => {
    setLoading(true)
    
    // 1. Scan herstel op de achtergrond
    const recoverySummary: Record<string, string> = {}
    for (const cat of categories) {
      const { data } = await supabase
        .from('logs')
        .select('datum')
        .eq('categorie', cat)
        .order('datum', { ascending: false })
        .limit(1)
      recoverySummary[cat] = getMuscleStatus(data?.[0]?.datum || null)
    }

    // 2. De Verbeterde Prompt (Zonder kleur-referenties)
    const prompt = `
      Jij bent de TITAN Elite Strategist. Analyseer de herstelstatus van de atleet.
      
      HERSTEL DATA:
      ${JSON.stringify(recoverySummary)}

      VRAAG: "Wat moet ik vandaag trainen?"
      
      INSTRUCTIES:
      - Praat NIET over kleuren, blauwe zones, dots of de interface.
      - Baseer je advies op de data: 'blue' betekent volledig hersteld, 'red/orange' betekent nog in herstelfase.
      - Gebruik termen als: "Optimale hersteltijd bereikt", "Spiergroep is paraat", of "Nog in actieve herstelfase".
      - Wees direct en technisch. Adviseer de spiergroep die het langst rust heeft gehad.
      - Max 50 woorden. Gebruik ** voor focuspunten.
    `

    try {
      const res = await getGymAdvice(prompt)
      setAdvice(res)
    } catch (err) {
      setAdvice("Titan Strategist offline.")
    } finally {
      setLoading(false)
    }
  }

  // Helper voor styling van de tekst
  const formatTitanText = (text: string) => {
    return text.split(/(\*\*.*?\*\*)/g).map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="text-blue-500 font-black">{part.slice(2, -2)}</strong>;
      }
      return part;
    });
  };

  return (
    <div className="space-y-4">
      <button 
        onClick={askAI} 
        disabled={loading}
        className="w-full py-4 relative overflow-hidden group transition-all active:scale-95 disabled:opacity-50 rounded-2xl border border-blue-500/30 bg-zinc-900"
      >
        <div className="absolute inset-0 bg-blue-600/10 group-hover:bg-blue-600/20 transition-all" />
        <span className="relative z-10 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-blue-500">
          {loading ? "DATA-SYNC..." : "VRAAG TITAN ADVIES ⚡"}
        </span>
      </button>

      {advice && (
        <div className="p-5 bg-zinc-900 border border-blue-500/20 rounded-2xl animate-in fade-in slide-in-from-top-2">
           <div className="flex items-center gap-2 mb-3">
            <div className="w-1 h-3 bg-blue-500 rounded-full shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
            <strong className="text-blue-500 uppercase text-[9px] font-black tracking-widest italic">
              TITAN Intelligence:
            </strong>
          </div>
          <p className="text-zinc-300 text-[11px] leading-relaxed italic font-medium whitespace-pre-wrap">
            {formatTitanText(advice)}
          </p>
        </div>
      )}
    </div>
  )
}