'use client'
import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'
import { useBackHandler } from '@/app/hooks/useBackHandler'

interface PRCardProps {
  exercise: string
  /** kg, of bij een oefening zonder gewicht het aantal reps */
  value: number
  unit?: 'kg' | 'reps'
  reps: number
  date: string
  onClose: () => void
}

export default function PRCard({ exercise, value, unit = 'kg', reps, date, onClose }: PRCardProps) {
  useBackHandler(true, onClose)
  const cardRef = useRef<HTMLDivElement>(null)
  // Guard against bad rep values (e.g. a stray negative) — only show a sensible count.
  const safeReps = Number.isFinite(reps) && reps > 0 ? Math.round(reps) : null

  const downloadImage = async () => {
    if (cardRef.current === null) return
    // pas laden bij delen: houdt de library uit de start-bundle
    const { toPng } = await import('html-to-image')
    const dataUrl = await toPng(cardRef.current, { cacheBust: true })
    const link = document.createElement('a')
    link.download = `TITAN-PR-${exercise}.png`
    link.href = dataUrl
    link.click()
  }

  // Rendered through a portal so no transformed/blurred ancestor can trap the
  // fixed overlay — guarantees a true full-screen celebration.
  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: 18, padding: 24,
        background: 'rgba(8,8,10,0.94)',
        backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
      }}
    >
      {/* the celebration — also the shareable capture target */}
      <div
        ref={cardRef}
        className="anim-pop"
        style={{
          width: '100%', maxWidth: 340,
          borderRadius: 'var(--r-card)', padding: '34px 26px',
          textAlign: 'center', position: 'relative', overflow: 'hidden',
          background: 'linear-gradient(165deg, rgba(245,180,60,0.16), rgba(245,180,60,0.02) 55%), var(--bg-2)',
          border: '1px solid rgba(245,180,60,0.28)',
          boxShadow: '0 0 80px var(--gold-glow)',
        }}
      >
        {/* glow decoration */}
        <div
          style={{
            position: 'absolute', top: '-22%', right: '-22%',
            width: 240, height: 240, borderRadius: '50%',
            background: 'var(--gold-glow)', filter: 'blur(80px)', opacity: 0.55, pointerEvents: 'none',
          }}
        />

        <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 13 }}>
          <div
            style={{
              width: 84, height: 84, borderRadius: 24,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'var(--gold-soft)', border: '1px solid rgba(245,180,60,0.3)',
              boxShadow: '0 0 50px var(--gold-glow)',
            }}
          >
            <Icon name="trophy" size={42} color="var(--gold-text)" stroke={1.7} />
          </div>

          <span className="eyebrow" style={{ color: 'var(--gold-text)', letterSpacing: '0.25em' }}>Nieuw record</span>

          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 8 }}>
            <span className="num" style={{ fontSize: 'clamp(64px, 21vw, 88px)', lineHeight: 0.85, color: 'var(--gold-text)' }}>{nl(value)}</span>
            <span className="num" style={{ fontSize: 28, color: 'var(--gold-2)' }}>{unit}</span>
          </div>

          {safeReps && unit === 'kg' && (
            <div
              className="num"
              style={{
                padding: '5px 14px', borderRadius: 999, fontSize: 14,
                background: 'var(--gold-soft)', border: '1px solid rgba(245,180,60,0.25)', color: 'var(--gold-2)',
              }}
            >
              × {safeReps}
            </div>
          )}

          <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
            <h2 className="h1" style={{ color: 'var(--text)' }}>{exercise}</h2>
            <p className="sub muted">je beste ooit · {date}</p>
          </div>

          <span className="num" style={{ marginTop: 8, fontSize: 15, letterSpacing: '0.3em', color: 'var(--text-4)' }}>TITAN</span>
        </div>
      </div>

      {/* controls (not part of the captured image) */}
      <div style={{ width: '100%', maxWidth: 340, display: 'flex', gap: 10 }}>
        <button onClick={downloadImage} className="btn btn-ghost" style={{ flex: 1 }}>
          <Icon name="trophy" size={17} /> Download
        </button>
        <button onClick={onClose} className="btn" style={{ flex: 2, background: 'var(--gold)', color: '#1A0C04' }}>
          Doorgaan
        </button>
      </div>
    </div>,
    document.body,
  )
}
