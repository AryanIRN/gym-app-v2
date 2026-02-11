'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { getGymAdvice } from '@/app/actions'

export function SessionAnalysis({ selectedDate }: { selectedDate: string }) {
  const [report, setReport] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const analyze = async () => {
    setLoading(true)
    const { data } = await supabase.from('logs').select('*').eq('datum', selectedDate)
    if (data && data.length > 0) {
      const advice = await getGymAdvice(`Analyseer deze training: ${JSON.stringify(data)}. Gebruik ** voor focuspunten.`)
      setReport(advice)
    }
    setLoading(false)
  }

  const formatText = (text: string) => {
    return text.split(/(\*\*.*?\*\*)/g).map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="text-blue-500 font-black">{part.slice(2, -2)}</strong>
      }
      return part
    })
  }

  return (
    <div className="pt-4 border-t border-white/5">
      <button onClick={analyze} disabled={loading} className="w-full py-4 bg-zinc-900 border border-blue-500/30 text-blue-500 rounded-2xl text-[10px] font-black uppercase tracking-widest">
        {loading ? "ANALYSING..." : "FINISH SESSION 🏁"}
      </button>

      {report && (
        <div className="mt-4 p-5 bg-blue-600/10 border border-blue-500/30 rounded-2xl animate-in zoom-in-95">
          <p className="text-xs text-zinc-300 italic leading-relaxed whitespace-pre-wrap">
            {formatText(report)}
          </p>
        </div>
      )}
    </div>
  )
}