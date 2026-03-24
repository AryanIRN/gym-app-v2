'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { WeightChart } from './WeightChart'

export function WeightTab({ currentUser, onWeightUpdate }: any) {
  const [currentWeight, setCurrentWeight] = useState('')
  const [history, setHistory] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetchHistory()
    // Haal ook het laatst bekende gewicht op voor de input
    const fetchLastWeight = async () => {
        const { data } = await supabase.from('user_bio').select('current_weight').eq('username', currentUser).maybeSingle()
        if (data?.current_weight) setCurrentWeight(data.current_weight.toString())
    }
    fetchLastWeight()
  }, [])

  const fetchHistory = async () => {
    const { data: logs } = await supabase
        .from('weight_logs')
        .select('date, weight')
        .eq('username', currentUser)
        .order('date', { ascending: false }) 
        .limit(30)
    
    if (logs) setHistory(logs.reverse())
  }

  const handleLogWeight = async () => {
    const weightVal = parseFloat(currentWeight)
    if (!weightVal) return

    setLoading(true)
    const today = new Date().toISOString().split('T')[0]

    // 1. Optimistic Update
    const newEntry = { date: today, weight: weightVal }
    const optimisicHistory = [...history.filter(h => h.date !== today), newEntry].sort((a,b) => a.date.localeCompare(b.date))
    setHistory(optimisicHistory)

    // 2. Database Update
    await supabase.from('weight_logs').upsert({ username: currentUser, date: today, weight: weightVal }, { onConflict: 'username, date' })
    await supabase.from('user_bio').upsert({ username: currentUser, current_weight: weightVal }, { onConflict: 'username' })

    // 3. Notify parent (zodat Strategy tab het nieuwe gewicht weet)
    if (onWeightUpdate) onWeightUpdate(weightVal)

    setLoading(false)
  }

  return (
    <div className="animate-in fade-in slide-in-from-left-4 duration-300">
        <WeightChart data={history} />

        <div className="bg-neutral-900 border border-white/5 rounded-2xl p-6 text-center space-y-4">
        <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-widest">Log gewicht voor vandaag</p>
        
        <div className="relative inline-block">
            <input 
                type="number" 
                value={currentWeight}
                onChange={(e) => setCurrentWeight(e.target.value)}
                placeholder="00.0"
                className="bg-transparent text-5xl font-black text-white text-center w-40 focus:outline-none border-b-2 border-neutral-800 focus:border-primary transition-colors pb-2"
            />
            <span className="absolute bottom-4 -right-6 text-xs font-bold text-neutral-600">KG</span>
        </div>

        <button 
            onClick={handleLogWeight}
            disabled={loading}
            className="w-full bg-primary text-white font-black uppercase text-xs py-4 rounded-xl hover:bg-orange-600 transition-all shadow-[0_0_20px_rgba(249,115,22,0.3)] active:scale-95"
        >
            {loading ? 'Saving...' : 'Update Graph'}
        </button>
        <p className="text-[8px] text-neutral-600 italic">Dit zet een punt in de grafiek op de datum van vandaag.</p>
        </div>
    </div>
  )
}