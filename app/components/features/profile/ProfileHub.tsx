'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import {
  Settings as SettingsIcon, BarChart3, BookOpen, Calendar, Trophy,
  Library, Crown, Swords, LogOut
} from 'lucide-react'
import { todayLocal, toLocalDateString } from '@/lib/date'
import PageHeader from '@/app/components/ui/PageHeader'
import { Skeleton } from '@/app/components/ui/Skeleton'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'

interface ProfileHubProps {
  currentUser: string
  setCurrentView: (view: string) => void
  onLogout: () => void
}

interface WeekStats {
  durationMin: number
  volumeKg: number
  reps: number
}

function startOfWeek(d: Date): Date {
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  return new Date(d.getFullYear(), d.getMonth(), diff)
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d); r.setDate(r.getDate() + n); return r
}

export default function ProfileHub({ currentUser, setCurrentView, onLogout }: ProfileHubProps) {
  const [stats, setStats] = useState<WeekStats | null>(null)
  const [loading, setLoading] = useState(true)
  const confirm = useConfirm()

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true)
      const monday = startOfWeek(new Date())
      const sunday = addDays(monday, 6)
      const from = toLocalDateString(monday)
      const to = toLocalDateString(sunday)

      const [{ data: logs }, { data: sessions }] = await Promise.all([
        supabase.from('logs').select('sets_data').eq('username', currentUser).gte('datum', from).lte('datum', to),
        supabase.from('workout_sessions').select('duration_sec').eq('username', currentUser).gte('datum', from).lte('datum', to)
      ])

      let volumeKg = 0
      let reps = 0
      logs?.forEach(log => {
        if (!Array.isArray(log.sets_data)) return
        log.sets_data.forEach((s: any) => {
          if (s.type === 'warmup' || s.type === 'opwarmset') return
          const w = parseFloat(String(s.gewicht)) || 0
          const r = parseFloat(String(s.reps)) || 0
          if (r > 0) reps += r
          volumeKg += w * r
        })
      })

      const totalSec = (sessions || []).reduce((acc: number, s: any) => acc + (s.duration_sec || 0), 0)
      setStats({ durationMin: Math.round(totalSec / 60), volumeKg: Math.round(volumeKg), reps })
      setLoading(false)
    }
    fetchStats()
  }, [currentUser])

  const handleLogout = async () => {
    const ok = await confirm({ title: 'Uitloggen uit TITAN CORE?', confirmLabel: 'Uitloggen', destructive: true })
    if (ok) onLogout()
  }

  return (
    <div className="space-y-6 pb-24">
      {/* Top bar with settings gear */}
      <div className="flex items-center justify-between mt-2">
        <button
          onClick={() => setCurrentView('settings')}
          className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5 border border-white/5 text-neutral-400 hover:text-white hover:bg-white/10 transition-all active:scale-95"
          title="Instellingen"
        >
          <SettingsIcon size={16} />
        </button>
        <button
          onClick={handleLogout}
          className="w-10 h-10 flex items-center justify-center rounded-xl bg-red-500/5 border border-red-500/10 text-red-500/70 hover:text-red-500 hover:bg-red-500/10 transition-all active:scale-95"
          title="Uitloggen"
        >
          <LogOut size={16} />
        </button>
      </div>

      <PageHeader
        title="Atleet"
        accent="Profiel"
        subtitle="Jouw cijfers, jouw geschiedenis"
        highlight={currentUser}
      />

      {/* Quick stats — this week */}
      <div className="grid grid-cols-3 gap-2">
        <QuickStat label="Duur" value={loading ? null : `${stats!.durationMin}`} unit="min" />
        <QuickStat label="Volume" value={loading ? null : `${(stats!.volumeKg / 1000).toFixed(1)}`} unit="t" />
        <QuickStat label="Reps" value={loading ? null : `${stats!.reps}`} unit="" />
      </div>
      <p className="text-[9px] text-neutral-600 text-center -mt-3 uppercase tracking-[0.3em] font-bold">Deze week</p>

      {/* Tile grid */}
      <div className="grid grid-cols-2 gap-3">
        <Tile icon={<BarChart3 size={20} />} label="Statistieken"  desc="Volume & rang"        onClick={() => setCurrentView('profile-stats')} />
        <Tile icon={<Calendar size={20} />}  label="Kalender"      desc="Bezoeken archief"    onClick={() => setCurrentView('profile-calendar')} />
        <Tile icon={<BookOpen size={20} />}  label="Oefeningen"    desc="Codex & progressie"  onClick={() => setCurrentView('profile-codex')} />
        <Tile icon={<Trophy size={20} />}    label="Records"       desc="Hall of Fame"        accent="amber" onClick={() => setCurrentView('profile-prs')} />
        <Tile icon={<Library size={20} />}   label="Schema's"      desc="Templates"           onClick={() => setCurrentView('profile-templates')} />
        <Tile icon={<Crown size={20} />}     label="Leaderboard"   desc="Globale ranglijst"   onClick={() => setCurrentView('profile-leaderboard')} />
      </div>

      {/* Aryan-only War Room shortcut */}
      {currentUser === 'Aryan' && (
        <button
          onClick={() => setCurrentView('road-to-180')}
          className="w-full p-4 rounded-2xl bg-gradient-to-br from-orange-600/10 via-orange-500/5 to-transparent border border-orange-500/30 text-left hover:border-orange-500/50 transition-all active:scale-[0.99] flex items-center gap-3 shadow-[0_0_20px_rgba(249,115,22,0.08)]"
        >
          <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400">
            <Swords size={18} />
          </div>
          <div>
            <p className="text-[10px] font-black text-orange-500/80 uppercase tracking-[0.3em]">War Room</p>
            <p className="text-sm font-black text-white italic">Road to 180kg</p>
          </div>
        </button>
      )}
    </div>
  )
}

function QuickStat({ label, value, unit }: { label: string; value: string | null; unit: string }) {
  return (
    <div className="bg-neutral-900/50 border border-white/[0.06] rounded-xl p-3 text-center">
      <p className="text-[8px] text-neutral-600 uppercase font-bold tracking-widest">{label}</p>
      {value === null ? (
        <Skeleton className="h-7 w-12 mx-auto mt-1" />
      ) : (
        <p className="text-xl font-black text-white leading-none mt-1">
          {value}{unit && <span className="text-[10px] text-neutral-500 ml-0.5 font-normal">{unit}</span>}
        </p>
      )}
    </div>
  )
}

function Tile({
  icon, label, desc, onClick, accent
}: {
  icon: React.ReactNode; label: string; desc: string; onClick: () => void; accent?: 'amber'
}) {
  return (
    <button
      onClick={onClick}
      className={`group p-4 rounded-2xl bg-neutral-900/50 border text-left transition-all active:scale-[0.97] ${
        accent === 'amber'
          ? 'border-amber-500/20 hover:border-amber-500/40 hover:bg-amber-500/5'
          : 'border-white/[0.06] hover:border-white/15 hover:bg-neutral-900'
      }`}
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${
        accent === 'amber' ? 'bg-amber-500/10 text-amber-400' : 'bg-white/5 text-neutral-300'
      }`}>
        {icon}
      </div>
      <p className="text-sm font-bold text-white">{label}</p>
      <p className="text-[10px] text-neutral-600 mt-0.5">{desc}</p>
    </button>
  )
}
