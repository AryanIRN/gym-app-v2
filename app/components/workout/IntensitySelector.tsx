import { THEME } from '@/lib/theme'

type Level = 'easy' | 'solid' | 'fail' | null

export function IntensitySelector({ value, onChange }: { value: Level, onChange: (v: Level) => void }) {
  const configs = [
    { id: 'easy', label: 'Easy 🟢', color: 'green' },
    { id: 'solid', label: 'Solid 🟡', color: 'amber' },
    { id: 'fail', label: 'Failure 🔴', color: 'red' },
  ]

  return (
    <div className="flex gap-2">
      {configs.map((cfg) => (
        <button
          key={cfg.id}
          type="button"
          onClick={() => onChange(value === cfg.id ? null : cfg.id as Level)}
          className={`flex-1 py-2 rounded-xl text-[9px] font-black uppercase transition-all border 
            ${value === cfg.id 
              ? `bg-${cfg.color}-500/20 text-${cfg.color}-400 border-${cfg.color}-500/50` 
              : 'bg-white/5 text-zinc-600 border-transparent hover:bg-white/10'}`}
        >
          {cfg.label}
        </button>
      ))}
    </div>
  )
}