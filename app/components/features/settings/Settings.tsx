'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { Dumbbell, Palette, ChevronDown, Loader2, Target, CalendarClock, Paintbrush, Sun, Moon, X, Timer } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import PageHeader from '@/app/components/ui/PageHeader'

interface SettingsProps {
  weeklyGoal: number;
  onGoalChange: (val: number) => void;
  currentUser: string;
  triggerRefresh?: () => void;
}

// Color = primary/accent only (independent of light/dark mode)
const COLORS = [
  { id: 'inkwash', name: 'Mono',     swatch: '#a1a1aa' },
  { id: 'titan',   name: 'Blauw',    swatch: '#2563eb' },
  { id: 'ares',    name: 'Rood',     swatch: '#dc2626' },
  { id: 'hulk',    name: 'Groen',    swatch: '#16a34a' },
  { id: 'solar',   name: 'Oranje',   swatch: '#f97316' },
  { id: 'neon',    name: 'Cyaan',    swatch: '#06b6d4' },
  { id: 'venom',   name: 'Paars',    swatch: '#7c3aed' },
  { id: 'miami',   name: 'Roze',     swatch: '#db2777' },
  { id: 'custom',  name: 'Custom',   swatch: 'gradient' },
]

const DAYS = [
  { id: 1, name: 'Maandag' },
  { id: 2, name: 'Dinsdag' },
  { id: 3, name: 'Woensdag' },
  { id: 4, name: 'Donderdag' },
  { id: 5, name: 'Vrijdag' },
  { id: 6, name: 'Zaterdag' },
  { id: 7, name: 'Zondag' },
]

