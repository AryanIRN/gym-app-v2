'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { getGymAdvice } from '@/app/actions'
import { THEME } from '@/lib/theme'

export default function TitanForecast({ currentUser }: { currentUser: string }) {
  const [exercises, setExercises] = useState<string[]>([])
  const [selectedEx, setSelectedEx] = useState('')
  const [prediction, setPrediction] = useState<string | null>(null)
  const [usage, setUsage] = useState<any>(null) // <--- Nieuwe state voor tokens
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const fetchExercises = async () => {
      const { data } = await supabase.from('logs').select('oefening_naam').eq('username', currentUser)
      if (data) {
        const unique = Array.from(new Set(data.map(d => d.oefening_naam)))
        setExercises(unique.sort())
      }
    }
    fetchExercises()
  }, [currentUser])

  const generateForecast = async () => {
    if (!selectedEx) return
    setLoading(true)
    setPrediction(null)
    setUsage(null)

    try {
      const { data: history } = await supabase
        .from('logs')
        .select('datum, sets_data')
        .eq('username', currentUser)
        .eq('oefening_naam', selectedEx)
        .order('datum', { ascending: false })
        .limit(10)

      if (!history || history.length < 3) {
        setPrediction("Onvoldoende data. Log minimaal 3 sessies.");
        setLoading(false); return;
      }

      const stats = history.map(h => {
        const max = Math.max(...h.sets_data.map((s: any) => parseFloat(s.gewicht) || 0))
        return `${h.datum}: ${max}kg`
      }).reverse().join(', ')

      const prompt = `Jij bent de TITAN Predictive Engine. Analyseer progressie voor ${selectedEx}: DATA: [${stats}]. Voorspel PR, 4-weken doel en techniek. Max 60 woorden.`;

      const result = await getGymAdvice(prompt) // Dit is nu een object
      setPrediction(result.text) // <--- Pak alleen de tekst voor de UI
      setUsage(result.usage)     // <--- Pak de tokens voor de counter
    } catch (err) {
      setPrediction("Forecast offline.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`${THEME.surface} ${THEME.card} border-purple-500/30 bg-gradient-to-br from-purple-600/[0.05] to-transparent`}>
      <div className="flex items-center gap-2 mb-4">
        <span className="text-xl">🔮</span>
        <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-purple-400">Titan Forecast</h3>
      </div>

      <div className="space-y-4">
        <select 
          value={selectedEx}
          onChange={(e) => setSelectedEx(e.target.value)}
          className="w-full bg-zinc-900 border border-white/10 rounded-xl p-3 text-xs text-white outline-none focus:border-purple-500"
        >
          <option value="">Selecteer oefening...</option>
          {exercises.map(ex => <option key={ex} value={ex}>{ex}</option>)}
        </select>

        <button onClick={generateForecast} disabled={loading || !selectedEx} className="w-full py-3 bg-purple-600 text-white font-black text-[10px] uppercase tracking-widest rounded-xl transition-all">
          {loading ? "CALCULATING..." : "GENEREER VOORSPELLING ⚡"}
        </button>

        {prediction && (
          <div className="p-4 bg-black/40 border border-purple-500/20 rounded-xl animate-in fade-in zoom-in-95">
            <p className="text-[11px] text-zinc-300 italic leading-relaxed mb-3">
              {prediction.split(/(\*\*.*?\*\*)/g).map((part, i) => 
                part.startsWith('**') ? <strong key={i} className="text-white font-black">{part.slice(2, -2)}</strong> : part
              )}
            </p>
            
            {/* TOKEN COUNTER IN FORECAST */}
            {usage && (
              <div className="flex justify-between items-center opacity-40 border-t border-white/5 pt-2">
                <span className="text-[7px] font-mono text-zinc-500">TOKENS: {usage.totalTokenCount}</span>
                <span className="text-[7px] font-mono text-purple-400 uppercase">Cost: ${((usage.promptTokenCount / 1000000 * 0.10) + (usage.candidatesTokenCount / 1000000 * 0.40)).toFixed(6)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}