'use client'
import { useState, useEffect, useMemo } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { Search, X, TrendingUp, Minus } from 'lucide-react'
import { SetData } from '@/app/types'
import PageHeader from '@/app/components/ui/PageHeader'
import { Skeleton, SkeletonList } from '@/app/components/ui/Skeleton'
import { todayLocal } from '@/lib/date'

interface PRRecord {
  oefening: string;
  gewicht: number;
  datum: string;
  categorie: string;
  /** Difference vs the second-best lift ever for this exercise (kg). 0 if first PR. */
  gainKg: number;
  /** Days since this PR was hit. */
  daysSince: number;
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
        // Collect every non-warmup lift weight per exercise so we can find both
        // the top and second-best ever (for trend / gain calculation).
        const lifts: Record<string, { weight: number; datum: string; categorie: string }[]> = {};
        data.forEach(log => {
          log.sets_data?.forEach((set: SetData) => {
            if (set.type === 'warmup' || set.type === 'opwarmset') return;
            const w = parseFloat(String(set.gewicht)) || 0;
            if (w <= 0) return;
            if (!lifts[log.oefening_naam]) lifts[log.oefening_naam] = [];
            lifts[log.oefening_naam].push({ weight: w, datum: log.datum, categorie: log.categorie || 'General' });
          });
        });

        const today = todayLocal();
        const todayMs = new Date(today).getTime();

        const prList: PRRecord[] = Object.entries(lifts).map(([naam, all]) => {
          all.sort((a, b) => b.weight - a.weight);
          const top = all[0];
          // Second-best lift below top weight (we want a real gain, not equal lifts)
          const secondBest = all.find(l => l.weight < top.weight)?.weight || 0;
          const daysSince = Math.max(0, Math.floor((todayMs - new Date(top.datum).getTime()) / 86400000));
          return {
            oefening: naam,
            gewicht: top.weight,
            datum: top.datum,
            categorie: top.categorie,
            gainKg: secondBest > 0 ? top.weight - secondBest : 0,
            daysSince
          };
        }).sort((a, b) => a.categorie.localeCompare(b.categorie));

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
    <div className="space-y-5 pb-20">
      <div className="space-y-2 text-center">
        <Skeleton className="h-7 w-48 mx-auto" />
        <Skeleton className="h-3 w-32 mx-auto" />
      </div>
      <Skeleton className="h-12 w-full rounded-xl" />
      <SkeletonList count={6} rowClassName="h-16" />
    </div>
  )

  return (
    <div className="space-y-5 pb-20">

      <PageHeader
        title="Hall of"
        accent="Fame"
        subtitle="Persoonlijke Records"
        highlight={`${prs.length} oefeningen`}
      />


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
        {filteredPrs.length > 0 ? filteredPrs.map((pr, i) => {
          // Trend: fresh PR (≤30d, gain >0) → green up arrow; older = plateau in weeks
          const isFresh = pr.daysSince <= 30 && pr.gainKg > 0
          const plateauWeeks = Math.floor(pr.daysSince / 7)
          return (
            <button
              key={i}
              onClick={() => onSelectExercise?.(pr.oefening)}
              className="w-full flex items-center justify-between p-4 bg-neutral-900/50 border border-white/[0.06] rounded-xl text-left hover:bg-neutral-900 hover:border-white/10 transition-all active:scale-[0.99]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white truncate">{pr.oefening}</p>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-xs text-neutral-600">
                    {pr.categorie} · {new Date(pr.datum).toLocaleDateString('nl-NL', { day: '2-digit', month: 'short' })}
                  </p>
                  {isFresh ? (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-green-400 bg-green-500/10 border border-green-500/20 rounded-md px-1.5 py-0.5">
                      <TrendingUp size={9} /> +{pr.gainKg}kg
                    </span>
                  ) : plateauWeeks >= 4 ? (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-yellow-500/70 bg-yellow-500/5 border border-yellow-500/15 rounded-md px-1.5 py-0.5">
                      <Minus size={9} /> {plateauWeeks}w plateau
                    </span>
                  ) : null}
                </div>
              </div>
              <span className="text-xl font-bold text-amber-400 shrink-0 ml-4">
                {pr.gewicht}<span className="text-sm text-amber-500/50 ml-0.5">kg</span>
              </span>
            </button>
          )
        }) : (
          <div className="py-16 text-center text-neutral-600 text-sm">
            Geen resultaten
          </div>
        )}
      </div>
    </div>
  )
}
