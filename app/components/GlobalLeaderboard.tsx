'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

export default function GlobalLeaderboard() {
  const [leaders, setLeaders] = useState<{ username: string; visits: number }[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchLeaderboard = async () => {
      // We roepen hier de SQL functie aan die we net hebben gemaakt
      const { data, error } = await supabase.rpc('get_leaderboard')
      
      if (data) setLeaders(data)
      setLoading(false)
    }

    fetchLeaderboard()
  }, [])

  if (loading) return <div className="p-4 text-center text-[10px] text-zinc-500 animate-pulse">LOADING RANKINGS...</div>

  return (
    <div className="space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-700">
      
      <div className="flex items-center justify-between mb-4 px-2">
        <h2 className="text-xl font-black text-white italic tracking-tighter">GLOBAL <span className="text-blue-500">RANKING</span></h2>
        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Most Visits</span>
      </div>

      <div className="space-y-2">
        {leaders.map((user, index) => {
          // Medaille logica
          let rankIcon = <span className="text-zinc-500 font-mono text-xs font-bold">#{index + 1}</span>
          let borderClass = "border-white/5"
          let bgClass = "bg-zinc-900/50"
          let textClass = "text-zinc-300"

          if (index === 0) {
            rankIcon = <span className="text-2xl">🥇</span>
            borderClass = "border-yellow-500/30"
            bgClass = "bg-yellow-500/10"
            textClass = "text-yellow-100"
          } else if (index === 1) {
            rankIcon = <span className="text-xl">🥈</span>
            borderClass = "border-zinc-400/30"
            textClass = "text-zinc-200"
          } else if (index === 2) {
            rankIcon = <span className="text-xl">🥉</span>
            borderClass = "border-amber-700/30"
            textClass = "text-amber-100"
          }

          return (
            <div 
              key={user.username} 
              className={`flex items-center justify-between p-4 rounded-2xl border ${borderClass} ${bgClass} transition-all hover:scale-[1.02]`}
            >
              <div className="flex items-center gap-4">
                <div className="w-8 flex justify-center">{rankIcon}</div>
                <div>
                  <p className={`text-xs font-black uppercase tracking-widest ${textClass}`}>
                    {user.username || 'Unknown'}
                  </p>
                </div>
              </div>
              
              <div className="text-right">
                <span className="text-xl font-black text-white">{user.visits}</span>
                <p className="text-[8px] text-zinc-500 uppercase font-bold">Workouts</p>
              </div>
            </div>
          )
        })}
      </div>

      {leaders.length === 0 && (
        <div className="text-center p-8 border border-dashed border-white/10 rounded-2xl">
          <p className="text-zinc-500 text-xs">Nog geen data beschikbaar.</p>
        </div>
      )}
    </div>
  )
}