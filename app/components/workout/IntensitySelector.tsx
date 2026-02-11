'use client'

// Update het type zodat 'failed' ook mag
type Level = 'easy' | 'solid' | 'fail' | 'failed' | null

export function IntensitySelector({ value, onChange }: { value: Level, onChange: (v: Level) => void }) {
  const configs = [
    { id: 'easy', label: 'Easy 🟢', color: 'green', border: 'border-green-500/50', bg: 'bg-green-500/20', text: 'text-green-400' },
    { id: 'solid', label: 'Solid 🟡', color: 'amber', border: 'border-amber-500/50', bg: 'bg-amber-500/20', text: 'text-amber-400' },
    { id: 'fail', label: 'Failure 🔥', color: 'red', border: 'border-red-500/50', bg: 'bg-red-500/20', text: 'text-red-400' },
    { id: 'failed', label: 'Mislukt ❌', color: 'zinc', border: 'border-zinc-500/50', bg: 'bg-zinc-500/20', text: 'text-zinc-400' },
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
              ? `${cfg.bg} ${cfg.text} ${cfg.border}` 
              : 'bg-white/5 text-zinc-600 border-transparent hover:bg-white/10'}`}
        >
          {cfg.label}
        </button>
      ))}
    </div>
  )
}