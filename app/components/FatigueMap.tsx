'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { getMuscleStatus } from '@/lib/recovery'

export default function FatigueMap() {
  const [muscleStatus, setMuscleStatus] = useState<Record<string, string>>({})
  const categories = ['Borst', 'Rug', 'Schouders', 'Benen', 'Armen', 'Buik']

  useEffect(() => {
    const fetchRecovery = async () => {
      const statusUpdate: Record<string, string> = {}
      
      for (const cat of categories) {
        const { data } = await supabase
          .from('logs')
          .select('datum')
          .eq('categorie', cat)
          .order('datum', { ascending: false })
          .limit(1)
        
        statusUpdate[cat] = getMuscleStatus(data?.[0]?.datum || null)
      }
      setMuscleStatus(statusUpdate)
    }
    fetchRecovery()
  }, [])

  const getColor = (status: string) => {
    if (status === 'red') return 'bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)]';
    if (status === 'orange') return 'bg-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.4)]';
    return 'bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.4)]';
  };

  return (
    <div className={`${THEME.surface} ${THEME.card} p-6`}>
      <div className="flex items-center gap-2 mb-6">
        <div className="w-1.5 h-4 bg-blue-600 rounded-full" />
        <h3 className="text-[10px] font-black uppercase tracking-[0.2em]">Recovery Matrix</h3>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {categories.map(cat => (
          <div key={cat} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
            <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">{cat}</span>
            <div className={`w-3 h-3 rounded-full ${getColor(muscleStatus[cat])} transition-all duration-1000`} />
          </div>
        ))}
      </div>

      <div className="mt-6 flex justify-between text-[8px] font-black tracking-widest text-zinc-600 uppercase">
        <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-500" /> Ready</div>
        <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-orange-500" /> Fatigued</div>
        <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-red-500" /> Overload</div>
      </div>
    </div>
  )
}