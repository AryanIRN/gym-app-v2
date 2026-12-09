'use client'

import { Icon, Eyebrow } from '@/app/components/ui/titan'
import { nl } from '@/lib/format'
import { useBackHandler } from '@/app/hooks/useBackHandler'

interface WarmupWizardProps {
  targetWeight: number
  onClose: () => void
}

export default function WarmupWizard({ targetWeight, onClose }: WarmupWizardProps) {
  useBackHandler(true, onClose)
  const steps = [
      { label: 'Bar Warm Up',   pct: 0,    weight: 20, reps: 20 },
      { label: 'Flow Warm Up',  pct: 0.40, weight: Math.round((targetWeight * 0.40) / 2.5) * 2.5, reps: 10 },
      { label: 'Prep Warm Up',  pct: 0.60, weight: Math.round((targetWeight * 0.60) / 2.5) * 2.5, reps: 5 },
      { label: 'Ramp Warm Up',  pct: 0.80, weight: Math.round((targetWeight * 0.80) / 2.5) * 2.5, reps: 3 },
      { label: 'Prime Warm Up', pct: 0.90, weight: Math.round((targetWeight * 0.90) / 2.5) * 2.5, reps: 1 },
  ].filter(s => s.weight < targetWeight && s.weight > 0)

  // Filter dubbele gewichten eruit
  const uniqueSteps = steps.filter((s, i, self) =>
      i === self.findIndex((t) => (t.weight === s.weight))
  )

  return (
      <div
          className="card anim-pop"
          style={{
              marginBottom: 16,
              borderColor: 'var(--gold-soft)',
              background: 'linear-gradient(155deg, rgba(245,180,60,0.08), rgba(245,180,60,0.015) 60%), var(--surface)',
          }}
      >
          {/* header */}
          <div
              style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  gap: 12, paddingBottom: 14, marginBottom: 14, borderBottom: '1px solid var(--line)',
              }}
          >
              <div>
                  <Eyebrow icon="flame" color="var(--gold-text)">Opwarmschema</Eyebrow>
                  <p className="sub" style={{ marginTop: 4, color: 'var(--text-3)' }}>
                      Doel: <span className="num" style={{ color: 'var(--text)' }}>{targetWeight}</span>
                      <span style={{ color: 'var(--text-3)' }}> kg</span>
                  </p>
              </div>
              <button className="icon-btn" onClick={onClose} aria-label="Sluiten">
                  <Icon name="x" size={16} />
              </button>
          </div>

          {/* warm-up steps */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {uniqueSteps.map((s, i) => (
                  <div
                      key={i}
                      style={{ display: 'flex', alignItems: 'center', gap: 12 }}
                  >
                      <div
                          className="set-tag warm"
                          style={{ cursor: 'default' }}
                          aria-hidden="true"
                      >
                          <span style={{ fontSize: 13 }}>{i + 1}</span>
                          {s.pct > 0 && (
                              <span style={{ fontSize: 8.5, fontWeight: 600, opacity: 0.85 }}>
                                  {Math.round(s.pct * 100)}%
                              </span>
                          )}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                          <p
                              className="eyebrow"
                              style={{ color: 'var(--gold-text)', fontSize: 9.5, letterSpacing: '0.12em' }}
                          >
                              {s.label}
                          </p>
                          <p className="sub" style={{ color: 'var(--text-3)', fontSize: 12 }}>
                              {s.pct > 0 ? `${Math.round(s.pct * 100)}% · ` : ''}{s.reps} reps
                          </p>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
                          <span className="num" style={{ fontSize: 20, color: 'var(--text)' }}>{nl(s.weight)}</span>
                          <span className="num" style={{ fontSize: 11, color: 'var(--text-3)' }}>kg</span>
                      </div>
                  </div>
              ))}

              {/* visuele overgang naar de werkset */}
              <div
                  style={{
                      display: 'flex', alignItems: 'center', gap: 12,
                      marginTop: 5, paddingTop: 12, borderTop: '1px dashed var(--line-strong)',
                  }}
              >
                  <div
                      className="set-tag"
                      style={{ cursor: 'default', opacity: 0.7 }}
                      aria-hidden="true"
                  >
                      <Icon name="target" size={16} color="var(--accent-text)" />
                  </div>
                  <p
                      className="eyebrow"
                      style={{ flex: 1, color: 'var(--accent-text)', fontSize: 9.5, letterSpacing: '0.12em' }}
                  >
                      Werkset
                  </p>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 3 }}>
                      <span className="num" style={{ fontSize: 20, color: 'var(--text)' }}>{targetWeight}</span>
                      <span className="num" style={{ fontSize: 11, color: 'var(--text-3)' }}>kg</span>
                  </div>
              </div>
          </div>
      </div>
  )
}
