'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Eyebrow } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'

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

// RANG-LOGICA: zelfde drempels/titels, kleuren nu via v2 accent-token.
// glow=true → de top-rang krijgt een gloeiende accent-tekst.
type TitanRank = { threshold: number; title: string; color: string; glow?: boolean }
const TITAN_RANKS: TitanRank[] = [
  { threshold: 0, title: "LICHTGEWICHT 🪶", color: "var(--text-3)" },          // nog niet begonnen
  { threshold: 5000, title: "VERHUISBEDRIJF 📦", color: "var(--text-2)" },     // zwak zichtbaar
  { threshold: 20000, title: "ZWARE MACHINES 🏗️", color: "var(--accent-text)" }, // sterker
  { threshold: 50000, title: "NATUURKRACHT 🌪️", color: "var(--accent)" },     // vol accent
  { threshold: 100000, title: "PLANETEN MOVER 🌍", color: "var(--accent)", glow: true } // gloeiend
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
            log.sets_data.forEach((s: { gewicht?: string | number; reps?: string | number }) => {
              const weight = parseFloat(String(s.gewicht)) || 0
              const reps = parseFloat(String(s.reps)) || 0
              if (weight > 0 && reps > 0) vol += weight * reps
            })
          }
        })
        setTotalVolume(vol)

        // Animate numbers up
        const start = 0;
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
    if (totalVolume === 0) return { name: 'Lucht ☁️', weight: 1, count: 0 }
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
  const emoji = name.match(/[\p{Emoji}‍]+/gu)?.[0] || '🏗️'
  const objectLabel = name.replace(/[\p{Emoji}‍]+/gu, '').trim()
  const pct = Math.min((totalVolume / 100000) * 100, 100)

  if (loading) return <div className="skel" style={{ height: 132 }} />

  return (
    <div className="card anim-up" style={{ overflow: 'hidden' }}>
      {/* RANG-LABEL als eyebrow + groot embleem */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            width: 56, height: 56, flexShrink: 0, borderRadius: 16,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 30, background: 'var(--surface-2)', border: '1px solid var(--line)',
            boxShadow: rank.glow ? '0 0 24px var(--accent-glow)' : undefined,
          }}
        >
          {emoji}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <Eyebrow color={rank.color}>{rank.title}</Eyebrow>

          {/* GROOT SAIRA-GETAL: behoudt de animerende count-up */}
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 4 }}>
            <span
              className="num"
              style={{
                fontSize: 34, lineHeight: 1, color: 'var(--text)',
                textShadow: rank.glow ? '0 0 18px var(--accent-glow)' : undefined,
              }}
            >
              {nl(displayVolume, 0)}
            </span>
            <span className="eyebrow" style={{ color: 'var(--text-3)' }}>kg</span>
          </div>

          {/* VERGELIJKINGS-LIJN */}
          <p className="sub" style={{ marginTop: 6, color: 'var(--text-2)', fontSize: 12.5 }}>
            Dat is gelijk aan{' '}
            <span style={{ color: 'var(--text)', fontWeight: 600 }}>
              <span className="num">{nl(count, 1)}</span>× {objectLabel}
            </span>.
          </p>
        </div>
      </div>

      {/* WEEKELIJKS DOEL · accent-progressbar */}
      <div style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 7 }}>
          <span className="eyebrow" style={{ color: 'var(--text-3)' }}>Verplaatst deze week</span>
          <span className="eyebrow" style={{ color: 'var(--text-3)' }}>
            <span className="num">{Math.round(pct)}</span>%
          </span>
        </div>
        <div className="bar"><i style={{ width: pct + '%' }} /></div>
      </div>
    </div>
  )
}
