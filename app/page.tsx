'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { getGymAdvice } from './actions'

// Type definitie voor onze logs
interface Log {
  id: string
  created_at: string
  oefening_naam: string
  gewicht: number
  sets: number
  reps: number
}

export default function Home() {
  // Form state
  const [naam, setNaam] = useState('')
  const [gewicht, setGewicht] = useState('')
  const [sets, setSets] = useState('')
  const [reps, setReps] = useState('')
  
  // App state
  const [logs, setLogs] = useState<Log[]>([])
  const [loading, setLoading] = useState(false)
  const [advice, setAdvice] = useState('')
  const [adviceLoading, setAdviceLoading] = useState(false)

  // 1. Haal de logs op uit de database
  const fetchLogs = async () => {
    const { data, error } = await supabase
      .from('logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5)
    
    if (data) setLogs(data)
    if (error) console.error("Fout bij ophalen:", error)
  }

  useEffect(() => {
    fetchLogs()
  }, [])

  // 2. Sla een nieuwe training op
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const { error } = await supabase
      .from('logs')
      .insert([
        { 
          oefening_naam: naam, 
          gewicht: parseFloat(gewicht), 
          sets: parseInt(sets), 
          reps: parseInt(reps) 
        },
      ])

    if (!error) {
      setNaam(''); setGewicht(''); setSets(''); setReps('');
      fetchLogs() // Refresh de lijst
    }
    setLoading(false)
  }

  // 3. Vraag AI om advies op basis van je data
  const handleAIAdvice = async () => {
    setAdviceLoading(true)
    // We maken een zinnetje van je laatste trainingen voor de AI
    const laatsteTrainingen = logs.map(l => `${l.oefening_naam}: ${l.gewicht}kg`).join(', ')
    const prompt = `Dit zijn mijn laatste trainingen: ${laatsteTrainingen}. Geef me op basis hiervan kort, technisch advies voor mijn volgende sessie (focus op progressive overload).`
    
    const res = await getGymAdvice(prompt)
    setAdvice(res)
    setAdviceLoading(false)
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-6 bg-zinc-50 dark:bg-black text-zinc-900 dark:text-zinc-100">
      <div className="w-full max-w-xl">
        <h1 className="text-4xl font-extrabold mb-8 text-center bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">
          Gym AI Tracker 🏋️‍♂️
        </h1>

        {/* Formulier Sectie */}
        <section className="bg-white dark:bg-zinc-900 p-6 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 mb-8">
          <h2 className="text-xl font-bold mb-4">Log je training</h2>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <input 
              type="text" value={naam} onChange={(e) => setNaam(e.target.value)}
              className="w-full p-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 border-none outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Oefening (bijv. Bench Press)" required 
            />
            <div className="grid grid-cols-3 gap-3">
              <input type="number" placeholder="KG" value={gewicht} onChange={(e) => setGewicht(e.target.value)} className="p-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 border-none" required />
              <input type="number" placeholder="Sets" value={sets} onChange={(e) => setSets(e.target.value)} className="p-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 border-none" required />
              <input type="number" placeholder="Reps" value={reps} onChange={(e) => setReps(e.target.value)} className="p-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 border-none" required />
            </div>
            <button 
              type="submit" disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-lg transition-all active:scale-95 disabled:opacity-50"
            >
              {loading ? 'Bezig met opslaan...' : 'Sla Gains op 💪'}
            </button>
          </form>
        </section>

        {/* AI Sectie */}
        <section className="mb-8">
          <button 
            onClick={handleAIAdvice}
            disabled={adviceLoading || logs.length === 0}
            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold py-4 rounded-2xl shadow-lg hover:opacity-90 transition-all disabled:grayscale"
          >
            {adviceLoading ? 'AI Coach analyseert je data...' : 'Genereer AI Advies ✨'}
          </button>
          
          {advice && (
            <div className="mt-4 p-5 bg-purple-50 dark:bg-purple-900/10 border border-purple-200 dark:border-purple-800 rounded-2xl text-sm leading-relaxed animate-in fade-in slide-in-from-top-4 duration-500">
              <strong className="block mb-2 text-purple-700 dark:text-purple-400">AI Coach Advies:</strong>
              {advice}
            </div>
          )}
        </section>

        {/* Geschiedenis Sectie */}
        <section>
          <h2 className="text-xl font-bold mb-4 px-2">Recent gelogd</h2>
          <div className="flex flex-col gap-3">
            {logs.length === 0 && <p className="text-zinc-500 px-2 italic text-sm">Nog geen trainingen gelogd. Tijd voor de gym!</p>}
            {logs.map((log) => (
              <div key={log.id} className="flex justify-between items-center bg-white dark:bg-zinc-900 p-4 rounded-xl border border-zinc-100 dark:border-zinc-800 shadow-sm">
                <div>
                  <p className="font-bold">{log.oefening_naam}</p>
                  <p className="text-xs text-zinc-500">{new Date(log.created_at).toLocaleDateString()}</p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-mono text-blue-500">{log.gewicht}kg</p>
                  <p className="text-zinc-400">{log.sets} x {log.reps}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}