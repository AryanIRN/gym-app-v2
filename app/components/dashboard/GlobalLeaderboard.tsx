'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Legend, BarChart, Bar, Cell 
} from 'recharts'

const COLORS = ['var(--primary)', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4'];

type Tab = 'bench' | 'visits'

export default function GlobalLeaderboard() {
  const [activeTab, setActiveTab] = useState<Tab>('bench')
  const [chartData, setChartData] = useState<any[]>([])
  const [barData, setBarData] = useState<any[]>([]) // Nieuw voor staafdiagram
  const [users, setUsers] = useState<string[]>([])
  const [king, setKing] = useState<{name: string, score: number} | null>(null)
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, mins: 0, secs: 0 })
  const [loading, setLoading] = useState(true)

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
            .select('username, datum, sets_data, oefening_naam')
            .ilike('oefening_naam', '%bench%')
            .order('datum', { ascending: true })

        if (logs && logs.length > 0) {
            const userList = Array.from(new Set(logs.map(l => l.username)))
            setUsers(userList)
            const timelineMap: { [key: string]: any } = {}
            let absoluteMax = 0
            let currentKingName = ""

            logs.forEach(log => {
                const date = log.datum
                if (!timelineMap[date]) timelineMap[date] = { date }
                
                let sessionMaxPR = 0
                if (Array.isArray(log.sets_data)) {
                    log.sets_data.forEach((s: any) => {
                        const w = parseFloat(s.gewicht) || 0
                        if (s.type === 'pr' && w > sessionMaxPR) sessionMaxPR = w
                    })
                }

                if (sessionMaxPR > 0) {
                    timelineMap[date][log.username] = sessionMaxPR
                    if (sessionMaxPR > absoluteMax) {
                        absoluteMax = sessionMaxPR
                        currentKingName = log.username
                    }
                }
            })

            if (currentKingName) setKing({ name: currentKingName, score: absoluteMax })
            const sortedData = Object.values(timelineMap).sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime())
            setChartData(sortedData)
        }
      } 
      else {
        const { data: logs } = await supabase.from('logs').select('username, datum').order('datum', { ascending: true })
        if (logs) {
            const userVisits: {[key: string]: Set<string>} = {}
            const runningTotals: {[key: string]: number} = {}

            logs.forEach(log => {
                if (!userVisits[log.username]) {
                    userVisits[log.username] = new Set()
                    runningTotals[log.username] = 0
                }
                if (!userVisits[log.username].has(log.datum)) {
                    userVisits[log.username].add(log.datum)
                    runningTotals[log.username]++
                }
            })

            // Transformeer naar data voor BarChart
            const formattedBarData = Object.entries(runningTotals)
                .map(([name, total]) => ({ name, visits: total }))
                .sort((a, b) => b.visits - a.visits)

            setBarData(formattedBarData)
            if (formattedBarData.length > 0) {
                setKing({ name: formattedBarData[0].name, score: formattedBarData[0].visits })
            }
            setUsers(Object.keys(runningTotals))
        }
      }
      setLoading(false)
    }
    fetchData()
  }, [activeTab])

  return (
    <div className="space-y-6 animate-in fade-in duration-1000 pb-10">
      
      {/* COUNTDOWN */}
      <div className="grid grid-cols-4 gap-2">
        {Object.entries(timeLeft).map(([label, value]) => (
          <div key={label} className="bg-zinc-900/50 border border-white/5 rounded-2xl p-3 text-center">
            <p className="text-xl font-black text-white leading-none">{value}</p>
            <p className="text-[7px] text-zinc-500 font-black uppercase tracking-widest mt-1">{label}</p>
          </div>
        ))}
      </div>

      {/* TAB SELECTOR */}
      <div className="flex bg-zinc-900/50 p-1 rounded-xl border border-white/5 gap-1">
        {[
            { id: 'bench', label: 'PR Attempts Only', icon: '⚡️' },
            { id: 'visits', label: 'Consistency King', icon: '📅' }
        ].map((tab) => (
            <button 
                key={tab.id}
                onClick={() => setActiveTab(tab.id as Tab)}
                className={`flex-1 py-4 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex flex-col items-center gap-1 ${
                    activeTab === tab.id 
                    ? 'bg-primary text-white shadow-lg shadow-primary/20' 
                    : 'text-zinc-500 hover:text-white hover:bg-white/5'
                }`}
            >
                <span className="text-lg">{tab.icon}</span>
                {tab.label}
            </button>
        ))}
      </div>

      {/* THE KING SECTION */}
      {king && (
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-primary to-purple-600 rounded-3xl blur opacity-20 group-hover:opacity-40 transition duration-1000"></div>
          <div className={`relative ${THEME.surface} ${THEME.card} border-primary/30 flex items-center justify-between p-6 rounded-3xl`}>
            <div>
              <p className="text-[10px] font-black text-primary uppercase tracking-[0.2em] mb-1">
                 {activeTab === 'visits' ? 'Meest Consistent' : 'Verified Bench King'}
              </p>
              <h3 className="text-2xl font-black text-white italic tracking-tighter uppercase">{king.name}</h3>
            </div>
            <div className="text-right">
              <span className="text-4xl block mb-1">👑</span>
              <p className="text-xl font-black text-white leading-none">
                  {king.score}
                  <span className="text-xs text-zinc-500 ml-1 italic">{activeTab === 'visits' ? 'BEZOEKEN' : 'KG'}</span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* CHART SECTION */}
      <div className={`${THEME.surface} ${THEME.card} border-white/5 p-4 rounded-3xl`}>
        {loading ? (
            <div className="h-[280px] flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
        ) : (
            <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
                {activeTab === 'bench' ? (
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} opacity={0.2} />
                    <XAxis dataKey="date" stroke="#52525b" tick={{ fontSize: 9, fontWeight: 'bold' }} tickFormatter={(str) => new Date(str).toLocaleDateString('nl-NL', { month: 'short', day: 'numeric' })} tickLine={false} axisLine={false} />
                    <YAxis stroke="#52525b" tick={{ fontSize: 9, fontWeight: 'bold' }} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
                    <Tooltip contentStyle={{ backgroundColor: '#09090b', border: '1px solid var(--primary)', borderRadius: '16px', fontSize: '10px' }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '9px', paddingTop: '20px', textTransform: 'uppercase', fontWeight: '900' }} />
                    {users.map((user, index) => (
                        <Line key={user} type="monotone" dataKey={user} stroke={COLORS[index % COLORS.length]} strokeWidth={4} dot={{ r: 4, fill: COLORS[index % COLORS.length] }} connectNulls animationDuration={1500} />
                    ))}
                  </LineChart>
                ) : (
                  <BarChart data={barData} layout="vertical" margin={{ left: 20, right: 20 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" stroke="#fff" tick={{ fontSize: 10, fontWeight: '900' }} width={80} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{fill: 'transparent'}} contentStyle={{ backgroundColor: '#09090b', border: '1px solid var(--primary)', borderRadius: '12px', fontSize: '10px' }} />
                    <Bar dataKey="visits" radius={[0, 8, 8, 0]} barSize={20}>
                      {barData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={index === 0 ? 'var(--primary)' : '#27272a'} />
                      ))}
                    </Bar>
                  </BarChart>
                )}
            </ResponsiveContainer>
            </div>
        )}
      </div>

      {/* RANKING LIST (Alleen bij bezoeken) */}
      {activeTab === 'visits' && !loading && (
        <div className="space-y-2">
            <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest px-2">Huidige Ranking</p>
            {barData.map((user, index) => (
                <div key={user.name} className="bg-zinc-900/30 border border-white/5 p-4 rounded-2xl flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <span className={`w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-black ${index === 0 ? 'bg-primary text-white' : 'bg-zinc-800 text-zinc-500'}`}>
                            {index + 1}
                        </span>
                        <span className="text-sm font-bold text-zinc-200 uppercase tracking-tight">{user.name}</span>
                    </div>
                    <div className="text-right">
                        <span className="text-sm font-mono font-black text-white">{user.visits}</span>
                        <span className="text-[8px] text-zinc-500 ml-1 uppercase font-bold">Gym Days</span>
                    </div>
                </div>
            ))}
        </div>
      )}
    </div>
  )
}