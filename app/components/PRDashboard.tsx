'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

export default function PRDashboard() {
  const [prs, setPrs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchAllTimePRs = async () => {
      const { data } = await supabase.from('logs').select('*').order('datum', { ascending: false });

      if (data) {
        const bestPerExercise: { [key: string]: any } = {};

        data.forEach(log => {
          log.sets_data.forEach((set: any) => {
            const currentWeight = parseFloat(set.gewicht) || 0;
            const existingPR = bestPerExercise[log.oefening_naam];

            if (!existingPR || currentWeight > existingPR.gewicht) {
              bestPerExercise[log.oefening_naam] = {
                oefening: log.oefening_naam,
                gewicht: currentWeight,
                datum: log.datum,
                categorie: log.categorie
              };
            }
          });
        });

        const prList = Object.values(bestPerExercise).sort((a: any, b: any) => 
          a.categorie.localeCompare(b.categorie)
        );
        setPrs(prList);
      }
      setLoading(false);
    }
    fetchAllTimePRs();
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      {/* Header */}
      <div className="text-center space-y-2 relative">
        <div className="absolute inset-0 bg-amber-500/5 blur-[60px] -z-10 rounded-full" />
        <h2 className="text-4xl font-black italic tracking-tighter uppercase text-white">
          Hall of <span className="text-amber-500">Fame</span>
        </h2>
        <p className={THEME.textMuted + " tracking-[0.4em]"}>Personal Records</p>
      </div>

      <div className="grid gap-3">
        {prs.map((pr, i) => (
          <div 
            key={i} 
            className={`relative overflow-hidden ${THEME.card} ${THEME.prSurface} group transition-all duration-300 hover:border-amber-500/60`}
          >
            <div className={THEME.prGlow} />
            
            <div className="relative z-10 flex justify-between items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-amber-500 rounded-full shadow-[0_0_8px_#f59e0b]" />
                  <span className="text-amber-500/60 text-[9px] font-bold uppercase tracking-widest">
                    {pr.categorie}
                  </span>
                </div>
                
                <h3 className="text-lg font-black text-zinc-100 uppercase italic tracking-tight group-hover:text-white">
                  {pr.oefening}
                </h3>
                
                <p className="text-[10px] text-zinc-600 font-mono uppercase">
                  {new Date(pr.datum).toLocaleDateString('nl-NL', { day: '2-digit', month: 'short', year: 'numeric' })}
                </p>
              </div>
              
              <div className="text-right">
                <div className="relative inline-block">
                  <div className="flex items-baseline justify-end gap-1">
                    <span className="text-5xl font-black italic text-transparent bg-clip-text bg-gradient-to-b from-amber-200 to-amber-600 leading-none">
                      {pr.gewicht}
                    </span>
                    <span className="text-xs font-black text-amber-500/40 italic">KG</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Subtiele lijn onderaan bij hover */}
            <div className="absolute bottom-0 left-0 h-[1px] w-full bg-gradient-to-r from-transparent via-amber-500/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        ))}
      </div>
      
      {prs.length === 0 && (
        <div className={THEME.card + " " + THEME.surface + " text-center py-20 border-dashed opacity-50"}>
          <p className={THEME.textMuted}>Nog geen records gevestigd.</p>
        </div>
      )}
    </div>
  )
}