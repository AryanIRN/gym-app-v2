'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

interface DuelProps {
  currentUser: string
  onClose: () => void
}

export default function TitanDuel({ currentUser, onClose }: DuelProps) {
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchDuelStats = async () => {
      const now = new Date()
      const day = now.getDay()
      const diff = now.getDate() - day + (day === 0 ? -6 : 1)
      const monday = new Date(new Date().setDate(diff)).toISOString().split('T')[0]
      
      const { data } = await supabase
        .from('logs')
        .select('username, sets_data, datum')
        .gte('datum', monday)

      const duelData: any = {
        aryan: { sessions: new Set(), volume: 0 },
        noa: { sessions: new Set(), volume: 0 }
      }

      if (data) {
        data.forEach(log => {
          const user = log.username?.toLowerCase()
          if (duelData[user]) {
            duelData[user].sessions.add(log.datum)
            log.sets_data?.forEach((s: any) => {
              duelData[user].volume += (parseFloat(s.gewicht) || 0) * (parseFloat(s.reps) || 0)
            })
          }
        })
      }

      setStats({
        aryan: { volume: duelData.aryan.volume, sessions: duelData.aryan.sessions.size },
        noa: { volume: duelData.noa.volume, sessions: duelData.noa.sessions.size }
      })
      setLoading(false)
    }
    fetchDuelStats()
  }, [])

  const getWinner = (cat: string) => {
    if (!stats) return null
    if (stats.aryan[cat] > stats.noa[cat]) return 'aryan'
    if (stats.noa[cat] > stats.aryan[cat]) return 'noa'
    return 'draw'
  }

  if (loading) return (
    <div className="bg-zinc-900 border border-white/10 p-8 rounded-3xl text-center">
      <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
      <p className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Calculating Power Levels...</p>
    </div>
  )

  return (
    <div className={`${THEME.surface} ${THEME.card} border-amber-500/40 shadow-2xl relative overflow-hidden animate-in zoom-in-95 duration-200`}>
      {/* Sluitknop */}
      <button onClick={onClose} className="absolute right-4 top-4 w-8 h-8 flex items-center justify-center bg-white/5 rounded-full text-zinc-500 hover:text-white z-20">✕</button>
      
      <div className="text-center mt-4 mb-8">
        <h3 className="text-2xl font-black italic text-amber-500 uppercase tracking-tighter">Titan Duel</h3>
        <p className="text-[10px] text-zinc-500 uppercase tracking-[0.3em]">Weekly Battle Status</p>
      </div>

      <div className="space-y-8 relative z-10">
        {/* Avatars */}
        <div className="flex justify-around items-center">
          <div className="text-center space-y-2">
            <div className={`w-16 h-16 rounded-full bg-blue-600 flex items-center justify-center text-2xl shadow-[0_0_30px_rgba(37,99,235,0.4)] ${currentUser === 'aryan' ? 'ring-4 ring-white' : ''}`}>⚡</div>
            <p className="text-xs font-black uppercase text-white tracking-widest">Aryan</p>
          </div>
          <div className="text-zinc-800 font-black italic text-2xl">VS</div>
          <div className="text-center space-y-2">
            <div className={`w-16 h-16 rounded-full bg-purple-600 flex items-center justify-center text-2xl shadow-[0_0_30px_rgba(147,51,234,0.4)] ${currentUser === 'noa' ? 'ring-4 ring-white' : ''}`}>✨</div>
            <p className="text-xs font-black uppercase text-white tracking-widest">Noa</p>
          </div>
        </div>

        {/* Stats Rows */}
        <div className="space-y-4">
          {[
            { id: 'sessions', label: 'Workouts', icon: '🔥', unit: '' },
            { id: 'volume', label: 'Totaal Volume', icon: '🏋️', unit: 'kg' }
          ].map(cat => {
            const winner = getWinner(cat.id)
            const total = stats.aryan[cat.id] + stats.noa[cat.id] || 1
            const aryanWidth = (stats.aryan[cat.id] / total) * 100

            return (
              <div key={cat.id} className="bg-black/40 p-4 rounded-2xl border border-white/5">
                <div className="flex justify-between text-[9px] font-black uppercase text-zinc-500 mb-2 px-1">
                  <span>{cat.icon} {cat.label}</span>
                </div>
                <div className="flex items-center gap-4 mb-2">
                  <span className={`flex-1 text-right font-mono font-black ${winner === 'aryan' ? 'text-blue-400 text-lg' : 'text-zinc-600 text-sm'}`}>
                    {stats.aryan[cat.id].toLocaleString()}{cat.unit}
                  </span>
                  <span className={`flex-1 text-left font-mono font-black ${winner === 'noa' ? 'text-purple-400 text-lg' : 'text-zinc-600 text-sm'}`}>
                    {stats.noa[cat.id].toLocaleString()}{cat.unit}
                  </span>
                </div>
                {/* Battle Bar */}
                <div className="h-2 bg-zinc-800 rounded-full overflow-hidden flex border border-white/5">
                  <div className="h-full bg-blue-600 transition-all duration-1000" style={{ width: `${aryanWidth}%` }} />
                  <div className="h-full bg-purple-600 transition-all duration-1000 flex-1" />
                </div>
              </div>
            )
          })}
        </div>

        <button onClick={onClose} className="w-full py-4 bg-white text-black font-black uppercase text-xs rounded-2xl tracking-[0.2em] hover:bg-zinc-200 transition-all">
          Terug naar de Grind
        </button>
      </div>
      
      {/* Background Decor */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-amber-500/5 blur-[80px] -z-0" />
    </div>
  )
}