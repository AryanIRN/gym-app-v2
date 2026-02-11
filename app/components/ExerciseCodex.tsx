'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

export default function ExerciseCodex({ currentUser }: { currentUser: string }) {
  const [exercises, setExercises] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    const fetchCodex = async () => {
      const { data } = await supabase
        .from('logs')
        .select('*')
        .eq('username', currentUser)
        .order('datum', { ascending: false })

      if (data) {
        const codexMap: { [key: string]: any } = {}

        data.forEach(log => {
          if (!codexMap[log.oefening_naam]) {
            codexMap[log.oefening_naam] = {
              naam: log.oefening_naam,
              categorie: log.categorie,
              totalVolume: 0,
              allTimeMax: 0,
              timesPerformed: 0,
              lastDone: log.datum
            }
          }

          const stats = codexMap[log.oefening_naam]
          stats.timesPerformed += 1
          
          log.sets_data.forEach((s: any) => {
            const w = parseFloat(s.gewicht) || 0
            const r = parseFloat(s.reps) || 0
            stats.totalVolume += (w * r)
            if (s.type !== 'warmup' && w > stats.allTimeMax) {
              stats.allTimeMax = w
            }
          })
        })

        setExercises(Object.values(codexMap).sort((a, b) => a.naam.localeCompare(b.naam)))
      }
      setLoading(false)
    }
    fetchCodex()
  }, [currentUser])

  const filtered = exercises.filter(ex => 
    ex.naam.toLowerCase().includes(search.toLowerCase()) ||
    ex.categorie.toLowerCase().includes(search.toLowerCase())
  )

  if (loading) return <div className="py-20 text-center text-zinc-500 uppercase text-[10px] font-black tracking-[0.3em] animate-pulse">Scanning Archive...</div>

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className={THEME.heading + " text-2xl italic"}>Titan <span className="text-blue-500">Codex</span></h2>
        <p className={THEME.textMuted}>Alle unieke oefeningen van {currentUser}</p>
      </div>

      <input 
        type="text" 
        placeholder="Zoek in je geschiedenis..." 
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className={THEME.input + " mb-4"}
      />

      <div className="grid gap-3">
        {filtered.map((ex, i) => (
          <div key={i} className={`${THEME.surface} ${THEME.card} border border-white/5 group`}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <span className="text-[8px] font-black text-blue-500 uppercase tracking-widest">{ex.categorie}</span>
                <h3 className="text-lg font-black text-white italic group-hover:text-blue-400 transition-colors">{ex.naam}</h3>
              </div>
              <div className="text-right">
                <p className="text-[8px] text-zinc-500 uppercase font-bold">Laatst gedaan</p>
                <p className="text-[10px] text-zinc-300 font-mono">{new Date(ex.lastDone).toLocaleDateString('nl-NL')}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-black/40 rounded-xl p-2 border border-white/5">
                <p className="text-[7px] text-zinc-600 font-black uppercase tracking-tighter">Max</p>
                <p className="text-sm font-black text-white">{ex.allTimeMax}kg</p>
              </div>
              <div className="bg-black/40 rounded-xl p-2 border border-white/5">
                <p className="text-[7px] text-zinc-600 font-black uppercase tracking-tighter">Sessies</p>
                <p className="text-sm font-black text-white">{ex.timesPerformed}</p>
              </div>
              <div className="bg-black/40 rounded-xl p-2 border border-white/5">
                <p className="text-[7px] text-zinc-600 font-black uppercase tracking-tighter">Totaal Volume</p>
                <p className="text-sm font-black text-blue-500">{Math.round(ex.totalVolume/1000)}k</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-10 opacity-30 text-xs italic">Geen oefeningen gevonden.</div>
      )}
    </div>
  )
}