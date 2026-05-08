'use client'
import { useEffect, useState } from 'react'
import { Heart, Footprints, Flame, Moon, Activity, Scale, RefreshCw, Settings as SettingsIcon, ShieldCheck } from 'lucide-react'
import { useHealthData, type TodayHealthStats } from '@/app/hooks/useHealthData'
import type { Workout } from '@capgo/capacitor-health'
import PageHeader from '@/app/components/ui/PageHeader'
import { Skeleton } from '@/app/components/ui/Skeleton'

function fmtDuration(secs: number): string {
  const m = Math.round(secs / 60)
  if (m < 60) return `${m}m`
  return `${Math.floor(m / 60)}u ${m % 60}m`
}
function fmtSleep(min: number): string {
  if (min <= 0) return '—'
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}u ${m}m`
}
function relTime(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000
  if (diff < 3600) return `${Math.round(diff / 60)} min geleden`
  if (diff < 86400) return `${Math.round(diff / 3600)} u geleden`
  const days = Math.round(diff / 86400)
  return `${days}d geleden`
}

export default function HealthHub() {
  const health = useHealthData()
  const [stats, setStats] = useState<TodayHealthStats | null>(null)
  const [workouts, setWorkouts] = useState<Workout[]>([])
  const [refreshing, setRefreshing] = useState(false)

  const loadAll = async () => {
    setRefreshing(true)
    const [s, w] = await Promise.all([health.fetchTodayStats(), health.fetchRecentWorkouts(7)])
    if (s) setStats(s)
    setWorkouts(w)
    setRefreshing(false)
  }

  useEffect(() => { if (health.authorized) loadAll() /* eslint-disable-next-line */ }, [health.authorized])

  const handleConnect = async () => {
    const ok = await health.requestAuth()
    if (ok) loadAll()
  }

  // --- 1. NOT AVAILABLE (web / non-native) -------------------------------
  if (!health.loading && !health.available) {
    return (
      <div className="space-y-6 pb-20">
        <PageHeader title="Health" accent="Connect" subtitle="Samsung Health · Google Fit · Garmin" />
        <div className="bg-neutral-900/50 border border-amber-500/20 rounded-2xl p-6 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-2xl">📱</div>
          <h3 className="text-base font-black text-white uppercase tracking-wider">Alleen Android-app</h3>
          <p className="text-xs text-neutral-500 leading-relaxed">
            Health Connect is een Android-API. Open TITAN in de geïnstalleerde Android-app om verbinding te maken met Samsung Health, Google Fit, Garmin Connect en andere health-apps.
          </p>
          {health.error && (
            <p className="text-[10px] text-red-400 mt-2 font-mono">{health.error}</p>
          )}
        </div>
      </div>
    )
  }

  // --- 2. NOT AUTHORIZED -------------------------------------------------
  if (!health.loading && health.available && !health.authorized) {
    return (
      <div className="space-y-6 pb-20">
        <PageHeader title="Health" accent="Connect" subtitle="Samsung Health · Google Fit · Garmin" />
        <div className="bg-neutral-900/50 border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-wider">Verbind Health Connect</h3>
              <p className="text-[10px] text-neutral-500 mt-0.5">Eenmalige toestemming</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-neutral-400 leading-relaxed">
              Geef TITAN toegang tot je gezondheidsdata. Samsung Health, Google Fit en je smartwatch synchroniseren automatisch met Health Connect — één toestemming, alle data.
            </p>
            <ul className="text-[11px] text-neutral-500 space-y-1 mt-3">
              <PermLine label="Stappen, calorieën, afstand" />
              <PermLine label="Hartslag (gemiddeld + rust)" />
              <PermLine label="Slaap" />
              <PermLine label="Workouts uit andere apps" />
              <PermLine label="Gewicht & vetpercentage" />
            </ul>
          </div>

          <button
            type="button"
            onClick={handleConnect}
            disabled={health.loading}
            className="w-full py-4 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-widest active:scale-95 transition-all disabled:opacity-50 shadow-lg shadow-primary/20"
          >
            {health.loading ? 'Verbinden…' : 'Toegang Geven'}
          </button>
          {health.error && <p className="text-[10px] text-red-400 font-mono text-center">{health.error}</p>}
        </div>
      </div>
    )
  }

  // --- 3. LOADING --------------------------------------------------------
  if (health.loading) {
    return (
      <div className="space-y-6 pb-20">
        <PageHeader title="Health" accent="Connect" subtitle="Verbinding controleren..." />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    )
  }

  // --- 4. AUTHORIZED — show data ----------------------------------------
  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-start justify-between">
        <PageHeader title="Health" accent="Connect" subtitle="Vandaag in cijfers" />
        <div className="flex gap-1 mt-2">
          <button
            type="button"
            onClick={loadAll}
            disabled={refreshing}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 text-neutral-400 hover:text-white flex items-center justify-center active:scale-95 transition-all disabled:opacity-50"
            title="Vernieuwen"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          </button>
          <button
            type="button"
            onClick={health.openSettings}
            className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 text-neutral-400 hover:text-white flex items-center justify-center active:scale-95 transition-all"
            title="Health Connect instellingen"
          >
            <SettingsIcon size={14} />
          </button>
        </div>
      </div>

      {/* TODAY STATS */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          icon={<Footprints size={16} />}
          label="Stappen"
          value={stats ? stats.steps.toLocaleString('nl-NL') : null}
          unit=""
          accent="text-blue-400"
        />
        <StatCard
          icon={<Flame size={16} />}
          label="Calorieën"
          value={stats ? `${stats.caloriesKcal}` : null}
          unit="kcal"
          accent="text-orange-400"
        />
        <StatCard
          icon={<Heart size={16} />}
          label="Hartslag gem."
          value={stats?.avgHeartRate ? `${stats.avgHeartRate}` : '—'}
          unit="bpm"
          accent="text-red-400"
        />
        <StatCard
          icon={<Activity size={16} />}
          label="Rust hartslag"
          value={stats?.restingHeartRate ? `${stats.restingHeartRate}` : '—'}
          unit="bpm"
          accent="text-pink-400"
        />
        <StatCard
          icon={<Moon size={16} />}
          label="Slaap"
          value={stats ? fmtSleep(stats.sleepMinutes) : null}
          unit=""
          accent="text-indigo-400"
        />
        <StatCard
          icon={<Scale size={16} />}
          label="Gewicht"
          value={stats?.weightKg ? `${stats.weightKg}` : '—'}
          unit="kg"
          accent="text-emerald-400"
        />
      </div>

      {/* RECENT WORKOUTS */}
      <div className="bg-neutral-900/50 border border-white/[0.06] rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Activity size={12} className="text-primary" />
          <h3 className="text-[9px] font-black text-neutral-500 uppercase tracking-[0.2em]">Workouts (7 dagen)</h3>
        </div>
        {workouts.length === 0 ? (
          <p className="text-[11px] text-neutral-600 text-center py-4 italic">
            Geen externe workouts gevonden in Health Connect
          </p>
        ) : (
          <ul className="space-y-2">
            {workouts.slice(0, 10).map((w, i) => (
              <li key={i} className="flex items-center justify-between p-3 rounded-xl bg-black/30 border border-white/5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white truncate">{prettyType(w.workoutType)}</p>
                  <p className="text-[10px] text-neutral-500 mt-0.5 truncate">
                    {w.sourceName || 'Onbekende bron'} · {relTime(w.startDate)}
                  </p>
                </div>
                <div className="text-right shrink-0 ml-2">
                  <p className="text-xs font-black text-white">{fmtDuration(w.duration)}</p>
                  {w.totalEnergyBurned ? (
                    <p className="text-[10px] text-orange-400 font-mono">{Math.round(w.totalEnergyBurned)}kcal</p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function StatCard({ icon, label, value, unit, accent }: { icon: React.ReactNode; label: string; value: string | null; unit: string; accent: string }) {
  return (
    <div className="bg-neutral-900/50 border border-white/[0.06] rounded-2xl p-4">
      <div className={`flex items-center gap-1.5 ${accent}`}>
        {icon}
        <p className="text-[9px] font-black text-neutral-500 uppercase tracking-widest">{label}</p>
      </div>
      {value === null ? (
        <Skeleton className="h-7 w-16 mt-2" />
      ) : (
        <p className="text-2xl font-black text-white leading-none mt-2">
          {value}
          {unit && <span className="text-[10px] text-neutral-500 ml-1 font-normal">{unit}</span>}
        </p>
      )}
    </div>
  )
}

function PermLine({ label }: { label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className="w-1 h-1 rounded-full bg-primary shrink-0" />
      <span>{label}</span>
    </li>
  )
}

/** Convert Health Connect workout-type enum to friendly Dutch label. */
function prettyType(t: string): string {
  const map: Record<string, string> = {
    strengthTraining: 'Krachttraining',
    traditionalStrengthTraining: 'Krachttraining',
    functionalStrengthTraining: 'Functional training',
    weightlifting: 'Gewichtheffen',
    running: 'Hardlopen',
    runningTreadmill: 'Loopband',
    walking: 'Wandelen',
    cycling: 'Fietsen',
    swimming: 'Zwemmen',
    yoga: 'Yoga',
    hiit: 'HIIT',
    highIntensityIntervalTraining: 'HIIT',
    crossTraining: 'Cross training',
    rowing: 'Roeien',
    rowingMachine: 'Roeimachine',
    elliptical: 'Crosstrainer',
    stairClimbing: 'Trappenlopen',
    boxing: 'Boksen',
    other: 'Overig',
  }
  return map[t] || t.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase())
}
