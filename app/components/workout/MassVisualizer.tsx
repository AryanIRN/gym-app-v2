'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'

// DE ULTIEME LIJST MET SPECIFIEKE DINGEN
const TITAN_OBJECTS = [
  { name: 'SpaceX Starships 🚀', weight: 5000000 },
  { name: 'Boeing 747s (volgeladen) ✈️', weight: 440000 },
  { name: 'Blauwe Vinvissen 🐋', weight: 150000 },
  { name: 'Space Shuttles 🛸', weight: 75000 },
  { name: 'Legertanks (Leopard 2)  Tanks 🎖️', weight: 62000 },
  { name: 'Humpback Whales 🐳', weight: 30000 },
  { name: 'F-16 Fighter Jets 🛩️', weight: 12000 },
  { name: 'Afrikaanse Olifanten 🐘', weight: 6000 },
  { name: 'Monster Trucks 🛻', weight: 4500 },
  { name: 'Tesla Cybertrucks 📐', weight: 3000 },
  { name: 'Witte Neushoorns 🦏', weight: 2300 },
  { name: 'Toyota Aygo\'s 🚗', weight: 900 },
  { name: 'Concertvleugels 🎹', weight: 500 },
  { name: 'Amerikaanse Bisons 🐃', weight: 450 },
  { name: 'Verkoopautomaten 🥤', weight: 300 },
  { name: 'Grizzly Beren 🐻', weight: 250 },
  { name: 'Dwayne "The Rock" Johnsons 🗿', weight: 118 },
  { name: 'Wasmachines 🧺', weight: 75 },
  { name: 'Golden Retrievers 🦮', weight: 30 },
  { name: 'Kratten Hertog Jan (24x) 🍺', weight: 15 },
  { name: 'Dikke Huiskatten 🐈', weight: 6 },
  { name: 'Chihuahuas 🐕', weight: 2 },
  { name: 'Big Macs 🍔', weight: 0.22 }
]

const TITAN_RANKS = [
  { threshold: 0, title: "FEATHERWEIGHT 🪶", color: "text-zinc-500" },
  { threshold: 5000, title: "MOVING COMPANY 📦", color: "text-blue-400" },
  { threshold: 20000, title: "HEAVY MACHINERY 🏗️", color: "text-purple-400" },
  { threshold: 50000, title: "FORCE OF NATURE 🌪️", color: "text-amber-500" },
  { threshold: 100000, title: "PLANET MOVER 🌍", color: "text-red-500 animate-pulse" }
]

export default function MassVisualizer({ currentUser }: { currentUser: string }) {
  const [totalVolume, setTotalVolume] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchWeeklyVolume = async () => {
      // Bereken de start van de week (Maandag)
      const now = new Date()
      const day = now.getDay()
      const diff = now.getDate() - day + (day === 0 ? -6 : 1)
      const monday = new Date(now.setDate(diff)).toISOString().split('T')[0]

      // Haal alle logs van deze week op
      const { data } = await supabase
        .from('logs')
        .select('sets_data')
        .eq('username', currentUser)
        .gte('datum', monday)

      if (data) {
        let vol = 0
        data.forEach(log => {
          if (Array.isArray(log.sets_data)) {
            log.sets_data.forEach((s: any) => {
              // Vermenigvuldig gewicht * reps voor volume
              const weight = parseFloat(s.gewicht) || 0
              const reps = parseFloat(s.reps) || 0
              // Check of het geen gekke data is (bijv cardio)
              if (weight > 0 && reps > 0) vol += weight * reps
            })
          }
        })
        setTotalVolume(vol)
      }
      setLoading(false)
    }
    fetchWeeklyVolume()
  }, [currentUser])

  // LOGICA: Zoek het grappigste object
  // We zoeken een object waarbij het aantal (count) tussen de 1 en 100 ligt.
  // Zo krijg je "24 Kratten Bier" in plaats van "0.0003 Vliegtuigen" of "100000 Cavia's".
  const getComparison = () => {
    if (totalVolume === 0) return { count: 0, name: 'Lucht ☁️' }

    // Zoek het eerste object dat een getal >= 1 oplevert
    const match = TITAN_OBJECTS.find(obj => (totalVolume / obj.weight) >= 1) 
    
    // Als we niks vinden (volume is super laag), pakken we het kleinste object (Big Mac)
    const bestObj = match || TITAN_OBJECTS[TITAN_OBJECTS.length - 1]
    
    const rawCount = totalVolume / bestObj.weight
    
    // Afronden: als het > 10 is, geen decimalen. Anders 1 decimaal.
    const count = rawCount > 10 ? Math.round(rawCount) : rawCount.toFixed(1)
    
    return { ...bestObj, count }
  }

  // Bepaal de Rank
  const getRank = () => {
    // Reverse loop om de hoogste threshold te vinden
    const rank = [...TITAN_RANKS].reverse().find(r => totalVolume >= r.threshold)
    return rank || TITAN_RANKS[0]
  }

  const { name, count } = getComparison()
  const rank = getRank()

  if (loading) return <div className="h-24 bg-zinc-900/50 rounded-xl animate-pulse" />

  return (
    <div className={`${THEME.surface} ${THEME.card} relative overflow-hidden group border-white/5`}>
      
      {/* BACKGROUND GRADIENT BASED ON RANK */}
      <div className={`absolute inset-0 opacity-5 pointer-events-none bg-gradient-to-br from-transparent to-current ${rank.color.replace('text-', 'bg-')}`} />

      <div className="flex items-center gap-4 relative z-10">
        {/* ICON BOX */}
        <div className="w-14 h-14 shrink-0 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-center text-3xl shadow-inner">
           {name.split(' ').pop()?.replace(/[^a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]+/g, '') ? name.split(' ').pop() : '🏗️'}
        </div>

        <div className="flex-1 min-w-0">
          {/* RANK TITLE */}
          <div className="flex justify-between items-baseline mb-1">
            <span className={`text-[9px] font-black uppercase tracking-[0.2em] ${rank.color}`}>
              {rank.title}
            </span>
            <span className="text-[9px] font-mono text-zinc-600">WEEKLY LOAD</span>
          </div>

          {/* MAIN TEXT */}
          <p className="text-xs text-zinc-300 leading-relaxed truncate-lines-2">
            <span className="text-white font-bold capitalize">{currentUser}</span>, je hebt deze week 
            <span className={`font-black ml-1 ${rank.color}`}>{totalVolume.toLocaleString()} KG</span> verplaatst.
          </p>
          
          <p className="text-[11px] text-zinc-500 mt-1 italic">
            Dat is gelijk aan <span className="text-white font-bold">{count}x {name}</span>.
          </p>
        </div>
      </div>
      
      {/* PROGRESS BAR (Visual Flair) */}
      <div className="mt-4 h-1 w-full bg-zinc-800 rounded-full overflow-hidden">
         <div 
            className={`h-full ${rank.color.replace('text-', 'bg-')} transition-all duration-1000 ease-out`} 
            style={{ width: `${Math.min((totalVolume / 100000) * 100, 100)}%` }} 
         />
      </div>
    </div>
  )
}