'use client'
import { useState, useEffect } from 'react'
import { CHANGELOG_VERSION } from '@/lib/changelog'
import { applyModePref, readModePref, type ModePref } from '@/lib/theme'
import { supabase } from '@/lib/supabase'
import { Icon, Eyebrow, ScreenTitle, SubBack, SectionHead, ListRow, IconBadge } from '@/app/components/ui/titan'
import { haptic, hapticsEnabled, hapticsSupported, HAPTICS_KEY } from '@/lib/haptics'

interface SettingsProps {
  onOpenExport?: () => void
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

/* Thema's → [data-theme]. '' = Titan (standaard). De preview-kleuren
   spiegelen de blokken in globals.css. */
const THEMES: {
  id: string; name: string; desc: string
  bg: string; surface: string; accent: string; text: string
  radius: number; soft?: boolean; shadow?: string; modes?: boolean
}[] = [
  { id: '', name: 'Titan', desc: 'Strak & donker', bg: '#0B0B0D', surface: '#161619', accent: '#4F7CFF', text: '#F5F5F6', radius: 12, modes: true },
  { id: 'clay', name: 'Clay', desc: 'Zachte 3D-klei', bg: '#E7E2F3', surface: '#ECE7F6', accent: '#7C5CFF', text: '#2E2A45', radius: 18, soft: true },
  { id: 'crimson', name: 'Crimson', desc: 'Rood & krijt', bg: '#F2EFE7', surface: '#FBF9F4', accent: '#DC143C', text: '#241B1B', radius: 16, soft: true, shadow: '3px 3px 8px rgba(155,138,128,0.45), -3px -3px 7px rgba(255,255,255,0.95)', modes: true },
  { id: 'olympia', name: 'Olympia', desc: 'Wit, navy & goud', bg: '#F4F6FA', surface: '#FFFFFF', accent: '#1B3A8C', text: '#0E1B33', radius: 12 },
  { id: 'nachtsessie', name: 'Nachtsessie', desc: 'Nachtblauw & ijs', bg: '#070B14', surface: '#101828', accent: '#5CE1E6', text: '#EAF2FF', radius: 14 },
]

type Mode = ModePref
type Density = 'compact' | 'cozy' | 'airy'

const MODES: { id: Mode; label: string }[] = [
  { id: 'auto', label: 'Auto' },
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

export default function Settings({ weeklyGoal, onGoalChange, currentUser, triggerRefresh, onBack, onOpenExport }: SettingsProps) {
  // --- THEME (v2 system) ---
  const [theme, setTheme] = useState<string>('')        // '' = Titan (default)
  const [accent, setAccent] = useState<string>('')      // '' = Electric (default)
  const [mode, setMode] = useState<Mode>('dark')
  const [density, setDensity] = useState<Density>('cozy')

  // --- TRAINING ---
  const [restSeconds, setRestSeconds] = useState<number>(0)
  const [hapticsOn, setHapticsOn] = useState<boolean>(hapticsEnabled)
  const [canVibrate] = useState<boolean>(hapticsSupported)
  const [templates, setTemplates] = useState<Template[]>([])
  const [blueprint, setBlueprint] = useState<BlueprintRow[]>([])
  const [loadingBlueprint, setLoadingBlueprint] = useState(true)
  const [savingDays, setSavingDays] = useState<Set<number>>(new Set())
  const [expandedDay, setExpandedDay] = useState<number | null>(null)

  // Read persisted theme + rest preference on mount.
  useEffect(() => {
    setTheme(localStorage.getItem('titan_theme') || '')
    const savedAccent = localStorage.getItem('titan_accent') || ''
    const savedMode = readModePref()
    const savedDensity = (localStorage.getItem('titan_density') as Density) || 'cozy'
    setAccent(savedAccent)
    setMode(savedMode)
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
    applyModePref(val)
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

  const toggleHaptics = () => {
    const next = !hapticsOn
    setHapticsOn(next)
    try { localStorage.setItem(HAPTICS_KEY, next ? 'on' : 'off') } catch { /* privémodus */ }
    if (next) haptic('success')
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
          style={{ width: 54, height: 54, fontSize: 24, background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-text)' }}
        >
          {(currentUser || '?')[0].toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-0.02em' }}>{currentUser}</p>
          <p className="sub" style={{ color: 'var(--text-3)' }}>{weeklyGoal} sessies / week</p>
        </div>
      </div>

      <div className="anim-up d2" style={{ marginBottom: 'calc(var(--s-2) - var(--stack))' }}><SectionHead icon="sparkles">Uiterlijk</SectionHead></div>

      {/* thema-kiezer */}
      <div className="card anim-up d2">
        <Eyebrow icon="layers">Thema</Eyebrow>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 14 }}>
              {THEMES.map(t => {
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
                        border: t.soft ? 'none' : '1px solid rgba(128,128,128,0.18)',
                        boxShadow: t.soft
                          ? (t.shadow ?? '3px 3px 7px rgba(150,140,195,0.55), -3px -3px 7px rgba(255,255,255,0.9)')
                          : 'none',
                      }}>
                        <div style={{
                          fontSize: 10, fontWeight: 700, color: t.text,
                          letterSpacing: '-0.01em',
                        }}>
                          120<span style={{ opacity: 0.5, fontSize: 8 }}>kg</span>
                        </div>
                        <div style={{ marginTop: 5, height: 4, borderRadius: 99, background: 'rgba(128,128,128,0.22)', overflow: 'hidden' }}>
                          <div style={{ width: '62%', height: '100%', background: t.accent, }} />
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        <span style={{ width: 22, height: 8, borderRadius: t.radius / 2, background: t.accent }} />
                        <span style={{ width: 22, height: 8, borderRadius: t.radius / 2, background: t.surface, border: '1px solid rgba(128,128,128,0.25)' }} />
                        {t.modes && (
                          <span title="licht + donker" style={{ marginLeft: 'auto', fontSize: 10, lineHeight: 1, color: t.text, opacity: 0.5 }}>◐</span>
                        )}
                      </div>
                    </div>
                    <p className="sub" style={{ fontSize: 12, marginTop: 7, color: on ? 'var(--text)' : 'var(--text-2)', fontWeight: on ? 700 : 500 }}>
                      {t.name} {on && <Icon name="check" size={11} color="var(--accent-text)" stroke={3} style={{ display: 'inline' }} />}
                    </p>
                    <p className="sub" style={{ fontSize: 10.5, color: 'var(--text-3)' }}>{t.desc}</p>
                  </button>
                )
              })}
        </div>
      </div>

      {/* uiterlijk: modus, accent (Titan) en dichtheid */}
      <div className="card anim-up d2">
        <Eyebrow icon="sparkles">Weergave</Eyebrow>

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
          <p className="sub" style={{ color: 'var(--text-3)', fontSize: 11, marginTop: 8 }}>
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
      <div className="anim-up d3" style={{ marginBottom: 'calc(var(--s-2) - var(--stack))' }}><SectionHead icon="dumbbell">Training</SectionHead></div>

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
              style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-text)' }}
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
        <div className="seg" role="tablist" aria-label="Rusttijd" style={{ marginTop: 14 }}>
          {REST_OPTIONS.map(opt => {
            const on = restSeconds === opt.val
            return (
              <button
                key={opt.val}
                role="tab"
                aria-selected={on}
                onClick={() => updateRestSeconds(opt.val)}
                className={on ? 'on' : ''}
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

      {canVibrate && (
        <button
          className="card tap row anim-up d4"
          onClick={toggleHaptics}
          role="switch"
          aria-checked={hapticsOn}
          style={{ width: '100%', textAlign: 'left', fontFamily: 'var(--font-ui)', color: 'var(--text)' }}
        >
          <IconBadge icon="zap" tone={hapticsOn ? 'accent' : 'neutral'} size="sm" />
          <div className="row-main">
            <p className="row-title" style={{ fontSize: 14.5 }}>Trillen</p>
            <p className="row-meta">Bij opslaan, een PR en als je rust voorbij is</p>
          </div>
          <span className={'switch' + (hapticsOn ? ' on' : '')} aria-hidden="true" />
        </button>
      )}

      {/* weekly blueprint */}
      <div className="card anim-up d5">
        <Eyebrow icon="calendar">Weekschema</Eyebrow>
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
                      // baseline: dag-label (klein, hoofdletters) en waarde staan op één lijn
                      width: '100%', display: 'flex', alignItems: 'baseline', gap: 13, padding: '13px 0',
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
                    <span style={{ color: 'var(--text-3)', flexShrink: 0, display: 'flex', alignSelf: 'center' }}>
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

      <div className="anim-up d6" style={{ marginBottom: 'calc(var(--s-2) - var(--stack))' }}><SectionHead icon="settings">App</SectionHead></div>
      <div className="card list anim-up d6">
        {onOpenExport && <ListRow icon="copy" title="Trainingen exporteren" meta="Voor AI-analyse of spreadsheet" onClick={onOpenExport} />}
        <ListRow icon="play" title="Rondleiding opnieuw bekijken" onClick={() => window.dispatchEvent(new Event('titan-open-intro'))} />
        <ListRow icon="sparkles" title="Wat is er nieuw" meta={`Versie ${CHANGELOG_VERSION}`} onClick={() => window.dispatchEvent(new Event('titan-open-whatsnew'))} />
      </div>

    </div>
  )
}
