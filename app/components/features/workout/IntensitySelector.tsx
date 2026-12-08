'use client'
import { Icon } from '@/app/components/ui/titan'
import type { CSSProperties, ReactNode } from 'react'

// Update het type zodat 'failed' ook mag
type Level = 'easy' | 'solid' | 'fail' | 'failed' | null

type OptionConfig = {
  id: Exclude<Level, null>
  label: string
  icon: ReactNode
  color: string
}

export function IntensitySelector({ value, onChange }: { value: Level, onChange: (v: Level) => void }) {
  const configs: OptionConfig[] = [
    { id: 'easy', label: 'Makkelijk', icon: <Icon name="checkCircle" size={12} />, color: 'var(--green)' },
    { id: 'solid', label: 'Goed', icon: <Icon name="zap" size={12} />, color: 'var(--gold-text)' },
    { id: 'fail', label: 'Tot Falen', icon: <Icon name="flame" size={12} />, color: 'var(--red)' },
  ]

  return (
    <div className="flex gap-2">
      {configs.map((cfg) => {
        const selected = value === cfg.id
        const style: CSSProperties = selected
          ? {
              flex: 1,
              justifyContent: 'center',
              background: `color-mix(in oklab, ${cfg.color} 16%, transparent)`,
              color: cfg.color,
              borderColor: `color-mix(in oklab, ${cfg.color} 35%, transparent)`,
            }
          : {
              flex: 1,
              justifyContent: 'center',
              background: 'var(--surface-2)',
              color: 'var(--text-3)',
              borderColor: 'transparent',
            }

        return (
          <button
            key={cfg.id}
            type="button"
            className="chip"
            style={style}
            onClick={() => onChange(selected ? null : cfg.id)}
          >
            {cfg.icon}
            <span>{cfg.label}</span>
          </button>
        )
      })}
    </div>
  )
}
