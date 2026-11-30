'use client'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Icon } from '@/app/components/ui/titan'
import { CHANGELOG_VERSION } from '@/lib/changelog'

const SEEN_KEY = 'titan_intro_seen'
const WHATSNEW_KEY = 'titan_whatsnew_seen'

interface Step { icon: string; title: string; text: string; gold?: boolean }

const STEPS: Step[] = [
  { icon: 'home', title: 'Welkom bij TITAN', text: 'Je complete trainingsmaatje — log, volg en groei. Even rondleiden? Duurt 20 seconden.' },
  { icon: 'dumbbell', title: 'Log je sessies', text: 'Noteer sets, gewicht en reps: zelf loggen, of een schema starten dat je stap voor stap meeneemt. Werkt ook zonder bereik.' },
  { icon: 'calendar', title: 'Plan je week', text: 'Stel een weekdoel in, vul je schema in en zie je voortgang en streaks terug in de kalender.' },
  { icon: 'trophy', title: 'Volg je groei', text: 'De Codex toont je progressie per oefening, je persoonlijke records en je badges.', gold: true },
  { icon: 'hand', title: 'Train samen', text: 'Zie de trainingen en PR’s van je vrienden, geef ze een high-five en strijd om de weekranglijst.' },
  { icon: 'message', title: 'Je coach', text: 'Stelt schema’s voor en analyseert je training op basis van je echte data. Je vindt hem onder Coach.' },
  { icon: 'sparkles', title: 'Maak het van jou', text: 'Kies je thema, stel je War Room-doel in en ga ervoor. Tijd om te knallen.' },
]

export default function Onboarding() {
  const [open, setOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try { return !localStorage.getItem(SEEN_KEY) } catch { return false }
  })
  const [step, setStep] = useState(0)

  useEffect(() => {
    const manual = () => { setStep(0); setOpen(true) }
    window.addEventListener('titan-open-intro', manual)
    return () => window.removeEventListener('titan-open-intro', manual)
  }, [])

  const finish = () => {
    setOpen(false)
    try {
      localStorage.setItem(SEEN_KEY, '1')
      // nieuwe gebruiker niet meteen ook nog het changelog-scherm geven
      if (!localStorage.getItem(WHATSNEW_KEY)) localStorage.setItem(WHATSNEW_KEY, CHANGELOG_VERSION)
    } catch { /* ignore */ }
    // profiel-setup laten volgen op de intro
    window.dispatchEvent(new Event('titan-intro-done'))
  }

  const next = () => { if (step < STEPS.length - 1) setStep(step + 1); else finish() }
  const prev = () => { if (step > 0) setStep(step - 1) }

  if (!open || typeof document === 'undefined') return null
  const s = STEPS[step]
  const last = step === STEPS.length - 1
  const accent = s.gold ? 'var(--gold)' : 'var(--accent)'
  const accentSoft = s.gold ? 'var(--gold-soft)' : 'var(--accent-soft)'
  const accentLine = s.gold ? 'var(--gold-line)' : 'var(--accent-line)'
  const accentGlow = s.gold ? 'var(--gold-glow)' : 'var(--accent-glow)'

  return createPortal(
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 210,
        display: 'flex', flexDirection: 'column', padding: '24px',
        background: 'var(--bg)',
        backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
      }}
    >
      {/* skip */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', flexShrink: 0 }}>
        {!last && (
          <button onClick={finish} className="btn btn-ghost btn-sm">
            Overslaan
          </button>
        )}
      </div>

      {/* stap-inhoud */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            transition={{ duration: 0.28, ease: [0.22, 0.61, 0.36, 1] }}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', maxWidth: 340 }}
          >
            <div style={{
              width: 96, height: 96, borderRadius: 28, marginBottom: 26,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: accentSoft, border: `1px solid ${accentLine}`,
              boxShadow: `0 0 60px ${accentGlow}`,
            }}>
              <Icon name={s.icon} size={46} color={accent} stroke={1.7} />
            </div>
            <h1 className="h1">{s.title}</h1>
            <p className="sub" style={{ color: 'var(--text-2)', marginTop: 12, lineHeight: 1.5, fontSize: 14.5 }}>{s.text}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* voortgang + navigatie */}
      <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 18, paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 7 }}>
          {STEPS.map((_, i) => (
            <span
              key={i}
              onClick={() => setStep(i)}
              style={{
                width: i === step ? 22 : 7, height: 7, borderRadius: 999, cursor: 'pointer',
                background: i === step ? accent : 'var(--surface-3)',
                transition: 'all .25s var(--ease)',
              }}
            />
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {step > 0 && (
            <button onClick={prev} className="btn btn-ghost" style={{ flex: 1 }}>
              <Icon name="chevL" size={16} /> Vorige
            </button>
          )}
          <button
            onClick={next}
            className="btn btn-lg"
            style={{ flex: 2, background: accent, color: s.gold ? 'var(--on-gold)' : 'var(--on-accent)' }}
          >
            {last ? 'Aan de slag' : <>Volgende <Icon name="chevR" size={16} /></>}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
