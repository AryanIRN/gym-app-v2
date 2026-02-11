'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

const CATEGORIES = ["Borst", "Rug", "Benen", "Schouders", "Armen", "Core"];

interface MuscleHeatmapProps {
  selectedDate: string
  currentUser: string // <--- TOEGEVOEGD
}

export default function MuscleHeatmap({ selectedDate, currentUser }: MuscleHeatmapProps) {
  const [stats, setStats] = useState<{[key: string]: number}>({})

  useEffect(() => {
    const fetchWeeklyStats = async () => {
      const curr = new Date(selectedDate);
      const first = curr.getDate() - curr.getDay() + 1;
      const last = first + 6;

      const firstDay = new Date(new Date(curr).setDate(first)).toISOString().split('T')[0];
      const lastDay = new Date(new Date(curr).setDate(last)).toISOString().split('T')[0];

      const { data } = await supabase
        .from('logs')
        .select('categorie, sets_data')
        .eq('username', currentUser) // <--- FILTER OP USER
        .gte('datum', firstDay)
        .lte('datum', lastDay);

      if (data) {
        const counts: {[key: string]: number} = {};
        data.forEach(log => {
          if (log.categorie) {
            counts[log.categorie] = (counts[log.categorie] || 0) + (log.sets_data?.length || 0);
          }
        });
        setStats(counts);
      }
    }
    fetchWeeklyStats();
  }, [selectedDate, currentUser]); // <--- REFRESH BIJ USER SWITCH

  return (
    <div className={`${THEME.surface} ${THEME.card} mb-6 overflow-hidden relative`}>
      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 blur-[50px] -z-10" />
      
      <div className="flex justify-between items-center mb-6 px-1">
        <h3 className={THEME.textMuted}>Weekly Distribution ({currentUser})</h3>
        <span className="text-[9px] font-black text-blue-500 uppercase tracking-widest bg-blue-500/10 px-2 py-0.5 rounded">
          Volume
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-8 gap-y-5">
        {CATEGORIES.map(cat => {
          const count = stats[cat] || 0;
          const percentage = Math.min((count / 20) * 100, 100);

          return (
            <div key={cat} className="space-y-2 group">
              <div className="flex justify-between items-end">
                <span className="text-[10px] font-bold text-zinc-400 group-hover:text-zinc-200 transition-colors uppercase tracking-tight">
                  {cat}
                </span>
                <span className={`font-mono text-[10px] font-black ${count > 0 ? 'text-blue-400' : 'text-zinc-700'}`}>
                  {count.toString().padStart(2, '0')}
                </span>
              </div>
              <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden flex">
                <div 
                  className={`h-full transition-all duration-1000 ease-out relative ${
                    count >= 15 ? 'bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.5)]' : 'bg-blue-600'
                  }`} 
                  style={{ width: `${percentage}%` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-6 pt-4 border-t border-white/5 flex justify-center">
        <p className="text-[8px] font-bold text-zinc-600 uppercase tracking-[0.3em]">
          Target: 15-20 Sets per Muscle / Week
        </p>
      </div>
    </div>
  )
}