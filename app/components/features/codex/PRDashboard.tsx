'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { Search, X } from 'lucide-react'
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
        const prList = Object.values(bestPerExercise).sort((a, b) => a.categorie.localeCompare(b.categorie));
        setPrs(prList);
      }
      setLoading(false);
    }
    fetchAllTimePRs();
  }, [currentUser]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(prs.map(pr => pr.categorie)));
    return ['all', ...cats];
  }, [prs]);

  const filteredPrs = useMemo(() => {
    return prs.filter(pr => {
      const matchesCat = selectedCategory === 'all' || pr.categorie === selectedCategory;
      const matchesSearch = pr.oefening.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [prs, selectedCategory, searchTerm]);

  if (loading) return (
    <div className="flex items-center justify-center py-24">
      <div className="w-6 h-6 border-2 border-white/10 border-t-white/40 rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-5 pb-20">

      {/* Header */}
      <div className="pt-4">
        <h2 className="text-xl font-bold text-white">Persoonlijke Records</h2>
        <p className="text-sm text-neutral-500 mt-0.5">{prs.length} oefeningen</p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-600" size={15} />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Zoeken..."
          className={THEME.input + " pl-10"}
        />
        {searchTerm && (
          <button onClick={() => setSearchTerm('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white transition-colors">
            <X size={14} />
          </button>
        )}
      </div>

      {/* Category filter */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
              selectedCategory === cat
                ? 'bg-white/10 border-white/20 text-white'
                : 'bg-transparent border-white/5 text-neutral-500 hover:text-neutral-300'
            }`}
          >
            {cat === 'all' ? 'Alles' : cat}
          </button>
        ))}
      </div>

      {/* PR list */}
      <div className="space-y-2">
        {filteredPrs.length > 0 ? filteredPrs.map((pr, i) => (
          <button
            key={i}
            onClick={() => onSelectExercise?.(pr.oefening)}
            className="w-full flex items-center justify-between p-4 bg-neutral-900/50 border border-white/[0.06] rounded-xl text-left hover:bg-neutral-900 hover:border-white/10 transition-all active:scale-[0.99]"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{pr.oefening}</p>
              <p className="text-xs text-neutral-600 mt-0.5">
                {pr.categorie} · {new Date(pr.datum).toLocaleDateString('nl-NL', { day: '2-digit', month: 'short', year: 'numeric' })}
              </p>
            </div>
            <span className="text-xl font-bold text-amber-400 shrink-0 ml-4">
              {pr.gewicht}<span className="text-sm text-amber-500/50 ml-0.5">kg</span>
            </span>
          </button>
        )) : (
          <div className="py-16 text-center text-neutral-600 text-sm">
            Geen resultaten
          </div>
        )}
      </div>
    </div>
  )
}