export default function Settings({ weeklyGoal, onGoalChange, currentUser, triggerRefresh }: SettingsProps) {
  const [activeTab, setActiveTab] = useState<'training' | 'app'>('training')
  const [currentTheme, setCurrentTheme] = useState('titan')
  const [currentMode, setCurrentMode] = useState<'light' | 'dark'>('dark')
  const [customColor, setCustomColor] = useState('#2563eb')

  // Blueprint State
  const [templates, setTemplates] = useState<any[]>([])
  const [blueprint, setBlueprint] = useState<any[]>([])
  const [loadingBlueprint, setLoadingBlueprint] = useState(true)
  const [savingDays, setSavingDays] = useState<Set<number>>(new Set())
  const [expandedDay, setExpandedDay] = useState<number | null>(null)
  const [restSeconds, setRestSeconds] = useState<number>(0)

  useEffect(() => {
    const saved = localStorage.getItem('titan_theme') || 'titan'
    const savedMode = (localStorage.getItem('titan_mode') as 'light' | 'dark') || 'dark'
    const savedCustom = localStorage.getItem('titan_custom_color') || '#2563eb'

    setCurrentTheme(saved)
    setCurrentMode(savedMode)
    setCustomColor(savedCustom)
    document.documentElement.setAttribute('data-theme', saved)
    document.documentElement.setAttribute('data-mode', savedMode)

    if (saved === 'custom') {
      applyCustomColor(savedCustom)
    }

    const savedRest = parseInt(localStorage.getItem('titan_rest_seconds') || '0', 10)
    setRestSeconds(isNaN(savedRest) ? 0 : savedRest)
  }, [])

  const updateRestSeconds = (val: number) => {
    setRestSeconds(val)
    localStorage.setItem('titan_rest_seconds', String(val))
  }

  const changeMode = (mode: 'light' | 'dark') => {
    setCurrentMode(mode)
    localStorage.setItem('titan_mode', mode)
    document.documentElement.setAttribute('data-mode', mode)
  }

  const applyCustomColor = (color: string) => {
    document.documentElement.style.setProperty('--primary', color)
    document.documentElement.style.setProperty('--accent', color) // Voor nu hetzelfde
  }

  useEffect(() => {
    const fetchBlueprintData = async () => {
      if (!currentUser) return
      setLoadingBlueprint(true)

      // Haal templates op
      const { data: t } = await supabase.from('templates').select('*').eq('username', currentUser).order('naam')
      if (t) setTemplates(t)

      // Haal het wekelijkse schema op
      const { data: b } = await supabase.from('recurring_schedule').select('*').eq('username', currentUser)
      // Normaliseer template_id altijd naar String zodat vergelijkingen altijd werken
      if (b) setBlueprint(b.map(r => ({ ...r, template_id: String(r.template_id) })))

      setLoadingBlueprint(false)
    }
    fetchBlueprintData()
  }, [currentUser])

  const changeTheme = (themeId: string) => {
    setCurrentTheme(themeId)
    localStorage.setItem('titan_theme', themeId)
    document.documentElement.setAttribute('data-theme', themeId)
    
    if (themeId === 'custom') {
      applyCustomColor(customColor)
    } else {
      // Reset inline styles if switching back to a preset
      document.documentElement.style.removeProperty('--primary')
      document.documentElement.style.removeProperty('--accent')
    }
  }

  const handleCustomColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newColor = e.target.value
    setCustomColor(newColor)
    localStorage.setItem('titan_custom_color', newColor)
    if (currentTheme === 'custom') {
      applyCustomColor(newColor)
    }
  }

  const updateGoal = async (val: number) => {
    onGoalChange(val)
    if (currentUser) {
      await supabase
        .from('user_bio')
        .update({ weekly_goal: val })
        .eq('username', currentUser)
    }
  }

  const setBlueprintDay = async (dayOfWeek: number, templateId: string) => {
    setSavingDays(prev => new Set(prev).add(dayOfWeek))

    // Snapshot voor rollback
    const previousBlueprint = blueprint

    // Optimistische update
    const otherDays = blueprint.filter(b => b.day_of_week !== dayOfWeek)
    const newBlueprint = templateId !== 'rest'
      ? [...otherDays, { username: currentUser, day_of_week: dayOfWeek, template_id: String(templateId) }]
      : otherDays
    setBlueprint(newBlueprint)

    try {
      const { error: deleteError } = await supabase
        .from('recurring_schedule')
        .delete()
        .eq('username', currentUser)
        .eq('day_of_week', dayOfWeek)

      if (deleteError) throw deleteError

      if (templateId !== 'rest') {
        const { error: insertError } = await supabase.from('recurring_schedule').insert({
          username: currentUser,
          day_of_week: dayOfWeek,
          template_id: templateId
        })
        if (insertError) throw insertError
      }

      if (triggerRefresh) triggerRefresh()
    } catch (err) {
      console.error("Fout bij opslaan blueprint:", err)
      setBlueprint(previousBlueprint) // rollback
    } finally {
      setSavingDays(prev => { const next = new Set(prev); next.delete(dayOfWeek); return next })
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20 px-2">
      <div className="mt-4">
        <PageHeader
          title="Control"
          accent="Center"
          subtitle="Systeem Configuratie"
          highlight={currentUser}
        />
      </div>

      {/* TABS NAVIGATION */}
      <div className="flex p-1 bg-neutral-900/80 rounded-2xl border border-white/5 backdrop-blur-md">
        <button
          onClick={() => setActiveTab('training')}
          className={`flex-1 py-3 text-[9px] font-black uppercase tracking-widest rounded-xl transition-all duration-300 flex items-center justify-center gap-2 ${activeTab === 'training'
            ? 'bg-primary text-white shadow-lg shadow-primary/20'
            : 'text-neutral-500 hover:text-neutral-300'
            }`}
        >
          <Dumbbell size={14} /> Training
        </button>
        <button
          onClick={() => setActiveTab('app')}
          className={`flex-1 py-3 text-[9px] font-black uppercase tracking-widest rounded-xl transition-all duration-300 flex items-center justify-center gap-2 ${activeTab === 'app'
            ? 'bg-white text-black shadow-lg'
            : 'text-neutral-500 hover:text-neutral-300'
            }`}
        >
          <Palette size={14} /> App
        </button>
      </div>

      {/* --- TRAINING TAB --- */}
      {activeTab === 'training' && (
        <div className="space-y-6 animate-in slide-in-from-left-4 duration-300">
          {/* WEEKLY GOAL */}
          <div className={`${THEME.surface} ${THEME.card} p-6`}>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <Target size={16} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white uppercase tracking-tight">Week Doel</h4>
                <p className="text-[9px] text-neutral-500 uppercase font-bold tracking-widest">Sessies per week</p>
              </div>
            </div>

            <div className="bg-black/20 py-4 rounded-xl border border-white/5">
              <div className="flex gap-3 overflow-x-auto px-4 no-scrollbar snap-x">
                {[1, 2, 3, 4, 5, 6, 7].map((num) => (
                  <button
                    key={num}
                    onClick={() => updateGoal(num)}
                    className={`flex-shrink-0 w-12 h-12 rounded-xl font-mono font-black transition-all snap-center flex items-center justify-center text-lg ${weeklyGoal === num
                      ? 'bg-primary text-white shadow-[0_0_15px_rgba(var(--primary),0.4)] scale-105'
                      : 'bg-neutral-800 border border-white/5 text-neutral-500 hover:bg-neutral-700'
                      }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* REST TIMER */}
          <div className={`${THEME.surface} ${THEME.card} p-6`}>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                <Timer size={16} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white uppercase tracking-tight">Rust tussen oefeningen</h4>
                <p className="text-[9px] text-neutral-500 uppercase font-bold tracking-widest">Auto-start in geleide sessie</p>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              {[
                { val: 0, label: 'Uit' },
                { val: 60, label: '60s' },
                { val: 90, label: '90s' },
                { val: 120, label: '2m' },
                { val: 180, label: '3m' },
                { val: 240, label: '4m' },
              ].map(opt => (
                <button
                  key={opt.val}
                  onClick={() => updateRestSeconds(opt.val)}
                  className={`px-4 py-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${restSeconds === opt.val ? 'bg-primary text-white shadow-[0_0_15px_rgba(var(--primary),0.3)]' : 'bg-neutral-800 border border-white/5 text-neutral-500 hover:bg-neutral-700'}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {restSeconds > 0 && (
              <p className="text-[9px] text-neutral-600 uppercase tracking-widest mt-3">
                Na "Volgende →" start de timer automatisch met {restSeconds}s
              </p>
            )}
          </div>

          {/* WEKELIJKSE BLUEPRINT */}
          <div className={`${THEME.surface} ${THEME.card} p-6`}>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500">
                <CalendarClock size={16} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white uppercase tracking-tight">Wekelijkse Blueprint</h4>
                <p className="text-[9px] text-neutral-500 uppercase font-bold tracking-widest">Je standaard schema</p>
              </div>
            </div>

            {loadingBlueprint ? (
              <div className="py-8 flex flex-col items-center gap-2">
                <Loader2 className="animate-spin text-primary" size={20} />
                <span className="text-[8px] text-neutral-500 uppercase tracking-widest">Laden...</span>
              </div>
            ) : (
              <div className="space-y-2">
                {DAYS.map(day => {
                  const assignment = blueprint.find(b => b.day_of_week === day.id);
                  const assignedTemplate = assignment ? templates.find(t => String(t.id) === String(assignment.template_id)) : null
                  const isSaving = savingDays.has(day.id);
                  const isExpanded = expandedDay === day.id

                  const pick = async (val: string) => {
                    setExpandedDay(null)
                    await setBlueprintDay(day.id, val)
                  }

                  return (
                    <div key={day.id} className="rounded-xl bg-black/40 border border-white/5 overflow-hidden">
                      <button
                        onClick={() => setExpandedDay(isExpanded ? null : day.id)}
                        disabled={isSaving}
                        className="w-full flex items-center justify-between p-3 gap-3 hover:bg-white/[0.02] transition-colors"
                      >
                        <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest w-20 text-left">
                          {day.name}
                        </span>
                        <div className="flex-1 text-left min-w-0">
                          {assignedTemplate ? (
                            <span className="text-[11px] font-bold text-white uppercase tracking-tight truncate">{assignedTemplate.naam}</span>
                          ) : (
                            <span className="text-[10px] font-bold text-neutral-600 uppercase tracking-widest italic">Rustdag</span>
                          )}
                        </div>
                        <div className="text-neutral-500 shrink-0">
                          {isSaving ? <Loader2 size={12} className="animate-spin" /> : <ChevronDown size={14} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />}
                        </div>
                      </button>

                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden border-t border-white/5"
                          >
                            <div className="p-2 flex flex-wrap gap-1.5">
                              <button
                                onClick={() => pick('rest')}
                                className={`px-3 py-2 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${!assignment ? 'bg-neutral-700 text-white' : 'bg-white/5 text-neutral-500 hover:text-neutral-300'}`}
                              >
                                <X size={10} /> Rustdag
                              </button>
                              {templates.map(t => {
                                const isActive = assignment && String(assignment.template_id) === String(t.id)
                                return (
                                  <button
                                    key={t.id}
                                    onClick={() => pick(String(t.id))}
                                    className={`px-3 py-2 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${isActive ? 'bg-primary text-white' : 'bg-white/5 text-neutral-400 hover:text-white hover:bg-white/10'}`}
                                  >
                                    {t.naam}
                                  </button>
                                )
                              })}
                              {templates.length === 0 && (
                                <p className="text-[9px] text-neutral-600 uppercase tracking-widest italic px-2 py-2">Geen schema's — maak er eerst eentje</p>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- APP TAB (MODE + COLOR) --- */}
      {activeTab === 'app' && (
        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
          {/* MODE — Light / Dark */}
          <div className={`${THEME.surface} ${THEME.card} p-6`}>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500">
                {currentMode === 'light' ? <Sun size={16} /> : <Moon size={16} />}
              </div>
              <div>
                <h4 className="text-sm font-bold text-white uppercase tracking-tight">Modus</h4>
                <p className="text-[9px] text-neutral-500 uppercase font-bold tracking-widest">Licht of donker</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => changeMode('light')}
                className={`p-4 rounded-xl border transition-all flex items-center gap-3 ${currentMode === 'light'
                  ? 'bg-white text-black border-white shadow-lg'
                  : 'bg-neutral-900/50 border-white/5 text-neutral-500 hover:bg-neutral-800'
                }`}
              >
                <Sun size={18} />
                <span className="text-xs font-black uppercase tracking-wider">Licht</span>
              </button>
              <button
                onClick={() => changeMode('dark')}
                className={`p-4 rounded-xl border transition-all flex items-center gap-3 ${currentMode === 'dark'
                  ? 'bg-black text-white border-white/20 shadow-lg'
                  : 'bg-neutral-900/50 border-white/5 text-neutral-500 hover:bg-neutral-800'
                }`}
              >
                <Moon size={18} />
                <span className="text-xs font-black uppercase tracking-wider">Donker</span>
              </button>
            </div>
          </div>

          {/* COLOR */}
          <div className={`${THEME.surface} ${THEME.card} p-6`}>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-lg bg-pink-500/10 flex items-center justify-center text-pink-500">
                <Paintbrush size={16} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white uppercase tracking-tight">Accent Kleur</h4>
                <p className="text-[9px] text-neutral-500 uppercase font-bold tracking-widest">Kies je tint</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {COLORS.map((c) => {
                const isActive = currentTheme === c.id
                const isCustom = c.id === 'custom'
                return (
                  <div key={c.id} className="relative">
                    <button
                      onClick={() => changeTheme(c.id)}
                      className={`w-full p-3 rounded-xl border transition-all flex flex-col items-center gap-2 ${isActive
                        ? 'bg-primary/20 border-primary shadow-lg shadow-primary/10'
                        : 'bg-neutral-900/50 border-white/5 hover:bg-neutral-800'
                      }`}
                    >
                      <div
                        className="w-7 h-7 rounded-full shadow-md border border-white/10 relative overflow-hidden"
                        style={isCustom
                          ? { background: customColor }
                          : { background: c.swatch }}
                      >
                        {isCustom && (
                          <input
                            type="color"
                            value={customColor}
                            onChange={handleCustomColorChange}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                        )}
                      </div>
                      <span className="text-[9px] font-black uppercase tracking-wider">{c.name}</span>
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}