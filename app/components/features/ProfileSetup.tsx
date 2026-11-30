'use client'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '@/lib/supabase'
import { Icon } from '@/app/components/ui/titan'
import { useToast } from '@/app/components/ui/Toast'

const DONE_KEY = 'titan_setup_done'
const INTRO_KEY = 'titan_intro_seen'

const inputStyle: React.CSSProperties = {
  width: '100%', background: 'var(--surface-2)', border: '1px solid var(--line)',
  borderRadius: 12, padding: '12px 14px', color: 'var(--text)', fontSize: 16,
  fontFamily: 'var(--font-ui)', outline: 'none', textAlign: 'center',
}

/**
 * Korte profiel-setup na de intro: bevestig je naam, vul je lichaamsgewicht
 * in en kies een weekdoel. Schrijft via upsert naar user_bio (maakt de rij
 * aan als die nog niet bestaat) — geen migratie nodig.
 */
export default function ProfileSetup({
  currentUser, onWeeklyGoal,
}: {
  currentUser: string
  onWeeklyGoal?: (goal: number) => void
}) {
  const [open, setOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try { return !!localStorage.getItem(INTRO_KEY) && !localStorage.getItem(DONE_KEY) } catch { return false }
  })
  const [weight, setWeight] = useState('')
  const [goal, setGoal] = useState(4)
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  // open na het afronden van de intro (nieuwe gebruiker) of handmatig
  useEffect(() => {
    const afterIntro = () => { try { if (!localStorage.getItem(DONE_KEY)) setOpen(true) } catch { setOpen(true) } }
    const manual = () => setOpen(true)
    window.addEventListener('titan-intro-done', afterIntro)
    window.addEventListener('titan-open-setup', manual)
    return () => {
      window.removeEventListener('titan-intro-done', afterIntro)
      window.removeEventListener('titan-open-setup', manual)
    }
  }, [])

  // bestaande bio voorvullen zodra het scherm opent
  useEffect(() => {
    if (!open || !currentUser) return
    let cancelled = false
    supabase.from('user_bio').select('weekly_goal, current_weight').eq('username', currentUser).maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return
        if (data.current_weight != null) setWeight(String(data.current_weight))
        if (data.weekly_goal != null) setGoal(data.weekly_goal)
      })
    return () => { cancelled = true }
  }, [open, currentUser])

  const finish = (saved: boolean) => {
    setOpen(false)
    try { localStorage.setItem(DONE_KEY, '1') } catch { /* ignore */ }
    if (saved) toast({ message: 'Profiel ingesteld — laten we knallen! 💪' })
  }

  const save = async () => {
    if (saving) return
    setSaving(true)
    const w = weight.trim() === '' ? null : Number(weight.replace(',', '.'))
    const { error } = await supabase
      .from('user_bio')
      .upsert({ username: currentUser, weekly_goal: goal, current_weight: w }, { onConflict: 'username' })
    setSaving(false)
    if (error) { toast({ message: 'Opslaan mislukt — probeer opnieuw' }); return }
    onWeeklyGoal?.(goal)
    finish(true)
  }

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 208,
        display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 24,
        background: 'rgba(7,7,10,0.95)',
        backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
      }}
    >
      <div className="anim-pop" style={{ width: '100%', maxWidth: 360, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 26 }}>
          <div style={{
            width: 72, height: 72, borderRadius: 22, margin: '0 auto 16px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'var(--accent-soft)', border: '1px solid var(--accent-line)',
            boxShadow: '0 0 44px var(--accent-glow)',
          }}>
            <Icon name="user" size={32} color="var(--accent-text)" />
          </div>
          <h1 className="h1" style={{ fontSize: 26 }}>Hoi {currentUser}!</h1>
          <p className="sub" style={{ color: 'var(--text-2)', marginTop: 8 }}>
            Even kort instellen, dan staat alles klaar.
          </p>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <p className="stat-label" style={{ marginBottom: 9, textAlign: 'center' }}>Lichaamsgewicht (kg)</p>
            <input
              type="number"
              inputMode="decimal"
              placeholder="bv. 80"
              value={weight}
              onChange={e => setWeight(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div>
            <p className="stat-label" style={{ marginBottom: 9, textAlign: 'center' }}>Sessies per week</p>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
              <button className="icon-btn" onClick={() => setGoal(Math.max(1, goal - 1))} disabled={goal <= 1}>
                <Icon name="minus" size={18} />
              </button>
              <span className="num" style={{ fontSize: 34, width: 40, textAlign: 'center' }}>{goal}</span>
              <button
                className="icon-btn"
                onClick={() => setGoal(Math.min(7, goal + 1))}
                disabled={goal >= 7}
                style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-line)', color: 'var(--accent-text)' }}
              >
                <Icon name="plus" size={18} />
              </button>
            </div>
          </div>
        </div>

        <button
          onClick={save}
          disabled={saving}
          className="btn btn-primary btn-block btn-lg"
          style={{ marginTop: 16, opacity: saving ? 0.7 : 1 }}
        >
          {saving ? 'Opslaan…' : 'Klaar, aan de slag'}
        </button>
        <button
          onClick={() => finish(false)}
          className="btn btn-ghost btn-block"
          style={{ marginTop: 10, background: 'transparent', color: 'var(--text-3)' }}
        >
          Later instellen
        </button>
      </div>
    </div>,
    document.body,
  )
}
