'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

export default function MassVisualizer({ currentUser }: { currentUser: string }) {
  const [totalVolume, setTotalVolume] = useState(0)

  const COMPARISONS = [
    { threshold: 15000, name: 'een Schoolbus 🚌', weight: 15000 },
    { threshold: 6000, name: 'een Afrikaanse Olifant 🐘', weight: 6000 },
    { threshold: 2500, name: 'een Witte Neushoorn 🦏', weight: 2500 },
    { threshold: 1200, name: 'een Fiat 500 🚗', weight: 1200 },
    { threshold: 600, name: 'een Vleugelpiano 🎹', weight: 600 },
    { threshold: 200, name: 'een Grizzly Beer 🐻', weight: 200 },
    { threshold: 0, name: 'een Gouden Retriever 🦮', weight: 30 }
  ]

  useEffect(() => {
    const fetchWeeklyVolume = async () => {
      const now = new Date()
      const first = now.getDate() - now.getDay() + (now.getDay() === 0 ? -6 : 1)
      const monday = new Date(new Date().setDate(first)).toISOString().split('T')[0]

      const { data } = await supabase
        .from('logs')
        .select('sets_data')
        .eq('username', currentUser)
        .gte('datum', monday)

      if (data) {
        let vol = 0
        data.forEach(log => {
          log.sets_data?.forEach((s: any) => {
            vol += (parseFloat(s.gewicht) || 0) * (parseFloat(s.reps) || 0)
          })
        })
        setTotalVolume(vol)
      }
    }
    fetchWeeklyVolume()
  }, [currentUser])

  // Vind het beste object om mee te vergelijken
  const getComparison = () => {
    const obj = COMPARISONS.find(c => totalVolume >= c.threshold) || COMPARISONS[COMPARISONS.length - 1]
    const count = (totalVolume / obj.weight).toFixed(1)
    return { ...obj, count }
  }

  const { name, count } = getComparison()

  return (
    <div className={`${THEME.surface} ${THEME.card} border-blue-500/20 bg-gradient-to-br from-blue-600/[0.05] to-transparent`}>
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-white/5 flex items-center justify-center text-2xl shadow-inner">
          {name.split(' ').pop()}
        </div>
        <div className="flex-1">
          <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.2em]">Weekly Mass Displacement</p>
          <p className="text-sm text-zinc-300 leading-tight mt-1">
            Lekker bezig, <span className="text-white font-bold capitalize">{currentUser}</span>! Je hebt deze week het gewicht van <span className="text-blue-400 font-black">{count}x {name}</span> verzet.
          </p>
        </div>
      </div>
      
      <div className="mt-4 pt-3 border-t border-white/5 flex justify-between items-center">
        <span className="text-[9px] font-mono text-zinc-600 uppercase">Totaal Volume:</span>
        <span className="text-xs font-black text-zinc-400 font-mono">{totalVolume.toLocaleString()} KG</span>
      </div>
    </div>
  )
}