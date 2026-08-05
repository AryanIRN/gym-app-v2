'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { Icon, Eyebrow, ScreenTitle, SubBack } from '@/app/components/ui/titan'

interface SettingsProps {
  weeklyGoal: number;
  onGoalChange: (val: number) => void;
  currentUser: string;
  triggerRefresh?: () => void;
  onBack: () => void;
}

/* Accent → [data-accent] value. Electric is the default ('' removes the attr). */
const ACCENTS: { name: string; hex: string; attr: string }[] = [
  { name: 'Electric', hex: '#4F7CFF', attr: '' },
  { name: 'Volt', hex: '#B6F23D', attr: 'volt' },
  { name: 'Ember', hex: '#FF7A38', attr: 'ember' },
  { name: 'Magma', hex: '#FF4D4D', attr: 'magma' },
]

/* Volledige thema's → [data-theme]. '' = Titan (default). De preview-kleuren
   spiegelen de blokken in globals.css. */
const THEMES: {
  id: string; name: string; desc: string
  bg: string; surface: string; accent: string; text: string
  radius: number; border?: string; mono?: boolean; soft?: boolean; shadow?: string; font?: string; hud?: boolean
  group: 'calm' | 'playful' | 'extreme'; modes?: boolean
}[] = [
  // ── rustig: strak en ingetogen ──
  { id: '', name: 'Titan', desc: 'Strak & donker', bg: '#0B0B0D', surface: '#161619', accent: '#4F7CFF', text: '#F5F5F6', radius: 12, group: 'calm', modes: true },
  { id: 'clay', name: 'Clay', desc: 'Zachte 3D-klei', bg: '#E7E2F3', surface: '#ECE7F6', accent: '#7C5CFF', text: '#2E2A45', radius: 18, soft: true, group: 'calm' },
  { id: 'espresso', name: 'Espresso', desc: 'Koffie & crème', bg: '#F0E5D3', surface: '#FAF3E7', accent: '#4A382C', text: '#382A21', radius: 18, soft: true, shadow: '3px 3px 8px rgba(168,145,112,0.48), -3px -3px 7px rgba(255,252,245,0.95)', group: 'calm', modes: true },
  { id: 'crimson', name: 'Crimson', desc: 'Rood & krijt', bg: '#F2EFE7', surface: '#FBF9F4', accent: '#DC143C', text: '#241B1B', radius: 16, soft: true, shadow: '3px 3px 8px rgba(155,138,128,0.45), -3px -3px 7px rgba(255,255,255,0.95)', group: 'calm', modes: true },
  { id: 'mulberry', name: 'Mulberry', desc: 'Pruim & mint', bg: '#241320', surface: '#3A2036', accent: '#DCE8DB', text: '#F4EAF0', radius: 16, soft: true, shadow: '3px 3px 8px rgba(0,0,0,0.55), -3px -3px 7px rgba(255,255,255,0.05)', group: 'calm', modes: true },
  { id: 'blush', name: 'Blush', desc: 'Slate & blush', bg: '#223040', surface: '#2E3F4F', accent: '#F5C5B8', text: '#F5EBE7', radius: 16, soft: true, shadow: '3px 3px 8px rgba(0,0,0,0.45), -3px -3px 7px rgba(255,255,255,0.055)', group: 'calm', modes: true },
  { id: 'midnight', name: 'Midnight', desc: 'Nacht & ember', bg: '#0D1117', surface: '#1A212C', accent: '#FF6B35', text: '#EAF0F7', radius: 15, soft: true, shadow: '3px 3px 8px rgba(0,0,0,0.6), -3px -3px 7px rgba(255,255,255,0.045)', group: 'calm', modes: true },
  { id: 'blueprint', name: 'Blueprint', desc: 'Technisch raster', bg: '#0C1116', surface: '#131A21', accent: '#5AA9E6', text: '#DCE6F0', radius: 4, mono: true, group: 'calm' },
  // ── speels: kleur en karakter ──
  { id: 'notebook', name: 'Notebook', desc: 'Ruitjespapier', bg: '#FBFAF3', surface: '#FFFFFF', accent: '#2C5BD8', text: '#2A3550', radius: 8, font: 'var(--font-hand), cursive', group: 'playful' },
  { id: 'cosmos', name: 'Cosmos', desc: 'Sterrenveld ✨', bg: '#060914', surface: '#10172B', accent: '#8B7CFF', text: '#EAF0FF', radius: 14, group: 'playful' },
  { id: 'comic', name: 'Comic', desc: 'Pop-art halftoon', bg: '#FFF1CC', surface: '#FFFFFF', accent: '#2B6CFF', text: '#141414', radius: 8, border: '#141414', group: 'playful' },
  { id: 'synthwave', name: 'Synthwave', desc: 'Neon nachtrit', bg: '#0E0524', surface: '#1B0F3B', accent: '#FF2E97', text: '#F4ECFF', radius: 16, group: 'playful' },
  // ── extreem: volle bak ──
  { id: 'brutal', name: 'Brutaal', desc: 'Papier & inkt', bg: '#EDE8DF', surface: '#FAF7F0', accent: '#FF3B30', text: '#111111', radius: 2, border: '#111111', group: 'extreme' },
  { id: 'terminal', name: 'Terminal', desc: 'Fosfor CRT', bg: '#050805', surface: '#0A120A', accent: '#33FF66', text: '#C8FFD4', radius: 3, mono: true, group: 'extreme' },
  { id: 'hud', name: 'HUD', desc: 'Tactical scanner', bg: '#04090C', surface: '#0A1A1F', accent: '#2EE6D6', text: '#DFF7F3', radius: 3, mono: true, hud: true, group: 'extreme' },
  { id: 'arcade', name: 'Arcade', desc: '8-bit pixels', bg: '#0A0118', surface: '#190A33', accent: '#00F0FF', text: '#FDF6FF', radius: 2, font: 'var(--font-pixel), monospace', group: 'extreme' },
  { id: 'forge', name: 'Forge', desc: 'Vonken & vuur', bg: '#120A07', surface: '#211109', accent: '#FF6A2C', text: '#FBEEE6', radius: 10, group: 'extreme' },
  { id: 'godmode', name: 'GODMODE', desc: 'PR-dagen 🔥', bg: '#0A0600', surface: '#1A1206', accent: '#FFC400', text: '#FFF7E0', radius: 14, group: 'extreme' },
]

