'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import {
  Award,
  Calendar,
  Dumbbell,
  Zap,
  TrendingUp,
  Filter,
  Search,
  X
} from 'lucide-react'

import { SetData } from '@/app/types'

interface PRRecord {
  oefening: string;
  gewicht: number;
  datum: string;
  categorie: string;
}

interface PRDashboardProps {
  currentUser: string;
  onSelectExercise?: (name: string) => void;
}

export default function PRDashboard({ currentUser, onSelectExercise }: PRDashboardProps) {
  const [prs, setPrs] = useState<PRRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    const fetchAllTimePRs = async () => {
      const { data } = await supabase
        .from('logs')
        .select('*')
        .eq('username', currentUser) 
        .order('datum', { ascending: false });

      if (data) {
        const bestPerExercise: Record<string, PRRecord> = {};

        data.forEach(log => {
          log.sets_data?.forEach((set: SetData) => {
            if (set.type === 'warmup') return;

            const currentWeight = parseFloat(String(set.gewicht)) || 0;
            const existingPR = bestPerExercise[log.oefening_naam];

            if (!existingPR || currentWeight > existingPR.gewicht) {
              bestPerExercise[log.oefening_naam] = {
                oefening: log.oefening_naam,
                gewicht: currentWeight,
                datum: log.datum,
                categorie: log.categorie || 'General'
              };
            }
          });
        });

        const prList = Object.values(bestPerExercise).sort((a: PRRecord, b: PRRecord) =>
          a.categorie.localeCompare(b.categorie)
        );
        setPrs(prList);
      }
      setLoading(false);
    }
    fetchAllTimePRs();
  }, [currentUser]);

  // Unieke categorieën voor filter
  const categories = useMemo(() => {
    const cats = Array.from(new Set(prs.map(pr => pr.categorie)));
    return ['all', ...cats];
  }, [prs]);

  // Gecombineerde filtering (Categorie + Zoekterm)
  const filteredPrs = useMemo(() => {
    return prs.filter(pr => {
      const matchesCat = selectedCategory === 'all' || pr.categorie === selectedCategory;
      const matchesSearch = pr.oefening.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [prs, selectedCategory, searchTerm]);

  if (loading) return (
    <div className="flex items-center justify-center py-24">
      <div className="w-10 h-10 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-20 max-w-lg mx-auto">

      {/* HEADER SECTION */}
      <div className="text-center space-y-3 relative pt-6">
        <div className="absolute inset-0 bg-amber-500/5 blur-[80px] -z-10 rounded-full" />
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-2 shadow-[0_0_20px_rgba(245,158,11,0.1)]">
          <Award size={32} className="text-amber-500" />
        </div>
        <h2 className="text-4xl font-black italic tracking-tighter uppercase text-white leading-none">
          Hall of <span className="text-amber-500">Fame</span>
        </h2>
        <p className="text-[10px] text-neutral-500 font-black uppercase tracking-[0.3em]">{currentUser} ARCHIEF</p>
      </div>

      {/* --- STICKY SEARCH & FILTER MET SUBTIELE SCHEIDINGSLIJN --- */}
      <div className="sticky top-[72px] z-30 -mx-4 px-4 py-3 backdrop-blur-xl space-y-3 border-b border-white/5">

        {/* SEARCH BAR (In een zwevend paneel met glow) */}
        <div className="relative group px-1">
          <Search className={`absolute left-5 top-1/2 -translate-y-1/2 transition-colors duration-300 ${searchTerm ? 'text-amber-500' : 'text-neutral-600'}`} size={16} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ZOEK IN ARCHIEF..."
            className="w-full bg-neutral-900/50 border border-white/10 rounded-2xl py-3.5 pl-12 pr-10 text-[10px] font-black uppercase tracking-widest text-white placeholder:text-neutral-800 focus:outline-none focus:border-amber-500/50 focus:bg-neutral-900 transition-all shadow-[0_0_15px_rgba(245,158,11,0.05)]"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white transition-colors"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* CATEGORY SWIPER (Lichter, 'zwevend' effect) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-1">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-[0.15em] transition-all border ${selectedCategory === cat
                  ? 'bg-amber-500 border-amber-400 text-black shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                  : 'bg-neutral-900/30 border-white/5 text-neutral-600 hover:text-neutral-300'
                }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* PR CARDS LIST */}
      <div className="grid gap-4 px-1 -mt-2">
        {filteredPrs.length > 0 ? filteredPrs.map((pr, i) => (
          <button 
            key={i} 
            onClick={() => onSelectExercise?.(pr.oefening)}
            className="group relative overflow-hidden bg-neutral-900/40 border border-white/5 rounded-[2rem] p-6 text-left transition-all hover:border-amber-500/30 hover:bg-neutral-900/60 animate-in fade-in zoom-in-95 duration-300 active:scale-[0.98]"
          >

            <div className="absolute -right-4 -top-4 w-24 h-24 bg-amber-500/5 blur-3xl rounded-full group-hover:bg-amber-500/10 transition-colors" />

            <div className="relative z-10 flex justify-between items-center">
              <div className="space-y-3 flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500/60">
                    <Zap size={10} />
                  </div>
                  <span className="text-amber-500/50 text-[9px] font-black uppercase tracking-[0.2em]">{pr.categorie}</span>
                </div>

                <h3 className="text-xl font-black text-white uppercase italic tracking-tight truncate pr-4 group-hover:text-amber-50 transition-colors">
                  {pr.oefening}
                </h3>

                <div className="flex items-center gap-1.5 text-neutral-600">
                  <Calendar size={12} className="opacity-50" />
                  <span className="text-[10px] uppercase font-mono tracking-tighter">
                    {new Date(pr.datum).toLocaleDateString('nl-NL', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                </div>
              </div>

              <div className="text-right shrink-0 ml-4">
                <div className="flex flex-col items-end">
                  <div className="flex items-baseline gap-1">
                    <span className="text-5xl sm:text-6xl font-black italic text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-400 to-amber-600 leading-[0.8] py-1 drop-shadow-[0_4px_10px_rgba(245,158,11,0.2)]">
                      {pr.gewicht}
                    </span>
                    <span className="text-[10px] font-black text-amber-500/40 italic uppercase tracking-widest">KG</span>
                  </div>
                  <div className="mt-2 flex items-center gap-1 text-neutral-700 group-hover:text-amber-500/40 transition-colors">
                    <TrendingUp size={10} />
                    <span className="text-[8px] font-black uppercase tracking-tighter">Beste Prestatie</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1/3 h-[1px] bg-gradient-to-r from-transparent via-amber-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>
        )) : (
          <div className="py-24 text-center border-2 border-dashed border-white/5 rounded-[3rem] opacity-20 bg-neutral-900/20 animate-in fade-in">
            <Search size={40} className="mx-auto mb-4 text-neutral-500" />
            <p className="text-[10px] font-black uppercase tracking-[0.3em] italic">Geen archief data gevonden</p>
          </div>
        )}
      </div>
    </div>
  )
}