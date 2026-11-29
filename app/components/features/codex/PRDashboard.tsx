'use client'
import { useState, useEffect, useMemo } from 'react'
import { fetchAllLogs, nameKey } from '@/lib/logs'
import { SetData } from '@/app/types'
import { estimate1RM } from '@/lib/stats'
import { todayLocal } from '@/lib/date'
import { Icon, Eyebrow, ScreenTitle, SubBack } from '@/app/components/ui/titan'

interface PRRecord {
  oefening: string;
  gewicht: number;
  /** Reps performed on the PR set (used for e1RM + "kg × reps"). */
  reps: number;
  /** Estimated 1RM of the PR set (Epley). */
  e1rm: number;
  datum: string;
  categorie: string;
  /** Difference vs the second-best lift ever for this exercise (kg). 0 if first PR. */
  gainKg: number;
  /** Days since this PR was hit. */
  daysSince: number;
  /** Recent PR with a real gain — flagged "NIEUW" / gold trophy. */
  fresh: boolean;
}

interface PRDashboardProps {
  currentUser: string;
  onSelectExercise?: (name: string) => void;
  onBack: () => void;
}

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('nl-NL', { day: '2-digit', month: 'short' })

export default function PRDashboard({ currentUser, onSelectExercise, onBack }: PRDashboardProps) {
  const [prs, setPrs] = useState<PRRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState<string>('Alles')
  const [searchTerm, setSearchTerm] = useState('')

  useEffect(() => {
    const fetchAllTimePRs = async () => {
      // paged fetch — the old single query silently lost everything past row 1000
      const data = await fetchAllLogs<{ oefening_naam: string; datum: string; categorie: string | null; sets_data: SetData[] | null }>(
        currentUser,
        'oefening_naam, datum, categorie, sets_data'
      );

      if (data) {
        // Collect every non-warmup lift (weight + reps) per exercise so we can find
        // both the top and second-best ever (for trend / gain) and compute e1RM.
        // Keyed case-insensitively so "CABLE FLY" and "Cable Fly" count as one exercise.
        const lifts: Record<string, { naam: string; items: { weight: number; reps: number; datum: string; categorie: string }[] }> = {};
        data.forEach(log => {
          log.sets_data?.forEach((set: SetData) => {
            if (set.type === 'warmup' || set.type === 'opwarmset' || set.status === 'failed') return;
            const w = parseFloat(String(set.gewicht)) || 0;
            if (w <= 0) return;
            const r = parseFloat(String(set.reps)) || 0;
            const key = nameKey(log.oefening_naam);
            if (!lifts[key]) lifts[key] = { naam: log.oefening_naam, items: [] };
            lifts[key].naam = log.oefening_naam; // most recent casing wins (logs are chronological)
            lifts[key].items.push({ weight: w, reps: r, datum: log.datum, categorie: log.categorie || 'General' });
          });
        });

        const today = todayLocal();
        const todayMs = new Date(today).getTime();

        const prList: PRRecord[] = Object.values(lifts).map(({ naam, items: all }) => {
          all.sort((a, b) => b.weight - a.weight);
          const top = all[0];
          // Second-best lift below top weight (we want a real gain, not equal lifts)
          const secondBest = all.find(l => l.weight < top.weight)?.weight || 0;
          const daysSince = Math.max(0, Math.floor((todayMs - new Date(top.datum).getTime()) / 86400000));
          const gainKg = secondBest > 0 ? top.weight - secondBest : 0;
          return {
            oefening: naam,
            gewicht: top.weight,
            reps: top.reps,
            e1rm: Math.round(estimate1RM(top.weight, top.reps) || top.weight),
            datum: top.datum,
            categorie: top.categorie,
            gainKg,
            daysSince,
            fresh: daysSince <= 30 && gainKg > 0,
          };
        }).sort((a, b) => a.categorie.localeCompare(b.categorie));

        setPrs(prList);
      }
      setLoading(false);
    }
    fetchAllTimePRs();
  }, [currentUser]);

  // Categories that actually have records, "Alles" first.
  const categories = useMemo(() => {
    const cats = Array.from(new Set(prs.map(pr => pr.categorie))).sort((a, b) => a.localeCompare(b))
    return ['Alles', ...cats];
  }, [prs]);

  const countFor = (c: string) => c === 'Alles' ? prs.length : prs.filter(p => p.categorie === c).length

  // Heaviest lift ever, by e1RM (hero card).
  const best = useMemo(() => {
    if (prs.length === 0) return null
    return [...prs].sort((a, b) => b.e1rm - a.e1rm)[0]
  }, [prs])

  const ql = searchTerm.trim().toLowerCase()
  const filteredPrs = useMemo(() => {
    return prs
      .filter(pr => {
        const matchesCat = selectedCategory === 'Alles' || pr.categorie === selectedCategory;
        const matchesSearch = !ql || pr.oefening.toLowerCase().includes(ql);
        return matchesCat && matchesSearch;
      })
      .sort((a, b) => b.e1rm - a.e1rm);
  }, [prs, selectedCategory, ql]);

  // When showing everything unfiltered, group by category; otherwise a flat list.
  const grouped = selectedCategory === 'Alles' && !ql
  const groups: { cat: string | null; items: PRRecord[] }[] = useMemo(() => {
    if (!grouped) return [{ cat: null, items: filteredPrs }]
    return categories
      .filter(c => c !== 'Alles')
      .map(c => ({ cat: c, items: filteredPrs.filter(p => p.categorie === c) }))
      .filter(g => g.items.length > 0)
  }, [grouped, categories, filteredPrs])

  if (loading) return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow="Persoonlijke records" title="Hall of Fame" />
      <div className="card pr-card skel" style={{ height: 140 }} />
      <div className="card skel" style={{ height: 48 }} />
      <div className="stack" style={{ ['--stack' as string]: '8px' }}>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="card skel" style={{ height: 62 }} />
        ))}
      </div>
    </div>
  )

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />

      <ScreenTitle
        eyebrow="Persoonlijke records"
        title="Hall of Fame"
        right={
          <div className="anim-up" style={{ textAlign: 'right' }}>
            <p className="num gold" style={{ fontSize: 30, lineHeight: 1 }}>{prs.length}</p>
            <p className="stat-label" style={{ color: 'var(--gold-text)' }}>records</p>
          </div>
        }
      />

      {/* hero PR — heaviest lift ever (by e1RM) */}
      {best && (
        <div className="card pr-card anim-up d1" style={{ overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: -30, right: -20, width: 120, height: 120, borderRadius: 999, background: 'var(--gold-glow)', filter: 'blur(50px)', opacity: 0.5 }} />
          <Eyebrow icon="trophy" color="var(--gold-text)">Zwaarste lift ooit</Eyebrow>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, marginTop: 10 }}>
            <p className="num gold" style={{ fontSize: 64, lineHeight: 0.85 }}>{best.gewicht}<span style={{ fontSize: 22 }}>kg</span></p>
            <p style={{ fontSize: 17, fontWeight: 600, paddingBottom: 8 }}>{best.oefening}</p>
          </div>
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 4 }}>
            <span className="num">{best.gewicht}</span>kg × <span className="num">{best.reps}</span> · {fmtDate(best.datum)}
          </p>
        </div>
      )}

      {/* search */}
      <div className="anim-up d2" style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 14, padding: '11px 14px' }}>
        <Icon name="trophy" size={17} color="var(--text-3)" />
        <input
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          placeholder="Zoek record…"
          style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)', fontSize: 15, fontFamily: 'var(--font-ui)' }}
        />
        {searchTerm && (
          <button className="icon-btn" onClick={() => setSearchTerm('')} style={{ width: 28, height: 28, background: 'transparent', border: 'none' }}>
            <Icon name="x" size={15} />
          </button>
        )}
      </div>

      {/* category filter */}
      <div className="anim-up d2" style={{ display: 'flex', gap: 7, overflowX: 'auto', paddingBottom: 2, margin: '0 -2px', scrollbarWidth: 'none' }}>
        {categories.map(c => (
          <button
            key={c}
            className={'chip' + (selectedCategory === c ? ' on' : '')}
            onClick={() => setSelectedCategory(c)}
            style={{ flexShrink: 0 }}
          >
            {c} <span style={{ opacity: 0.6, marginLeft: 2 }}>{countFor(c)}</span>
          </button>
        ))}
      </div>

      {/* grouped / filtered list */}
      {filteredPrs.length === 0 ? (
        <div className="card anim-up" style={{ textAlign: 'center', padding: 28 }}>
          <p className="sub" style={{ color: 'var(--text-3)' }}>Geen records gevonden.</p>
        </div>
      ) : (
        groups.map((g, gi) => (
          <div key={g.cat || gi} className="anim-up" style={{ animationDelay: (0.1 + gi * 0.04) + 's' }}>
            {g.cat && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 4px 10px' }}>
                <p className="eyebrow">{g.cat}</p>
                <p className="stat-label" style={{ color: 'var(--text-4)' }}>{g.items.length}</p>
              </div>
            )}
            <div className="stack" style={{ ['--stack' as string]: '8px' }}>
              {g.items.map(p => (
                <PRRow key={p.oefening} p={p} onSelect={onSelectExercise} />
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  )
}

function PRRow({ p, onSelect }: { p: PRRecord; onSelect?: (name: string) => void }) {
  return (
    <div
      className={'card tap anim-up' + (p.fresh ? ' pr-card' : '')}
      style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 12 }}
      onClick={() => onSelect?.(p.oefening)}
    >
      <div style={{
        width: 38, height: 38, borderRadius: 11, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: p.fresh ? 'var(--gold-soft)' : 'var(--surface-2)',
        border: '1px solid ' + (p.fresh ? 'rgba(245,180,60,0.25)' : 'var(--line)'),
      }}>
        <Icon name={p.fresh ? 'trophy' : 'dumbbell'} size={17} color={p.fresh ? 'var(--gold-text)' : 'var(--text-3)'} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontWeight: 600, fontSize: 14.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.oefening}</span>
          {p.fresh && <span className="eyebrow" style={{ color: 'var(--gold-text)', fontSize: 9, flexShrink: 0 }}>NIEUW</span>}
        </div>
        <p className="sub" style={{ color: 'var(--text-3)', fontSize: 11.5, marginTop: 2 }}>
          e1RM <span className="num">{p.e1rm}</span>kg · {fmtDate(p.datum)}
        </p>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <p className="num" style={{ fontSize: 21, lineHeight: 1, color: p.fresh ? 'var(--gold-text)' : 'var(--text)' }}>{p.gewicht}<span style={{ fontSize: 11, color: 'var(--text-3)' }}>kg</span></p>
        <p className="sub num" style={{ color: 'var(--text-4)', fontSize: 11, marginTop: 2 }}>×{p.reps}</p>
      </div>
    </div>
  )
}
