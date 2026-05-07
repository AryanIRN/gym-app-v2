'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import ProgressChart from './ProgressChart'
import OneRepMaxCalculator from './OneRepMaxCalculator'

interface CodexEntry {
  naam: string
  categorie: string
  spiergroep: string | null
  uitleg: string | null
  tips: string | null
  totalVolume: number
  allTimeMax: number
  timesPerformed: number
  lastDone: string | null
  history: { date: string; value: number }[]
}

export default function ExerciseCodex({ currentUser, initialExerciseName, onBack }: { currentUser: string, initialExerciseName?: string | null, onBack?: () => void }) {
  const [exercises, setExercises] = useState<CodexEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedExercise, setSelectedExercise] = useState<CodexEntry | null>(null)
  const [showCalculator, setShowCalculator] = useState(false)

  useEffect(() => {
    const fetchData = async () => {
      const { data: dbExercises } = await supabase.from('oefeningen').select('*').order('naam')
      const { data: logs } = await supabase
        .from('logs')
        .select('oefening_naam, datum, sets_data')
        .eq('username', currentUser)
        .order('datum', { ascending: true })

      if (dbExercises) {
        const codexMap: { [key: string]: CodexEntry } = {}

        dbExercises.forEach((dbEx: any) => {
          codexMap[dbEx.naam] = {
            naam: dbEx.naam,
            categorie: dbEx.categorie || 'Overig',
            spiergroep: dbEx.spiergroep || null,
            uitleg: dbEx.uitleg || null,
            tips: dbEx.tips || null,
            totalVolume: 0,
            allTimeMax: 0,
            timesPerformed: 0,
            lastDone: null,
            history: []
          }
        })

        if (logs) {
          logs.forEach(log => {
            if (!codexMap[log.oefening_naam]) {
              codexMap[log.oefening_naam] = {
                naam: log.oefening_naam, categorie: 'Custom', spiergroep: null,
                uitleg: null, tips: null,
                totalVolume: 0, allTimeMax: 0, timesPerformed: 0,
                lastDone: null, history: []
              }
            }

            const entry = codexMap[log.oefening_naam]
            entry.timesPerformed += 1
            entry.lastDone = log.datum

            let sessionMaxWeight = 0

            if (Array.isArray(log.sets_data)) {
              log.sets_data.forEach((s: any) => {
                const w = parseFloat(s.gewicht) || 0
                const r = parseFloat(s.reps) || 0
                if (s.type !== 'warmup' && w > 0 && r > 0) {
                  entry.totalVolume += (w * r)
                  if (w > entry.allTimeMax) entry.allTimeMax = w
                  if (w > sessionMaxWeight) sessionMaxWeight = w
                }
              })
            }

            if (sessionMaxWeight > 0) {
              entry.history.push({ date: log.datum, value: sessionMaxWeight })
            }
          })
        }
        setExercises(Object.values(codexMap).sort((a, b) => a.naam.localeCompare(b.naam)))
      }
      setLoading(false)
    }
    fetchData()
  }, [currentUser])

  useEffect(() => {
    if (initialExerciseName && exercises.length > 0) {
      const target = exercises.find(ex => ex.naam === initialExerciseName)
      if (target) { setSelectedExercise(target); setShowCalculator(false) }
    }
  }, [initialExerciseName, exercises])

  const filtered = exercises.filter(ex =>
    ex.naam.toLowerCase().includes(search.toLowerCase()) ||
    ex.categorie.toLowerCase().includes(search.toLowerCase()) ||
    (ex.spiergroep && ex.spiergroep.toLowerCase().includes(search.toLowerCase()))
  )

  if (selectedExercise) {
    return (
      <div className="space-y-4 pb-10">
        <button
          onClick={() => { setSelectedExercise(null); setShowCalculator(false); if (onBack) onBack(); }}
          className="flex items-center gap-1.5 text-sm text-neutral-500 hover:text-white transition-colors"
        >
          ← Codex
        </button>

        {showCalculator ? (
          <OneRepMaxCalculator
            initialWeight={selectedExercise.allTimeMax}
            onClose={() => setShowCalculator(false)}
          />
        ) : (
          <div className="space-y-4">
            {/* Header */}
            <div className="flex justify-between items-start">
              <div>
                <div className="flex gap-2 mb-2">
                  <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-xs text-neutral-400">
                    {selectedExercise.categorie}
                  </span>
                  {selectedExercise.spiergroep && (
                    <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-xs text-neutral-400">
                      {selectedExercise.spiergroep}
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-bold text-white">{selectedExercise.naam}</h2>
              </div>
              <button
                onClick={() => setShowCalculator(true)}
                className="w-9 h-9 flex items-center justify-center bg-neutral-900 border border-white/10 hover:border-white/20 rounded-xl transition-all"
                title="1RM Calculator"
              >
                🔮
              </button>
            </div>

            {/* Chart */}
            <div className={`${THEME.surface} ${THEME.card}`}>
              <p className="text-xs text-neutral-500 mb-3">Progressie</p>
              <ProgressChart data={selectedExercise.history} weightPR={selectedExercise.allTimeMax} />
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-neutral-900/50 border border-white/[0.06] rounded-xl p-3 text-center">
                <p className="text-[10px] text-neutral-600 mb-1">Record</p>
                <p className="text-lg font-bold text-white">{selectedExercise.allTimeMax}<span className="text-xs text-neutral-600 ml-0.5">kg</span></p>
              </div>
              <div className="bg-neutral-900/50 border border-white/[0.06] rounded-xl p-3 text-center">
                <p className="text-[10px] text-neutral-600 mb-1">Tonnage</p>
                <p className="text-lg font-bold text-primary">{(selectedExercise.totalVolume / 1000).toFixed(1)}<span className="text-xs text-neutral-600 ml-0.5">T</span></p>
              </div>
              <div className="bg-neutral-900/50 border border-white/[0.06] rounded-xl p-3 text-center">
                <p className="text-[10px] text-neutral-600 mb-1">Sessies</p>
                <p className="text-lg font-bold text-white">{selectedExercise.timesPerformed}</p>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-3">
              {selectedExercise.uitleg && (
                <div className="bg-neutral-900/50 border border-white/[0.06] rounded-xl p-4">
                  <p className="text-xs text-neutral-500 mb-2">Uitvoering</p>
                  <p className="text-sm text-neutral-300 leading-relaxed whitespace-pre-line">{selectedExercise.uitleg}</p>
                </div>
              )}
              {selectedExercise.tips && (
                <div className="bg-amber-500/5 border border-amber-500/10 rounded-xl p-4">
                  <p className="text-xs text-amber-500/70 mb-2">Tips</p>
                  <p className="text-sm text-neutral-300 leading-relaxed">{selectedExercise.tips}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-6 h-6 border-2 border-white/10 border-t-white/40 rounded-full animate-spin" />
    </div>
  )

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-white">Codex</h2>
        <p className="text-sm text-neutral-500 mt-0.5">{exercises.length} oefeningen</p>
      </div>

      <input
        type="text"
        placeholder="Zoeken..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className={THEME.input}
      />

      <div className="space-y-2">
        {filtered.map((ex, i) => (
          <button
            key={i}
            onClick={() => { setSelectedExercise(ex); setShowCalculator(false); }}
            className="w-full flex items-center justify-between p-4 bg-neutral-900/50 border border-white/[0.06] rounded-xl text-left hover:bg-neutral-900 hover:border-white/10 transition-all active:scale-[0.99]"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">{ex.naam}</p>
              <p className="text-xs text-neutral-600 mt-0.5">
                {ex.categorie}{ex.spiergroep ? ` · ${ex.spiergroep}` : ''}
              </p>
            </div>
            {ex.allTimeMax > 0 && (
              <span className="text-sm font-semibold text-neutral-400 shrink-0 ml-4 font-mono">
                {ex.allTimeMax}kg
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
