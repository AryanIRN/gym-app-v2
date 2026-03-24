'use client'
import { CheckCircle2, Zap, Flame, XCircle } from 'lucide-react'

// Update het type zodat 'failed' ook mag
type Level = 'easy' | 'solid' | 'fail' | 'failed' | null

export function IntensitySelector({ value, onChange }: { value: Level, onChange: (v: Level) => void }) {
  const configs = [
    { 
      id: 'easy', 
      label: 'Easy', 
      icon: <CheckCircle2 size={12} />, 
      border: 'border-green-500/50', 
      bg: 'bg-green-500/20', 
      text: 'text-green-400' 
    },
    { 
      id: 'solid', 
      label: 'Solid', 
      icon: <Zap size={12} />, 
      border: 'border-amber-500/50', 
      bg: 'bg-amber-500/20', 
      text: 'text-amber-400' 
    },
    { 
      id: 'fail', 
      label: 'Failure', 
      icon: <Flame size={12} />, 
      border: 'border-red-500/50', 
      bg: 'bg-red-500/20', 
      text: 'text-red-400' 
    },
    { 
      id: 'failed', 
      label: 'Mislukt', 
      icon: <XCircle size={12} />, 
      border: 'border-neutral-500/50', 
      bg: 'bg-neutral-500/20', 
      text: 'text-neutral-400' 
    },
  ]

  return (
    <div className="flex gap-2">
      {configs.map((cfg) => (
        <button
          key={cfg.id}
          type="button"
          onClick={() => onChange(value === cfg.id ? null : cfg.id as Level)}
          className={`flex-1 py-2.5 rounded-xl text-[9px] font-black uppercase transition-all border flex items-center justify-center gap-1.5
            ${value === cfg.id 
              ? `${cfg.bg} ${cfg.text} ${cfg.border} shadow-[0_0_15px_rgba(0,0,0,0.2)]` 
              : 'bg-white/5 text-neutral-600 border-transparent hover:bg-white/10 hover:text-neutral-400'}`}
        >
          {cfg.icon}
          <span>{cfg.label}</span>
        </button>
      ))}
    </div>
  )
}