'use client'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '@/app/components/ui/titan'
import { CHANGELOG, CHANGELOG_VERSION } from '@/lib/changelog'
import { useBackHandler } from '@/app/hooks/useBackHandler'

const SEEN_KEY = 'titan_whatsnew_seen'

/**
 * "Wat is er nieuw"-scherm. Verschijnt automatisch na een update (wanneer de
 * lokaal opgeslagen versie afwijkt van CHANGELOG_VERSION) en is ook handmatig
 * te openen via het titan-open-whatsnew event (vanuit Instellingen). Via een
 * portal naar body zodat geen getransformeerde voorouder de overlay vangt.
 */
export default function WhatsNew() {
  const [open, setOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      // nieuwe gebruikers krijgen eerst de intro, niet het changelog
      if (!localStorage.getItem('titan_intro_seen')) return false
      return localStorage.getItem(SEEN_KEY) !== CHANGELOG_VERSION
    } catch { return false }
  })

  useEffect(() => {
    const manual = () => setOpen(true)
    window.addEventListener('titan-open-whatsnew', manual)
    return () => window.removeEventListener('titan-open-whatsnew', manual)
  }, [])

  const close = () => {
    setOpen(false)
    try { localStorage.setItem(SEEN_KEY, CHANGELOG_VERSION) } catch { /* ignore */ }
  }

  useBackHandler(open, close)

  if (!open || typeof document === 'undefined') return null
  const entry = CHANGELOG[0]
  if (!entry) return null

  return createPortal(
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 22,
        background: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
      }}
      onClick={close}
    >
      <div
        className="anim-pop"
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: 380, maxHeight: '82vh',
          display: 'flex', flexDirection: 'column',
          borderRadius: 'var(--r-card)', overflow: 'hidden',
          background: 'linear-gradient(165deg, var(--accent-soft), transparent 45%), var(--bg-2)',
          border: '1px solid var(--accent-line)',
          boxShadow: '0 0 70px var(--accent-glow)',
        }}
      >
        {/* header */}
        <div style={{ padding: '26px 24px 18px', textAlign: 'center', position: 'relative', flexShrink: 0 }}>
          <div style={{
            position: 'absolute', top: '-30%', left: '50%', transform: 'translateX(-50%)',
            width: 220, height: 180, borderRadius: '50%',
            background: 'var(--accent-glow)', filter: 'blur(70px)', opacity: 0.4, pointerEvents: 'none',
          }} />
          <div style={{ position: 'relative' }}>
            <div style={{
              width: 60, height: 60, borderRadius: 18, margin: '0 auto 12px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: 'var(--accent-soft)', border: '1px solid var(--accent-line)',
              boxShadow: '0 0 36px var(--accent-glow)',
            }}>
              <Icon name="sparkles" size={28} color="var(--accent-text)" />
            </div>
            <h2 className="h1">Wat is er nieuw</h2>
            <p className="sub" style={{ color: 'var(--text-3)', marginTop: 4 }}>Versie {entry.version} · {entry.date}</p>
          </div>
        </div>

        {/* scrollbare inhoud */}
        <div className="scroll" style={{ padding: '0 22px 8px', flex: 1 }}>
          {entry.features.length > 0 && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '6px 0 12px' }}>
                <Icon name="sparkles" size={14} color="var(--accent-text)" />
                <span className="eyebrow" style={{ color: 'var(--accent-text)' }}>Nieuw</span>
              </div>
              <div className="stack" style={{ ['--stack' as string]: '11px' }}>
                {entry.features.map((f, i) => (
                  <div key={i} style={{ display: 'flex', gap: 11, alignItems: 'flex-start' }}>
                    <span style={{
                      width: 7, height: 7, borderRadius: 999, marginTop: 6, flexShrink: 0,
                      background: 'var(--accent)', boxShadow: '0 0 8px var(--accent-glow)',
                    }} />
                    <p className="sub" style={{ color: 'var(--text)', lineHeight: 1.45 }}>{f}</p>
                  </div>
                ))}
              </div>
            </>
          )}

          {entry.fixes.length > 0 && (
            <>
              <div className="hr" style={{ margin: '18px 0 14px' }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Icon name="check" size={14} color="var(--text-3)" />
                <span className="eyebrow">Verbeteringen</span>
              </div>
              <div className="stack" style={{ ['--stack' as string]: '10px' }}>
                {entry.fixes.map((f, i) => (
                  <div key={i} style={{ display: 'flex', gap: 11, alignItems: 'flex-start' }}>
                    <Icon name="check" size={13} color="var(--green-text)" style={{ marginTop: 3, flexShrink: 0 }} />
                    <p className="sub" style={{ color: 'var(--text-2)', lineHeight: 1.45 }}>{f}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* actie */}
        <div style={{ padding: '14px 22px calc(18px + env(safe-area-inset-bottom))', flexShrink: 0 }}>
          <button className="btn btn-primary btn-block btn-lg" onClick={close}>
            Te gek! 🔥
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
