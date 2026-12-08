'use client'
import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { todayLocal, shortDate } from '@/lib/date'
import { Icon, ScreenTitle, SubBack, Eyebrow } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'
import { useConfirm } from '@/app/components/ui/ConfirmDialog'
import { nl } from '@/lib/format'

interface Entry { datum: string; gewicht: number }

const fmt = (iso: string) => shortDate(iso)

/* compacte SVG-lijngrafiek van het gewichtsverloop */
function WeightChart({ data }: { data: Entry[] }) {
  const w = 320, h = 130
  const vals = data.map(d => d.gewicht)
  const max = Math.max(...vals), min = Math.min(...vals)
  const range = max - min || 1
  // binnenmarge zodat de eindstip niet half buiten de grafiek valt
  const padX = 6, top = 8, bottom = 8
  const pts = data.map((d, i) => [
    padX + (i / Math.max(1, data.length - 1)) * (w - padX * 2),
    top + (1 - (d.gewicht - min) / range) * (h - top - bottom),
  ] as [number, number])
  const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')
  const area = path + ` L${pts[pts.length - 1][0].toFixed(1)},${h} L${pts[0][0].toFixed(1)},${h} Z`
  const last = pts[pts.length - 1]
  return (
    <div>
      <div style={{ display: 'flex', gap: 8 }}>
        {/* y-as: hoogste en laagste gewicht, naast (niet óp) de lijn */}
        <div className="num" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: `${top - 6}px 0 ${bottom - 6}px`, fontSize: 10, color: 'var(--text-3)', textAlign: 'right', minWidth: 30 }}>
          <span>{nl(max)}</span>
          <span>{nl(min)}</span>
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
          <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" style={{ display: 'block', overflow: 'visible' }} aria-hidden="true">
            <defs>
              <linearGradient id="wgrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1="0" x2={w} y1={top} y2={top} stroke="var(--line-strong)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            <line x1="0" x2={w} y1={h - bottom} y2={h - bottom} stroke="var(--line-strong)" strokeDasharray="3 4" vectorEffect="non-scaling-stroke" />
            <path d={area} fill="url(#wgrad)" />
            <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {/* eindstip als HTML: blijft rond, ook als de grafiek breder of smaller wordt */}
          {last && (
            <span style={{
              position: 'absolute', left: `${(last[0] / w) * 100}%`, top: last[1], width: 11, height: 11, borderRadius: 999,
              transform: 'translate(-50%, -50%)', background: 'var(--accent)', border: '2px solid var(--surface)',
              boxShadow: '0 0 10px var(--accent-glow)',
            }} />
          )}
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, paddingLeft: 38 }}>
        <span className="sub" style={{ color: 'var(--text-3)', fontSize: 11 }}>{fmt(data[0].datum)}</span>
        <span className="sub" style={{ color: 'var(--text-3)', fontSize: 11 }}>{fmt(data[data.length - 1].datum)}</span>
      </div>
    </div>
  )
}

type Goal = 'lose' | 'keep' | 'gain'
const GOALS: { id: Goal; label: string }[] = [
  { id: 'lose', label: 'Afvallen' },
  { id: 'keep', label: 'Behouden' },
  { id: 'gain', label: 'Aankomen' },
]

