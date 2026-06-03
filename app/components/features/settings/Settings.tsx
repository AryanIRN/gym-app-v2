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

      {/* accent + mode + density */}
      <div className="card anim-up d2">
        <Eyebrow icon="sparkles">Accentkleur</Eyebrow>
        <div style={{ display: 'flex', gap: 12, marginTop: 14 }}>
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

        <div style={{ marginTop: 16 }}>
          <p className="stat-label" style={{ marginBottom: 9 }}>Modus</p>
          <div className="seg">
            {MODES.map(m => (
              <button key={m.id} className={mode === m.id ? 'on' : ''} onClick={() => changeMode(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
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

      <p className="sub anim-up d6" style={{ textAlign: 'center', color: 'var(--text-4)', fontSize: 11 }}>TITAN · v2.0</p>
    </div>
  )
}