/* Thema-groepen, van ingetogen naar volledig losgeslagen. */
const THEME_GROUPS: { key: 'calm' | 'playful' | 'extreme'; label: string; hint: string }[] = [
  { key: 'calm', label: 'Rustig', hint: 'strak en ingetogen' },
  { key: 'playful', label: 'Speels', hint: 'kleur en karakter' },
  { key: 'extreme', label: 'Extreem', hint: 'volle bak effecten' },
]

type Mode = 'dark' | 'light'
type Density = 'compact' | 'cozy' | 'airy'

const MODES: { id: Mode; label: string }[] = [
  { id: 'dark', label: 'Donker' },
  { id: 'light', label: 'Licht' },
]
const DENSITIES: Density[] = ['compact', 'cozy', 'airy']

const REST_OPTIONS: { val: number; label: string }[] = [
  { val: 0, label: 'Uit' },
  { val: 60, label: '60s' },
  { val: 90, label: '90s' },
  { val: 120, label: '2m' },
  { val: 180, label: '3m' },
  { val: 240, label: '4m' },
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

interface Template { id: string | number; naam: string }
interface BlueprintRow { username: string; day_of_week: number; template_id: string }

export default function Settings({ weeklyGoal, onGoalChange, currentUser, triggerRefresh, onBack }: SettingsProps) {
  // --- THEME (v2 system) ---
  const [theme, setTheme] = useState<string>('')        // '' = Titan (default)
  const [accent, setAccent] = useState<string>('')      // '' = Electric (default)
  const [mode, setMode] = useState<Mode>('dark')
  const [density, setDensity] = useState<Density>('cozy')

  // --- TRAINING ---
  const [restSeconds, setRestSeconds] = useState<number>(0)
  const [templates, setTemplates] = useState<Template[]>([])
  const [blueprint, setBlueprint] = useState<BlueprintRow[]>([])
  const [loadingBlueprint, setLoadingBlueprint] = useState(true)
  const [savingDays, setSavingDays] = useState<Set<number>>(new Set())
  const [expandedDay, setExpandedDay] = useState<number | null>(null)

  // Read persisted theme + rest preference on mount.
  useEffect(() => {
    setTheme(localStorage.getItem('titan_theme') || '')
    const savedAccent = localStorage.getItem('titan_accent') || ''
    const savedMode = (localStorage.getItem('titan_mode') as Mode) || 'dark'
    const savedDensity = (localStorage.getItem('titan_density') as Density) || 'cozy'
    setAccent(savedAccent)
    setMode(savedMode === 'light' ? 'light' : 'dark')
    setDensity(savedDensity)

    const savedRest = parseInt(localStorage.getItem('titan_rest_seconds') || '0', 10)
    setRestSeconds(isNaN(savedRest) ? 0 : savedRest)
  }, [])

  // --- THEME WRITES (persist + apply live on <html>) ---
  const changeTheme = (val: string) => {
    setTheme(val)
    localStorage.setItem('titan_theme', val)
    const root = document.documentElement
    if (val) root.setAttribute('data-theme', val)
    else root.removeAttribute('data-theme')
    window.dispatchEvent(new Event('titan-theme-change'))
  }

  const changeAccent = (val: string) => {
    setAccent(val)
    localStorage.setItem('titan_accent', val)
    const root = document.documentElement
    if (val) root.setAttribute('data-accent', val)
    else root.removeAttribute('data-accent')
  }

  const changeMode = (val: Mode) => {
    setMode(val)
    localStorage.setItem('titan_mode', val)
    document.documentElement.setAttribute('data-mode', val)
  }

  // het thema dat nu actief is — bepaalt of licht/donker en accent van toepassing zijn
  const activeTheme = THEMES.find(t => t.id === theme)

  const changeDensity = (val: Density) => {
    setDensity(val)
    localStorage.setItem('titan_density', val)
    document.documentElement.setAttribute('data-density', val)
  }

  // --- REST PREFERENCE ---
  const updateRestSeconds = (val: number) => {
    setRestSeconds(val)
    localStorage.setItem('titan_rest_seconds', String(val))
  }

  // --- WEEKLY GOAL (Supabase: user_bio.weekly_goal) ---
  const updateGoal = async (val: number) => {
    const clamped = Math.max(1, Math.min(7, val))
    onGoalChange(clamped)
    if (currentUser) {
      await supabase
        .from('user_bio')
        .update({ weekly_goal: clamped })
        .eq('username', currentUser)
    }
  }

  // --- BLUEPRINT (Supabase: recurring_schedule) ---
  useEffect(() => {
    const fetchBlueprintData = async () => {
      if (!currentUser) return
      setLoadingBlueprint(true)

      const { data: t } = await supabase.from('templates').select('*').eq('username', currentUser).order('naam')
      if (t) setTemplates(t as Template[])

      const { data: b } = await supabase.from('recurring_schedule').select('*').eq('username', currentUser)
      // Normaliseer template_id altijd naar String zodat vergelijkingen altijd werken
      if (b) setBlueprint((b as BlueprintRow[]).map(r => ({ ...r, template_id: String(r.template_id) })))

      setLoadingBlueprint(false)
    }
    fetchBlueprintData()
  }, [currentUser])

  const setBlueprintDay = async (dayOfWeek: number, templateId: string) => {
    setSavingDays(prev => new Set(prev).add(dayOfWeek))

    // Snapshot voor rollback
    const previousBlueprint = blueprint

    // Optimistische update
    const otherDays = blueprint.filter(b => b.day_of_week !== dayOfWeek)
    const newBlueprint: BlueprintRow[] = templateId !== 'rest'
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
          template_id: templateId,
        })
        if (insertError) throw insertError
      }

      if (triggerRefresh) triggerRefresh()
    } catch (err) {
      console.error('Fout bij opslaan blueprint:', err)
      setBlueprint(previousBlueprint) // rollback
    } finally {
      setSavingDays(prev => { const next = new Set(prev); next.delete(dayOfWeek); return next })
    }
  }

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow="Profiel" title="Instellingen" />

      {/* profile card */}
      <div className="card anim-up d1" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          className="avatar"
          style={{ width: 54, height: 54, fontSize: 24, background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-2)' }}
        >
          {(currentUser || '?')[0].toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em' }}>{currentUser}</p>
          <p className="sub" style={{ color: 'var(--text-3)' }}>{weeklyGoal} sessies / week</p>
        </div>
      </div>

      {/* thema-kiezer, gegroepeerd van rustig naar extreem */}
      <div className="card anim-up d2">
        <Eyebrow icon="layers">Thema</Eyebrow>
        {THEME_GROUPS.map((g, gi) => (
          <div key={g.key} style={{ marginTop: gi === 0 ? 14 : 22 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, marginBottom: 10 }}>
              <span className="stat-label">{g.label}</span>
              <span className="sub" style={{ fontSize: 10.5, color: 'var(--text-4)' }}>· {g.hint}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {THEMES.filter(t => t.group === g.key).map(t => {
                const on = t.id === theme
                return (
                  <button
                    key={t.id}
                    onClick={() => changeTheme(t.id)}
                    style={{
                      background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left',
                      fontFamily: 'var(--font-ui)',
                    }}
                  >
                    {/* mini-preview in de kleuren/vormen van het thema zelf */}
                    <div style={{
                      background: t.bg, borderRadius: Math.max(8, t.radius), padding: 10, height: 86,
                      border: on ? '2px solid var(--accent)' : '1px solid var(--line-strong)',
                      boxShadow: on ? '0 0 0 3px var(--accent-soft)' : 'none',
                      display: 'flex', flexDirection: 'column', gap: 6, overflow: 'hidden',
                      transition: 'border-color .2s, box-shadow .2s',
                    }}>
                      <div style={{
                        background: t.surface, borderRadius: t.radius, padding: '7px 9px', flex: 1, position: 'relative',
                        border: t.soft ? 'none' : t.border ? `2px solid ${t.border}` : '1px solid rgba(128,128,128,0.18)',
                        boxShadow: t.soft
                          ? (t.shadow ?? '3px 3px 7px rgba(150,140,195,0.55), -3px -3px 7px rgba(255,255,255,0.9)')
                          : t.border ? `2.5px 2.5px 0 ${t.border}` : 'none',
                      }}>
                        {/* HUD: hoekhaken in de preview */}
                        {t.hud && <>
                          <span style={{ position: 'absolute', top: 3, left: 3, width: 7, height: 7, borderTop: `1.5px solid ${t.accent}`, borderLeft: `1.5px solid ${t.accent}` }} />
                          <span style={{ position: 'absolute', bottom: 3, right: 3, width: 7, height: 7, borderBottom: `1.5px solid ${t.accent}`, borderRight: `1.5px solid ${t.accent}` }} />
                        </>}
                        <div style={{
                          fontSize: 10, fontWeight: 700, color: t.text,
                          fontFamily: t.font ?? (t.mono ? 'var(--font-geist-mono), monospace' : 'inherit'),
                          letterSpacing: t.mono ? 0 : '-0.01em',
                        }}>
                          120<span style={{ opacity: 0.5, fontSize: 8 }}>kg</span>
                        </div>
                        <div style={{ marginTop: 5, height: 4, borderRadius: 99, background: 'rgba(128,128,128,0.22)', overflow: 'hidden' }}>
                          <div style={{ width: '62%', height: '100%', background: t.accent, boxShadow: t.id === 'synthwave' ? `0 0 6px ${t.accent}` : 'none' }} />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        <span style={{ width: 22, height: 8, borderRadius: t.radius / 2, background: t.accent }} />
                        <span style={{ width: 22, height: 8, borderRadius: t.radius / 2, background: t.surface, border: t.border ? `1.5px solid ${t.border}` : '1px solid rgba(128,128,128,0.25)' }} />
                        {t.modes && (
                          <span title="licht + donker" style={{ marginLeft: 'auto', fontSize: 10, lineHeight: 1, color: t.text, opacity: 0.5 }}>◐</span>
                        )}
                      </div>
                    </div>
                    <p className="sub" style={{ fontSize: 12, marginTop: 7, color: on ? 'var(--text)' : 'var(--text-2)', fontWeight: on ? 700 : 500 }}>
                      {t.name} {on && <Icon name="check" size={11} color="var(--accent-2)" stroke={3} style={{ display: 'inline' }} />}
                    </p>
                    <p className="sub" style={{ fontSize: 10.5, color: 'var(--text-4)' }}>{t.desc}</p>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* uiterlijk: modus, accent (Titan) en dichtheid */}
      <div className="card anim-up d2">
        <Eyebrow icon="sparkles">Uiterlijk</Eyebrow>

        {/* licht/donker — alleen voor thema's die beide kanten hebben */}
        {activeTheme?.modes ? (
          <div style={{ marginTop: 14 }}>
            <p className="stat-label" style={{ marginBottom: 9 }}>Modus</p>
            <div className="seg">
              {MODES.map(m => (
                <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => changeMode(m.id)}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="sub" style={{ color: 'var(--text-4)', fontSize: 11, marginTop: 8 }}>
            &ldquo;{activeTheme?.name}&rdquo; heeft één vaste look. Thema&apos;s met ◐ kun je in licht én donker zetten.
          </p>
        )}

        {/* accentkleur — hoort bij het Titan-thema, andere thema's kiezen zelf */}
        {theme === '' ? (
          <div style={{ marginTop: 18 }}>
            <p className="stat-label" style={{ marginBottom: 11 }}>Accentkleur</p>
            <div style={{ display: 'flex', gap: 12 }}>
              {ACCENTS.map(a => {
                const on = a.attr === accent
                return (
                  <button
                    key={a.name}
                    onClick={() => changeAccent(a.attr)}
                    style={{ flex: 1, textAlign: 'center', background: 'none', border: 'none', cursor: 'pointer' }}
                  >
                    <div
                      style={{
                        width: 44, height: 44, borderRadius: 14, margin: '0 auto', background: a.hex,
                        boxShadow: on ? `0 0 0 2.5px var(--bg), 0 0 0 4.5px ${a.hex}` : 'none',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}
                    >
                      {on && <Icon name="check" size={20} color={a.name === 'Volt' ? '#0B0B0D' : '#fff'} stroke={3} />}
                    </div>
                    <p className="sub" style={{ fontSize: 11, marginTop: 7, color: on ? 'var(--text)' : 'var(--text-3)', fontWeight: on ? 600 : 400 }}>
                      {a.name}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 16 }}>
            <p className="stat-label" style={{ marginBottom: 9 }}>Accentkleur</p>
            <button
              onClick={() => changeTheme('')}
              className="chip"
              style={{ background: 'var(--surface-2)', color: 'var(--text-2)' }}
            >
              <Icon name="arrowR" size={13} /> Kies zelf een accent in het Titan-thema
            </button>
          </div>
        )}

        <div style={{ marginTop: 18 }}>
          <p className="stat-label" style={{ marginBottom: 9 }}>Dichtheid</p>
          <div className="seg">
            {DENSITIES.map(d => (
              <button key={d} className={density === d ? 'on' : ''} onClick={() => changeDensity(d)} style={{ textTransform: 'capitalize' }}>
                {d}
              </button>
            ))}
          </div>
        </div>
      </div>
      {/* weekly goal */}
      <div className="card anim-up d3">
        <Eyebrow icon="target">Wekelijks doel</Eyebrow>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <p className="sub" style={{ color: 'var(--text-2)' }}>Sessies per week</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button className="icon-btn" onClick={() => updateGoal(weeklyGoal - 1)} disabled={weeklyGoal <= 1}>
              <Icon name="minus" size={18} />
            </button>
            <span className="num" style={{ fontSize: 30, width: 30, textAlign: 'center' }}>{weeklyGoal}</span>
            <button
              className="icon-btn"
              onClick={() => updateGoal(weeklyGoal + 1)}
              disabled={weeklyGoal >= 7}
              style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-2)' }}
            >
              <Icon name="plus" size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* rest timer preference */}
      <div className="card anim-up d4">
        <Eyebrow icon="timer">Rust tussen oefeningen</Eyebrow>
        <p className="sub" style={{ color: 'var(--text-3)', marginTop: 4 }}>Auto-start in geleide sessie</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
          {REST_OPTIONS.map(opt => {
            const on = restSeconds === opt.val
            return (
              <button
                key={opt.val}
                onClick={() => updateRestSeconds(opt.val)}
                className={'chip' + (on ? ' on' : '')}
                style={{ cursor: 'pointer' }}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
        {restSeconds > 0 && (
          <p className="sub" style={{ color: 'var(--text-3)', marginTop: 12 }}>
            Na &quot;Volgende →&quot; start de timer automatisch met <span className="num">{restSeconds}</span>s.
          </p>
        )}
      </div>

      {/* weekly blueprint */}
      <div className="card anim-up d5">
        <Eyebrow icon="calendar">Wekelijkse blueprint</Eyebrow>
        <p className="sub" style={{ color: 'var(--text-3)', marginTop: 4 }}>Je standaard schema</p>

        {loadingBlueprint ? (
          <p className="sub" style={{ color: 'var(--text-3)', textAlign: 'center', padding: '20px 0' }}>Laden…</p>
        ) : (
          <div style={{ marginTop: 12 }}>
            {DAYS.map((day, idx) => {
              const assignment = blueprint.find(b => b.day_of_week === day.id)
              const assignedTemplate = assignment ? templates.find(t => String(t.id) === String(assignment.template_id)) : null
              const isSaving = savingDays.has(day.id)
              const isExpanded = expandedDay === day.id

              const pick = async (val: string) => {
                setExpandedDay(null)
                await setBlueprintDay(day.id, val)
              }

              return (
                <div key={day.id}>
                  {idx > 0 && <div className="hr" />}
                  <button
                    onClick={() => setExpandedDay(isExpanded ? null : day.id)}
                    disabled={isSaving}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', gap: 13, padding: '13px 0',
                      background: 'none', border: 'none', cursor: isSaving ? 'default' : 'pointer', textAlign: 'left',
                      fontFamily: 'var(--font-ui)',
                    }}
                  >
                    <span className="stat-label" style={{ width: 78, flexShrink: 0 }}>{day.name}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      {assignedTemplate ? (
                        <span style={{ fontSize: 15, fontWeight: 500, color: 'var(--text)' }}>{assignedTemplate.naam}</span>
                      ) : (
                        <span className="sub" style={{ color: 'var(--text-3)', fontStyle: 'italic' }}>Rustdag</span>
                      )}
                    </span>
                    <span style={{ color: 'var(--text-3)', flexShrink: 0, display: 'flex' }}>
                      <Icon name="chevD" size={16} style={{ transition: 'transform .2s var(--ease)', transform: isExpanded ? 'rotate(180deg)' : 'none' }} />
                    </span>
                  </button>

                  {isExpanded && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '4px 0 14px' }}>
                      <button onClick={() => pick('rest')} className={'chip' + (!assignment ? ' on' : '')} style={{ cursor: 'pointer' }}>
                        <Icon name="x" size={13} /> Rustdag
                      </button>
                      {templates.map(t => {
                        const isActive = !!assignment && String(assignment.template_id) === String(t.id)
                        return (
                          <button key={t.id} onClick={() => pick(String(t.id))} className={'chip' + (isActive ? ' on' : '')} style={{ cursor: 'pointer' }}>
                            {t.naam}
                          </button>
                        )
                      })}
                      {templates.length === 0 && (
                        <p className="sub" style={{ color: 'var(--text-3)', fontStyle: 'italic' }}>Geen schema&apos;s — maak er eerst eentje.</p>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* rondleiding opnieuw bekijken */}
      <button
        className="anim-up d6"
        onClick={() => window.dispatchEvent(new Event('titan-open-intro'))}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
          background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12,
          padding: '12px', color: 'var(--text-2)', cursor: 'pointer',
          fontFamily: 'var(--font-ui)', fontWeight: 600, fontSize: 13.5,
        }}
      >
        <Icon name="play" size={14} /> Rondleiding opnieuw bekijken
      </button>

      <button
        className="sub anim-up d6"
        onClick={() => window.dispatchEvent(new Event('titan-open-whatsnew'))}
        style={{ textAlign: 'center', color: 'var(--text-4)', fontSize: 11, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-ui)' }}
      >
        TITAN · v2.1 — wat is er nieuw?
      </button>
    </div>
  )
}
