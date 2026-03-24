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
  { name: 'Legertanks (Leopard 2) 🎖️', weight: 62000 },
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

// HIER ZIT DE MAGIE: ALLES IS NU 'PRIMARY', MAAR MET VERSCHILLENDE STERKTES
const TITAN_RANKS = [
  { threshold: 0,      title: "FEATHERWEIGHT 🪶",      style: "text-neutral-600" }, // Rank 0 is grijs (nog niet begonnen)
  { threshold: 5000,   title: "MOVING COMPANY 📦",     style: "text-primary/40 font-bold" }, // 40% zichtbaar
  { threshold: 20000,  title: "HEAVY MACHINERY 🏗️",    style: "text-primary/70 font-bold" }, // 70% zichtbaar
  { threshold: 50000,  title: "FORCE OF NATURE 🌪️",    style: "text-primary font-black" },   // 100% zichtbaar
  { threshold: 100000, title: "PLANET MOVER 🌍",       style: "text-primary font-black animate-pulse drop-shadow-[0_0_10px_rgba(var(--primary),0.8)]" } // Glowing
]

export default function MassVisualizer({ currentUser }: { currentUser: string }) {
  const [totalVolume, setTotalVolume] = useState(0)
  const [displayVolume, setDisplayVolume] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchWeeklyVolume = async () => {
      // Bereken de start van de week (Maandag)
      const now = new Date()
      const day = now.getDay()
      const diff = now.getDate() - day + (day === 0 ? -6 : 1)
      const monday = new Date(now.setDate(diff)).toISOString().split('T')[0]

      const { data } = await supabase.from('logs').select('sets_data').eq('username', currentUser).gte('datum', monday)

      if (data) {
        let vol = 0
        data.forEach(log => {
          if (Array.isArray(log.sets_data)) {
            log.sets_data.forEach((s: any) => {
              const weight = parseFloat(s.gewicht) || 0
              const reps = parseFloat(s.reps) || 0
              if (weight > 0 && reps > 0) vol += weight * reps
            })
          }
        })
        setTotalVolume(vol)
        
        // Animate numbers up
        let start = 0;
        const duration = 1000;
        const startTime = performance.now();

        const animate = (currentTime: number) => {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const ease = 1 - Math.pow(1 - progress, 4);
            
            setDisplayVolume(Math.round(start + (vol - start) * ease));

            if (progress < 1) {
                requestAnimationFrame(animate);
            }
        };
        requestAnimationFrame(animate);
      }
      setLoading(false)
    }
    fetchWeeklyVolume()
  }, [currentUser])

  const getComparison = () => {
    if (totalVolume === 0) return { count: 0, name: 'Lucht ☁️', weight: 1 }
    const match = TITAN_OBJECTS.find(obj => (totalVolume / obj.weight) >= 1) 
    const bestObj = match || TITAN_OBJECTS[TITAN_OBJECTS.length - 1]
    const rawCount = totalVolume / bestObj.weight
    const count = rawCount > 10 ? Math.round(rawCount) : parseFloat(rawCount.toFixed(1))
    return { ...bestObj, count }
  }

  const getRank = () => {
    const rank = [...TITAN_RANKS].reverse().find(r => totalVolume >= r.threshold)
    return rank || TITAN_RANKS[0]
  }

  const { name, count } = getComparison()
  const rank = getRank()

  if (loading) return <div className="h-32 bg-neutral-900/50 rounded-xl animate-pulse border border-white/5" />

  return (
    <div className={`${THEME.surface} ${THEME.card} relative overflow-hidden group border-white/5 transition-colors duration-500`}>
      
      {/* BACKGROUND GLOW (Theme based - Subtiel) */}
      <div className="absolute inset-0 opacity-10 pointer-events-none bg-gradient-to-br from-primary/30 via-transparent to-transparent" />

      <div className="flex items-center gap-4 relative z-10">
        {/* ICON BOX */}
        <div className="w-14 h-14 shrink-0 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-center text-3xl shadow-inner group-hover:scale-110 transition-transform duration-300">
           {name.match(/[\p{Emoji}\u200d]+/gu)?.[0] || '🏗️'}
        </div>

        <div className="flex-1 min-w-0">
          {/* RANK TITLE (Hier wordt de Theme Style toegepast) */}
          <div className="flex justify-between items-baseline mb-1">
            <span className={`text-[9px] uppercase tracking-[0.2em] ${rank.style}`}>
              {rank.title}
            </span>
            <span className="text-[9px] font-mono text-neutral-600">WEEKLY LOAD</span>
          </div>

          {/* MAIN TEXT */}
          <p className="text-xs text-neutral-300 leading-relaxed truncate-lines-2">
            <span className="text-primary font-bold capitalize">{currentUser}</span>, je hebt deze week 
            <span className={`font-black ml-1 text-white`}>{displayVolume.toLocaleString()} KG</span> verplaatst.
          </p>
          
          <p className="text-[11px] text-neutral-500 mt-1 italic">
            Dat is gelijk aan <span className="text-white font-bold">{count}x {name.replace(/[\p{Emoji}\u200d]+/gu, '').trim()}</span>.
          </p>
        </div>
      </div>
      
      {/* PROGRESS BAR (Altijd de sterke Primary kleur) */}
      <div className="mt-4 h-1.5 w-full bg-neutral-800/50 rounded-full overflow-hidden border border-white/5">
         <div 
            className="h-full bg-primary shadow-[0_0_10px_rgba(var(--primary),0.5)] transition-all duration-1000 ease-out" 
            style={{ width: `${Math.min((totalVolume / 100000) * 100, 100)}%` }} 
         />
      </div>
    </div>
  )
}