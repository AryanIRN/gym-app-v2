'use client'
import { useSyncExternalStore } from 'react'
import { Icon } from '@/app/components/ui/titan'
import { extendRest, getRest, getServerRest, startRest, stopRest, subscribeRest } from '@/lib/restTimer'

/** 90 → "1:30" */
export const fmtRest = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`

/** De lopende rust; de tijd zelf loopt in lib/restTimer, los van welk scherm open staat. */
export const useRest = () => useSyncExternalStore(subscribeRest, getRest, getServerRest)

export default function RestTimer() {
  const { active: isActive, seconds, total } = useRest()

  if (!isActive) {
    return (
      <div className="rest-row">
        <span className="rest-label"><Icon name="timer" size={14} /> Rust</span>
        <div style={{ display: 'flex', gap: 6, flex: 1 }}>
          {[60, 90, 120, 180].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => startRest(t)}
              className="chip"
              style={{ flex: 1, justifyContent: 'center' }}
              aria-label={`Start rusttimer van ${t} seconden`}
            >
              <span className="num">{fmtRest(t)}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const remainingPct = total > 0 ? Math.max(0, Math.min(100, (seconds / total) * 100)) : 0

  return (
    <div
      style={{
        position: 'relative',
        marginBottom: 'var(--stack)',
        overflow: 'hidden',
        background: 'var(--surface)',
        border: '1px solid var(--accent-line)',
        borderRadius: 'var(--r-card)',
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      {/* thin top progress bar — width tracks remaining% */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          height: 3,
          width: `${remainingPct}%`,
          background: 'var(--accent)',
          transition: 'width .5s linear',
        }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 999,
            flexShrink: 0,
            background: 'var(--accent)',
            animation: 'pulse-dot 1s infinite',
          }}
        />
        <div style={{ minWidth: 0 }}>
          <p className="eyebrow" style={{ color: 'var(--accent-text)', marginBottom: 2 }}>Rust</p>
          <span className="num" style={{ fontSize: 26, lineHeight: 1, color: 'var(--text)' }} aria-live="polite">
            {fmtRest(seconds)}
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => extendRest(15)}
          aria-label="15 seconden erbij"
        >
          <Icon name="plus" size={15} />
          <span className="num">15</span>s
        </button>
        <button
          type="button"
          className="btn btn-soft btn-sm"
          onClick={stopRest}
        >
          Klaar
        </button>
      </div>
    </div>
  )
}