/** Verschil in kg; groen als het je doel helpt, neutraal bij 'behouden'. */
function WeightDelta({ d, goal, big }: { d: number; goal: Goal; big?: boolean }) {
  const v = Math.round(d * 10) / 10
  if (v === 0) return <span className="sub num" style={{ fontSize: big ? 12.5 : 12, color: 'var(--text-3)' }}>— gelijk</span>
  const good = goal === 'lose' ? v < 0 : goal === 'gain' ? v > 0 : null
  const color = good === null ? 'var(--text-2)' : good ? 'var(--green-text)' : 'var(--red)'
  return (
    <span className="num" style={{ fontSize: big ? 13 : 12, fontWeight: 600, color, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      <Icon name={v > 0 ? 'trendUp' : 'trendDown'} size={11} />{v > 0 ? '+' : '−'}{nl(Math.abs(v), 1)} kg
    </span>
  )
}

export default function BodyWeight({ currentUser, onBack }: { currentUser: string; onBack: () => void }) {
  const [goal, setGoal] = useState<Goal>(() => {
    if (typeof window === 'undefined') return 'keep'
    const v = localStorage.getItem('titan_weight_goal')
    return v === 'lose' || v === 'gain' ? v : 'keep'
  })
  const chooseGoal = (g: Goal) => { setGoal(g); try { localStorage.setItem('titan_weight_goal', g) } catch { /* ignore */ } }
  const [entries, setEntries] = useState<Entry[]>([])
  const [input, setInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const toast = useToast()
  const confirm = useConfirm()

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('bodyweight_logs')
      .select('datum, gewicht')
      .eq('username', currentUser)
      .order('datum', { ascending: true })
    const rows = (data || []).map(r => ({ datum: r.datum, gewicht: Number(r.gewicht) }))
    setEntries(rows)
    setLoading(false)
  }, [currentUser])

  useEffect(() => { void (async () => { await load() })() }, [load])

  const save = async () => {
    const val = Number(input.replace(',', '.'))
    if (!val || val <= 0 || saving) { if (!val) toast({ message: 'Vul een geldig gewicht in' }); return }
    setSaving(true)
    const datum = todayLocal()
    const { error } = await supabase.from('bodyweight_logs').upsert({ username: currentUser, datum, gewicht: val }, { onConflict: 'username,datum' })
    if (!error) {
      // laatste gewicht ook in user_bio zetten zodat de rest van de app klopt
      await supabase.from('user_bio').upsert({ username: currentUser, current_weight: val }, { onConflict: 'username' })
    }
    setSaving(false)
    if (error) { toast({ message: 'Opslaan mislukt' }); return }
    setInput('')
    toast({ message: 'Gewicht gelogd 📈' })
    load()
  }

  const remove = async (datum: string) => {
    const ok = await confirm({ title: 'Invoer verwijderen?', message: `Gewicht van ${fmt(datum)} wordt verwijderd.`, confirmLabel: 'Verwijder', destructive: true })
    if (!ok) return
    setEntries(prev => prev.filter(e => e.datum !== datum))
    await supabase.from('bodyweight_logs').delete().eq('username', currentUser).eq('datum', datum)
  }

  const latest = entries[entries.length - 1]
  const prev = entries[entries.length - 2]
  const first = entries[0]
  const newestFirst = [...entries].reverse()

  return (
    <div className="page stack">
      <SubBack onBack={onBack} />
      <ScreenTitle eyebrow="Lichaam" title="Gewicht" />

      {/* invoer */}
      <div className="card anim-up d1">
        <Eyebrow icon="plus">Vandaag loggen</Eyebrow>
        <div style={{ display: 'flex', gap: 9, marginTop: 12 }}>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 11, padding: '0 14px' }}>
            <input
              type="number"
              inputMode="decimal"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') save() }}
              placeholder={latest ? nl(latest.gewicht) : 'bv. 80'}
              className="input-bare"
              style={{ flex: 1, minWidth: 0, width: '100%', background: 'transparent', border: 'none', outline: 'none', color: 'var(--text)', fontSize: 18, fontFamily: 'var(--font-num)', fontWeight: 700, padding: '12px 0' }}
            />
            <span className="sub" style={{ color: 'var(--text-3)', flexShrink: 0 }}>kg</span>
          </div>
          <button className="btn btn-primary" onClick={save} disabled={saving || !input.trim()} style={{ padding: '0 18px', flexShrink: 0 }}>
            {saving ? '…' : 'Log'}
          </button>
        </div>
      </div>

      {loading ? (
        <div className="skel anim-up" style={{ height: 200 }} />
      ) : entries.length === 0 ? (
        <div className="card anim-up" style={{ textAlign: 'center', padding: 30 }}>
          <div style={{ width: 54, height: 54, borderRadius: 16, margin: '0 auto 12px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface-2)', border: '1px solid var(--line)' }}>
            <Icon name="chart" size={24} color="var(--text-3)" />
          </div>
          <p className="sub" style={{ color: 'var(--text-3)' }}>Log je gewicht en zie je verloop hier in een grafiek.</p>
        </div>
      ) : (
        <>
          {/* doel bepaalt of omlaag of omhoog 'goed' is */}
          <div className="seg anim-up d1" role="tablist" aria-label="Doel">
            {GOALS.map(g => (
              <button key={g.id} role="tab" aria-selected={goal === g.id} className={goal === g.id ? 'on' : ''} onClick={() => chooseGoal(g.id)}>{g.label}</button>
            ))}
          </div>

          {/* huidige + verloop */}
          <div className="card anim-up d2">
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 4 }}>
              <div>
                <Eyebrow>Huidig</Eyebrow>
                <p className="num" style={{ fontSize: 40, marginTop: 6 }}>{nl(latest.gewicht, 1)}<span style={{ fontSize: 16, color: 'var(--text-3)' }}>kg</span></p>
              </div>
              <div style={{ textAlign: 'right' }}>
                {prev && <div style={{ marginBottom: 4 }}><WeightDelta d={latest.gewicht - prev.gewicht} goal={goal} big /></div>}
                {first && entries.length > 1 && (
                  <p className="sub" style={{ color: 'var(--text-3)', fontSize: 11 }}>
                    {latest.gewicht - first.gewicht >= 0 ? '+' : ''}{nl(latest.gewicht - first.gewicht, 1)} kg sinds {fmt(first.datum)}
                  </p>
                )}
              </div>
            </div>
            {entries.length >= 2
              ? <WeightChart data={entries} />
              : <p className="sub" style={{ color: 'var(--text-3)', padding: '16px 0' }}>Log nog een keer voor een grafiek.</p>}
          </div>

          {/* historie */}
          <div className="anim-up d3">
            <div style={{ padding: '4px 4px 10px' }}><Eyebrow icon="clock">Historie</Eyebrow></div>
            <div className="stack" style={{ '--stack': '8px' } as React.CSSProperties}>
              {newestFirst.map((e, i) => {
                const next = newestFirst[i + 1]
                const d = next ? Math.round((e.gewicht - next.gewicht) * 10) / 10 : 0
                return (
                  <div key={e.datum} className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 15px' }}>
                    <span className="num" style={{ fontSize: 16, width: 70 }}>{nl(e.gewicht)}<span style={{ fontSize: 11, color: 'var(--text-3)' }}>kg</span></span>
                    <span className="sub" style={{ flex: 1, color: 'var(--text-3)' }}>{fmt(e.datum)}</span>
                    {next && d !== 0 && (
                      <WeightDelta d={d} goal={goal} />
                    )}
                    <button className="icon-btn" onClick={() => remove(e.datum)} style={{ width: 30, height: 30, color: 'var(--text-4)' }} title="Verwijderen">
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
