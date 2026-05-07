'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { THEME } from '@/lib/theme'
import { Dumbbell, Palette, ChevronDown, Loader2, Target, CalendarClock, Paintbrush } from 'lucide-react'

interface SettingsProps {
  weeklyGoal: number;
  onGoalChange: (val: number) => void;
  currentUser: string;
  triggerRefresh?: () => void;
}

const THEMES_INTENSE = [
  { id: 'titan', name: 'Titan', color: 'bg-blue-600' },
  { id: 'ares', name: 'Ares', color: 'bg-red-600' },
  { id: 'hulk', name: 'Hulk', color: 'bg-green-600' },
  { id: 'solar', name: 'Solar', color: 'bg-orange-500' },
  { id: 'neon', name: 'Neon', color: 'bg-cyan-400' },
  { id: 'venom', name: 'Venom', color: 'bg-gradient-to-br from-purple-600 to-indigo-900' },
  { id: 'inferno', name: 'Inferno', color: 'bg-gradient-to-br from-red-500 to-yellow-500' },
  { id: 'galaxy', name: 'Galaxy', color: 'bg-gradient-to-br from-indigo-500 to-pink-500' },
  { id: 'miami', name: 'Miami', color: 'bg-gradient-to-br from-pink-500 to-cyan-400' },
  { id: 'custom', name: 'Custom', color: 'bg-gradient-to-br from-neutral-300 to-neutral-600' },
]

const THEMES_MINIMAL = [
  { id: 'inkwash', name: 'Ink Wash', color: 'bg-[#7D7D7D]', sub: '#252525 · #CFCFCF' },
  { id: 'creme',   name: 'Crème',   color: 'bg-[#D6CCC2]', sub: '#F5EBE0 · #D5BDAF' },
  { id: 'steel',   name: 'Steel',   color: 'bg-[#ADB5BD]', sub: '#6C757D · #343A40' },
  { id: 'taupe',   name: 'Taupe',   color: 'bg-[#BCB8B1]', sub: '#8A817C · #463F3A' },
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
  const [customColor, setCustomColor] = useState('#2563eb')

  // Blueprint State
  const [templates, setTemplates] = useState<any[]>([])
  const [blueprint, setBlueprint] = useState<any[]>([])
  const [loadingBlueprint, setLoadingBlueprint] = useState(true)
  const [savingDays, setSavingDays] = useState<Set<number>>(new Set())

  useEffect(() => {
    const saved = localStorage.getItem('titan_theme') || 'titan'
    const savedCustom = localStorage.getItem('titan_custom_color') || '#2563eb'
    
    setCurrentTheme(saved)
    setCustomColor(savedCustom)
    document.documentElement.setAttribute('data-theme', saved)
    
    if (saved === 'custom') {
      applyCustomColor(savedCustom)
    }
  }, [])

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
      <div className="text-center space-y-2 mt-4">
        <h2 className={THEME.heading + " text-2xl uppercase italic font-black"}>Control Center</h2>
        <p className={THEME.textMuted + " text-[10px] uppercase tracking-[0.2em]"}>Systeem Configuratie</p>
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
                  const isSaving = savingDays.has(day.id);

                  return (
                    <div key={day.id} className="flex items-center justify-between p-3 rounded-xl bg-black/40 border border-white/5 gap-3">
                      <span className="text-[10px] font-black text-neutral-400 uppercase tracking-widest w-20">
                        {day.name}
                      </span>

                      <div className="relative flex-1">
                        <select
                          value={assignment?.template_id || 'rest'}
                          onChange={(e) => setBlueprintDay(day.id, e.target.value)}
                          disabled={isSaving}
                          className={`w-full appearance-none bg-neutral-900 border border-white/10 text-[11px] font-bold rounded-lg py-2.5 pl-3 pr-8 focus:outline-none focus:border-primary/50 transition-all ${assignment ? 'text-white' : 'text-neutral-600'
                            }`}
                        >
                          <option value="rest">-- RUSTDAG --</option>
                          {templates.map(t => (
                            <option key={t.id} value={t.id}>{t.naam}</option>
                          ))}
                        </select>
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-500">
                          {isSaving ? <Loader2 size={12} className="animate-spin" /> : <ChevronDown size={14} />}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- APP TAB (THEMES) --- */}
      {activeTab === 'app' && (
        <div className={`${THEME.surface} ${THEME.card} p-6 animate-in slide-in-from-right-4 duration-300`}>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-8 h-8 rounded-lg bg-pink-500/10 flex items-center justify-center text-pink-500">
              <Paintbrush size={16} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white uppercase tracking-tight">Interface Theme</h4>
              <p className="text-[9px] text-neutral-500 uppercase font-bold tracking-widest">Pas je stijl aan</p>
            </div>
          </div>

          <div className="space-y-5">
            {/* Intense */}
            <div>
              <p className="text-[8px] font-black text-neutral-600 uppercase tracking-[0.3em] mb-2">Intensief</p>
              <div className="grid grid-cols-3 gap-2">
                {THEMES_INTENSE.map((theme) => (
                  <div key={theme.id} className="relative">
                    <button
                      onClick={() => changeTheme(theme.id)}
                      className={`w-full p-3 rounded-xl border transition-all flex flex-col items-center gap-2 ${currentTheme === theme.id
                        ? 'bg-primary/20 border-primary text-white shadow-lg shadow-primary/10'
                        : 'bg-neutral-900/50 border-white/5 text-neutral-500 hover:bg-neutral-800'
                        }`}
                    >
                      {theme.id === 'custom' ? (
                        <div
                          className="w-6 h-6 rounded-full shadow-md border border-white/10 flex items-center justify-center overflow-hidden"
                          style={{ background: customColor }}
                        >
                          <input
                            type="color"
                            value={customColor}
                            onChange={handleCustomColorChange}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                        </div>
                      ) : (
                        <div className={`w-6 h-6 rounded-full ${theme.color} shadow-md border border-white/10`} />
                      )}
                      <span className="text-[9px] font-black uppercase tracking-wider">{theme.name}</span>
                    </button>
                    {theme.id === 'custom' && currentTheme === 'custom' && (
                      <div className="absolute -top-1 -right-1 w-3 h-3 bg-primary rounded-full animate-pulse shadow-[0_0_8px_var(--primary)] pointer-events-none" />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Minimalistisch */}
            <div>
              <p className="text-[8px] font-black text-neutral-600 uppercase tracking-[0.3em] mb-2">Minimalistisch</p>
              <div className="grid grid-cols-2 gap-2">
                {THEMES_MINIMAL.map((theme) => (
                  <button
                    key={theme.id}
                    onClick={() => changeTheme(theme.id)}
                    className={`w-full p-3 rounded-xl border transition-all flex items-center gap-3 text-left ${currentTheme === theme.id
                      ? 'bg-white/10 border-white/30 text-white'
                      : 'bg-neutral-900/50 border-white/5 text-neutral-500 hover:bg-neutral-800'
                      }`}
                  >
                    <div className={`w-8 h-8 rounded-lg ${theme.color} shrink-0 border border-white/10`} />
                    <div>
                      <p className="text-[10px] font-black text-white">{theme.name}</p>
                      <p className="text-[8px] text-neutral-600 font-mono">{theme.sub}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}