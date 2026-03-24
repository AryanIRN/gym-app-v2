'use client'
import { useState, useRef, useEffect } from 'react'
import { useDragControls, Reorder } from 'framer-motion'
import { THEME } from '@/lib/theme'
import { 
  Trophy, 
  Flame, 
  Zap, 
  TrendingDown, 
  Dumbbell,
  GripVertical,
  X
} from 'lucide-react'

interface SetRowProps {
  index: number
  set: { id: string; gewicht: number | string; reps: number | string; type?: string }
  ghost: { gewicht: number; reps: number } | null
  onChange: (updatedSet: any) => void
  onRemove: () => void
  showRemove: boolean
}

export function SetRow({ index, set, ghost, onChange, onRemove, showRemove }: SetRowProps) {
  const controls = useDragControls()
  const [showTypeMenu, setShowTypeMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowTypeMenu(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleWeightChange = (val: string) => {
    if (val === '') onChange({ ...set, gewicht: '' })
    else { const parsed = parseFloat(val); onChange({ ...set, gewicht: isNaN(parsed) ? '' : parsed }) }
  }

  const handleRepsChange = (val: string) => {
    if (val === '') onChange({ ...set, reps: '' })
    else { const parsed = parseFloat(val); onChange({ ...set, reps: isNaN(parsed) ? '' : parsed }) }
  }

  const setType = (t: string | undefined) => {
    onChange({ ...set, type: t })
    setShowTypeMenu(false)
  }

  // --- 1RM BEREKENING (Brzycki) ---
  const weight = parseFloat(set.gewicht as string)
  const reps = parseFloat(set.reps as string)
  const estimated1RM = (weight > 0 && reps > 0 && set.type !== 'warmup') 
    ? Math.round(weight * (36 / (37 - Math.min(reps, 36)))) 
    : null

  // --- STYLING & ICON LOGICA ---
  const getTypeConfig = () => {
    switch(set.type) {
      case 'warmup': 
        return { label: 'W', icon: <Flame size={12} />, color: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-500/20" }
      case 'backoff': 
        return { label: 'B', icon: <TrendingDown size={12} />, color: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" }
      case 'dropset': 
        return { label: 'D', icon: <Zap size={12} />, color: "text-purple-400", bg: "bg-purple-500/10", border: "border-purple-500/20" }
      case 'pr': 
        return { label: '★', icon: <Trophy size={12} />, color: "text-amber-400", bg: "bg-amber-500/20", border: "border-amber-500/40" }
      default: 
        return { label: index + 1, icon: <Dumbbell size={12} />, color: "text-primary", bg: "bg-primary/10", border: "border-primary/20" }
    }
  }

  const config = getTypeConfig()

  return (
    <Reorder.Item value={set} id={set.id} dragListener={false} dragControls={controls} className="relative z-0">
      <div className={`w-full flex gap-1.5 items-center animate-in slide-in-from-left-2 duration-300 ${showTypeMenu ? 'z-50' : 'z-0'}`}>
        
        {/* Drag Handle */}
        <div className="text-neutral-700 cursor-grab active:cursor-grabbing p-1.5 touch-none" onPointerDown={(e) => controls.start(e)}>
            <GripVertical size={14} className="opacity-30" />
        </div>

        {/* Type Selector Button */}
        <div className="relative shrink-0" ref={menuRef}>
            <button 
                type="button" 
                onClick={() => setShowTypeMenu(!showTypeMenu)}
                className={`w-9 h-11 flex flex-col items-center justify-center rounded-lg border transition-all ${config.bg} ${config.border} ${config.color} hover:bg-white/5`}
            >
                <span className="text-[10px] font-black">{config.label}</span>
                {set.type && set.type !== 'work' && <span className="mt-0.5">{config.icon}</span>}
            </button>
            
            {showTypeMenu && (
            <>
                <div className="fixed inset-0 z-40" onClick={() => setShowTypeMenu(false)} />
                <div className="absolute left-0 top-12 z-50 flex flex-col gap-1 bg-neutral-900 border border-white/10 p-1.5 rounded-xl shadow-2xl min-w-[150px] animate-in zoom-in-95 duration-100">
                    
                    {/* 1. WARMUP */}
                    <button type="button" onClick={() => setType('warmup')} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-left transition-colors">
                        <span className="w-6 h-6 flex items-center justify-center rounded bg-amber-500/10 text-amber-500"><Flame size={12} /></span>
                        <span className="text-[10px] font-bold text-amber-500 uppercase tracking-tight">Warm-up</span>
                    </button>

                    {/* 2. WORKING SET */}
                    <button type="button" onClick={() => setType('work')} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-left transition-colors">
                        <span className="w-6 h-6 flex items-center justify-center rounded bg-primary/10 text-primary text-[10px] font-black">{index + 1}</span>
                        <span className="text-[10px] font-bold text-primary uppercase tracking-tight">Working Set</span>
                    </button>

                    {/* 3. BACK-OFF */}
                    <button type="button" onClick={() => setType('backoff')} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-left transition-colors">
                        <span className="w-6 h-6 flex items-center justify-center rounded bg-blue-500/10 text-blue-400"><TrendingDown size={12} /></span>
                        <span className="text-[10px] font-bold text-blue-400 uppercase tracking-tight">Back-off</span>
                    </button>

                    {/* 4. DROP SET */}
                    <button type="button" onClick={() => setType('dropset')} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-left transition-colors">
                        <span className="w-6 h-6 flex items-center justify-center rounded bg-purple-500/10 text-purple-400"><Zap size={12} /></span>
                        <span className="text-[10px] font-bold text-purple-400 uppercase tracking-tight">Drop Set</span>
                    </button>

                    <div className="h-px bg-white/5 my-1" />

                    {/* 5. PR ATTEMPT */}
                    <button type="button" onClick={() => setType('pr')} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-amber-500/10 text-left transition-colors group">
                        <span className="w-6 h-6 flex items-center justify-center rounded bg-amber-500/10 text-amber-500 group-hover:scale-110 transition-transform"><Trophy size={12} /></span>
                        <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest">PR Attempt</span>
                    </button>
                </div>
            </>
            )}
        </div>
        
        {/* Weight Input */}
        <div className="relative flex-1 min-w-[70px]">
            <input 
                type="number" 
                inputMode="decimal"
                placeholder={ghost?.gewicht ? `${ghost.gewicht}` : "0"} 
                value={set.gewicht} 
                onChange={e => handleWeightChange(e.target.value)} 
                className={`${THEME.input} h-11 text-center font-black pr-2 w-full transition-all border-white/10 text-white focus:border-primary/50 placeholder:text-neutral-700`} 
            />
            {estimated1RM && (
                <div className="absolute -top-2 right-1 bg-primary text-white text-[7px] font-black px-1.5 py-0.5 rounded shadow-[0_0_10px_rgba(var(--primary),0.3)] animate-in fade-in zoom-in duration-300 pointer-events-none">
                    1RM: {estimated1RM}kg
                </div>
            )}
        </div>

        {/* Reps Input */}
        <div className="relative flex-1 min-w-[70px]">
            <input 
                type="number" 
                inputMode="numeric"
                placeholder={ghost?.reps ? `${ghost.reps}` : "0"} 
                value={set.reps} 
                onChange={e => handleRepsChange(e.target.value)} 
                className={`${THEME.input} h-11 text-center font-black w-full transition-all border-white/10 text-white focus:border-primary/50 placeholder:text-neutral-700`} 
            />
        </div>
        
        {/* Remove Button */}
        {showRemove && (
            <button type="button" onClick={onRemove} className="h-11 w-8 flex items-center justify-center text-neutral-800 hover:text-red-500 transition-colors">
                <X size={16} />
            </button>
        )}
      </div>
    </Reorder.Item>
  )
}