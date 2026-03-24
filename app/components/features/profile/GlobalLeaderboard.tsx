'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { 
  Trophy, 
  Zap, 
  Calendar, 
  Crown, 
  TrendingUp, 
  Timer,
  ChevronRight
} from 'lucide-react'
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Legend, BarChart, Bar, Cell 
} from 'recharts'

const COLORS = ['#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4'];

type Tab = 'bench' | 'visits'

export default function GlobalLeaderboard() {
  const [activeTab, setActiveTab] = useState<Tab>('bench')
  const [chartData, setChartData] = useState<any[]>([])
  const [ranking, setRanking] = useState<any[]>([]) 
  const [users, setUsers] = useState<string[]>([])
  const [king, setKing] = useState<{name: string, score: number} | null>(null)
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0, secs: 0 })
  const [loading, setLoading] = useState(true)

  // Countdown naar Deadline
  useEffect(() => {
    const target = new Date('2027-01-01T00:00:00')
    const interval = setInterval(() => {
      const now = new Date()
      const diff = target.getTime() - now.getTime()
      if (diff <= 0) return clearInterval(interval)
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        mins: Math.floor((diff / 1000 / 60) % 60),
        secs: Math.floor((diff / 1000) % 60)
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [])

useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      
      if (activeTab === 'bench') {
        const { data: logs } = await supabase
            .from('logs')
            .select('username, datum, sets_data, notitie')
            .ilike('oefening_naam', '%bench%')
            .order('datum', { ascending: true })

        if (logs) {
            const timelineMap: { [date: string]: any } = {}
            const userMaxTracker: { [user: string]: number } = {}
            
            logs.forEach(log => {
                // 1. Check of de sessie niet gefaald is
                const isFailed = log.notitie?.includes('[FAILED]') || log.notitie?.includes('mislukt');
                if (isFailed) return; // Sla deze hele log over

                let sessionPR = 0
                // 2. Zoek alleen naar sets van het type 'pr'
                log.sets_data?.forEach((s: any) => {
                    if (s.type === 'pr') {
                        const w = parseFloat(s.gewicht) || 0
                        if (w > sessionPR) sessionPR = w
                    }
                })

                // 3. Alleen opslaan als er een echte PR poging is gevonden die niet 0 is
                if (sessionPR > 0) {
                    if (!timelineMap[log.datum]) timelineMap[log.datum] = { date: log.datum }
                    
                    // Update dagwaarde (hoogste PR van die dag)
                    if (!timelineMap[log.datum][log.username] || sessionPR > timelineMap[log.datum][log.username]) {
                        timelineMap[log.datum][log.username] = sessionPR
                    }
                    
                    // Update all-time record voor de ranking
                    if (!userMaxTracker[log.username] || sessionPR > userMaxTracker[log.username]) {
                        userMaxTracker[log.username] = sessionPR
                    }
                }
            })

            // Filter users: alleen zij die minimaal 1 succesvolle PR attempt hebben
            const activeUsers = Object.keys(userMaxTracker).sort()
            setUsers(activeUsers)

            // Carry Forward: Trek de PR-lijnen door
            const runningMax: { [user: string]: number } = {}
            const sortedDates = Object.keys(timelineMap).sort()
            
            const finalTimeline = sortedDates.map(date => {
                const entry = { ...timelineMap[date] }
                activeUsers.forEach(user => {
                    if (entry[user]) {
                        runningMax[user] = entry[user]
                    } else if (runningMax[user]) {
                        entry[user] = runningMax[user]
                    }
                })
                return entry
            })

            const sortedRanking = activeUsers
                .map(user => ({ name: user, score: userMaxTracker[user] }))
                .sort((a, b) => b.score - a.score)

            setRanking(sortedRanking)
            if (sortedRanking.length > 0) setKing(sortedRanking[0])
            setChartData(finalTimeline)
        }
      } 
      else {
        // ... (Visits logica blijft hetzelfde)
        const { data: logs } = await supabase.from('logs').select('username, datum').order('datum', { ascending: true })
        if (logs) {
            const userVisits: {[key: string]: Set<string>} = {}
            logs.forEach(log => {
                if (!userVisits[log.username]) userVisits[log.username] = new Set()
                userVisits[log.username].add(log.datum)
            })
            const sortedRanking = Object.entries(userVisits)
                .map(([name, dates]) => ({ name, score: dates.size }))
                .sort((a, b) => b.score - a.score)
            setRanking(sortedRanking)
            if (sortedRanking.length > 0) setKing(sortedRanking[0])
        }
      }
      setLoading(false)
    }
    fetchData()
  }, [activeTab])

  return (
    <div className="space-y-6 animate-in fade-in duration-700 pb-20 max-w-lg mx-auto">
      
      {/* COUNTDOWN */}
      <div className="grid grid-cols-4 gap-2">
        {Object.entries(timeLeft).map(([label, value]) => (
          <div key={label} className="bg-neutral-900/50 border border-white/5 rounded-2xl p-3 text-center">
            <p className="text-xl font-black text-white leading-none">{value}</p>
            <p className="text-[7px] text-neutral-500 font-black uppercase tracking-widest mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* TAB SELECTOR */}
      <div className="flex bg-neutral-900/50 p-1 rounded-2xl border border-white/5">
        <button 
            onClick={() => setActiveTab('bench')}
            className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all flex items-center justify-center gap-2 ${activeTab === 'bench' ? 'bg-primary text-white shadow-lg' : 'text-neutral-500 hover:text-neutral-300'}`}
        >
            <Zap size={14} /> Bench PR
        </button>
        <button 
            onClick={() => setActiveTab('visits')}
            className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase transition-all flex items-center justify-center gap-2 ${activeTab === 'visits' ? 'bg-primary text-white shadow-lg' : 'text-neutral-500 hover:text-neutral-300'}`}
        >
            <Calendar size={14} /> Consistency
        </button>
      </div>

      {/* THE KING SECTION */}
      {king && (
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-primary/50 to-purple-600/50 rounded-[2rem] blur opacity-20 group-hover:opacity-40 transition duration-1000"></div>
          <div className={`relative bg-neutral-900/80 border border-primary/20 flex items-center justify-between p-6 rounded-[2rem] backdrop-blur-sm shadow-2xl`}>
            <div>
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.3em] mb-1 flex items-center gap-2">
                 <Crown size={10} /> {activeTab === 'visits' ? 'Current Consistency King' : 'Titan Bench Leader'}
              </p>
              <h3 className="text-2xl font-black text-white italic tracking-tighter uppercase">{king.name}</h3>
            </div>
            <div className="text-right">
              <p className="text-2xl font-black text-white leading-none">
                  {king.score}
                  <span className="text-[10px] text-neutral-500 ml-1 italic font-bold uppercase">{activeTab === 'visits' ? 'Days' : 'KG'}</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* CHART SECTION */}
      <div className="bg-neutral-900/40 border border-white/5 p-4 rounded-[2rem] relative overflow-hidden">
            <div className="flex items-center gap-2 mb-6 px-2">
                <TrendingUp size={14} className="text-primary" />
                <span className="text-[10px] font-black text-white uppercase tracking-widest">Global Battle Metrics</span>
            </div>
            {loading ? (
                <div className="h-[250px] flex items-center justify-center"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" /></div>
            ) : (
                <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                    {activeTab === 'bench' ? (
                      <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} opacity={0.1} />
                        <XAxis dataKey="date" hide />
                        <YAxis stroke="#52525b" tick={{fontSize: 9, fontWeight: '900'}} axisLine={false} tickLine={false} domain={[0, 'auto']} />
                        <Tooltip contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', borderRadius: '16px', fontSize: '10px', fontWeight: '900' }} />
                        <Legend iconType="circle" wrapperStyle={{ fontSize: '9px', fontWeight: '900', textTransform: 'uppercase', paddingTop: '10px' }} />

{users.map((user, index) => (
    <Line 
        key={user} 
        type="monotone" // <--- Veranderd van "stepAfter" naar "monotone" voor vloeiende lijnen
        dataKey={user} 
        stroke={COLORS[index % COLORS.length]} 
        strokeWidth={4} // Iets dikker gemaakt voor meer 'power'
        dot={{ r: 4, strokeWidth: 2, fill: '#09090b' }} // Stipjes toegevoegd op de echte meetpunten
        activeDot={{ r: 6, strokeWidth: 0 }}
        connectNulls 
        animationDuration={1500}
    />
))}
                      </LineChart>
                    ) : (
                      <BarChart data={ranking} layout="vertical" margin={{ left: 20, right: 20 }}>
                        <XAxis type="number" hide />
                        <YAxis type="category" dataKey="name" stroke="#fff" tick={{ fontSize: 10, fontWeight: '900' }} width={80} axisLine={false} tickLine={false} />
                        <Bar dataKey="score" radius={[0, 8, 8, 0]} barSize={24}>
                          {ranking.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={index === 0 ? 'var(--primary)' : '#27272a'} />
                          ))}
                        </Bar>
                      </BarChart>
                    )}
                </ResponsiveContainer>
                </div>
            )}
      </div>

      {/* RANKING LIST */}
      <div className="space-y-2">
          <div className="flex items-center justify-between px-4 mb-2">
              <p className="text-[9px] font-black text-neutral-600 uppercase tracking-widest">Live Ranking</p>
              <p className="text-[9px] font-black text-neutral-600 uppercase tracking-widest">{activeTab === 'bench' ? 'Peak Performance' : 'Total Discipline'}</p>
          </div>
          {ranking.map((user, index) => (
              <div key={user.name} className="bg-neutral-900/40 border border-white/5 p-4 rounded-2xl flex items-center justify-between group hover:border-white/10 transition-all active:scale-[0.98]">
                  <div className="flex items-center gap-4">
                      <div className={`w-8 h-8 flex items-center justify-center rounded-xl text-[11px] font-black ${index === 0 ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-neutral-800 text-neutral-500'}`}>
                          {index + 1}
                      </div>
                      <span className="text-sm font-black text-neutral-200 uppercase tracking-tight">{user.name}</span>
                  </div>
                  <div className="font-mono font-black text-white flex items-baseline gap-1 bg-black/20 px-3 py-1 rounded-lg border border-white/5">
                      {user.score}
                      <span className="text-[8px] text-neutral-600 uppercase italic font-bold">{activeTab === 'bench' ? 'kg' : 'days'}</span>
                  </div>
              </div>
          ))}
      </div>
    </div>
  )
}