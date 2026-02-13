'use client'
import { useState, useRef, useEffect } from 'react'
import { useDragControls, Reorder } from 'framer-motion'
import { THEME } from '@/lib/theme'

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

  // Sluit menu bij klik buiten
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

  // --- STYLING: HARDCODED & CONSISTENT ---
  let typeLabel = `${index + 1}`
  // Default: Work = Blauw/Primary
  let typeColor = "text-primary font-black"
  let borderType = "border-primary/20 bg-primary/10"
  
  if (set.type === 'warmup') {
      typeLabel = 'W'; 
      typeColor = "text-amber-500 font-black"; 
      borderType = "border-amber-500/20 bg-amber-500/10";
  } else if (set.type === 'backoff') {
      typeLabel = 'B'; 
      typeColor = "text-blue-400 font-black"; 
      borderType = "border-blue-500/20 bg-blue-500/10";
  } else if (set.type === 'dropset') {
      typeLabel = 'D'; 
      typeColor = "text-purple-400 font-black"; 
      borderType = "border-purple-500/20 bg-purple-500/10";
  } else if (set.type === 'pr') {
      typeLabel = '★'; 
      typeColor = "text-amber-500 font-black"; 
      borderType = "border-amber-500/20 bg-amber-500/10";
  }

  const inputStyle = "border-white/10 text-white focus:border-primary/50 placeholder:text-zinc-700"

  const estimated1RM = (parseFloat(set.gewicht as string) > 0 && parseFloat(set.reps as string) > 1 && set.type !== 'warmup') 
    ? Math.round(parseFloat(set.gewicht as string) * (1 + parseFloat(set.reps as string) / 30)) 
    : null

  return (
    <Reorder.Item value={set} id={set.id} dragListener={false} dragControls={controls} className="relative z-0">
        <div className={`w-full flex gap-1.5 items-center animate-in slide-in-from-left-2 duration-300 ${showTypeMenu ? 'z-50' : 'z-0'}`}>
        
        {/* GRIP */}
        <div className="text-zinc-700 cursor-grab active:cursor-grabbing p-1.5 touch-none" onPointerDown={(e) => controls.start(e)}>
            <svg width="6" height="10" viewBox="0 0 6 10" fill="currentColor" xmlns="http://www.w3.org/2000/svg" className="opacity-30">
                <circle cx="1" cy="1" r="1" /><circle cx="1" cy="5" r="1" /><circle cx="1" cy="9" r="1" /><circle cx="5" cy="1" r="1" /><circle cx="5" cy="5" r="1" /><circle cx="5" cy="9" r="1" />
            </svg>
        </div>

        {/* TYPE MENU (Badge) */}
        <div className="relative shrink-0" ref={menuRef}>
            <button type="button" onClick={() => setShowTypeMenu(!showTypeMenu)}
                className={`w-8 h-11 flex items-center justify-center text-[10px] rounded-lg border transition-colors ${borderType} ${typeColor} hover:bg-white/5`}
            >
                {typeLabel}
            </button>
            
            {showTypeMenu && (
            <>
                <div className="fixed inset-0 z-40" onClick={() => setShowTypeMenu(false)} />
                <div className="absolute left-0 top-12 z-50 flex flex-col gap-1 bg-zinc-900 border border-white/10 p-1.5 rounded-xl shadow-2xl min-w-[140px] animate-in zoom-in-95 duration-100">
                    <button type="button" onClick={() => setType('work')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left">
                        <span className="w-5 h-5 flex items-center justify-center rounded bg-primary/10 text-primary text-[9px] font-bold">#{index+1}</span>
                        <span className="text-[10px] font-bold text-primary">Working Set</span>
                    </button>
                    <button type="button" onClick={() => setType('pr')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left">
                        <span className="w-5 h-5 flex items-center justify-center rounded bg-amber-500/10 text-amber-500 text-[9px] font-bold">★</span>
                        <span className="text-[10px] font-bold text-amber-500 uppercase">PR Attempt</span>
                    </button>
                    <div className="h-px bg-white/5 my-1" />
                    <button type="button" onClick={() => setType('warmup')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left">
                        <span className="w-5 h-5 flex items-center justify-center rounded bg-amber-500/10 text-amber-500 text-[9px] font-bold">W</span>
                        <span className="text-[10px] font-bold text-amber-500">Warm-up</span>
                    </button>
                    <button type="button" onClick={() => setType('backoff')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left">
                        <span className="w-5 h-5 flex items-center justify-center rounded bg-blue-500/10 text-blue-400 text-[9px] font-bold">B</span>
                        <span className="text-[10px] font-bold text-blue-400">Back-off</span>
                    </button>
                    <button type="button" onClick={() => setType('dropset')} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5 text-left">
                        <span className="w-5 h-5 flex items-center justify-center rounded bg-purple-500/10 text-purple-400 text-[9px] font-bold">D</span>
                        <span className="text-[10px] font-bold text-purple-400">Drop Set</span>
                    </button>
                </div>
            </>
            )}
        </div>
        
        {/* GEWICHT INPUT */}
        <div className="relative flex-1 min-w-[70px]">
            <input type="number" placeholder={ghost?.gewicht ? `${ghost.gewicht}` : "KG"} value={set.gewicht} onChange={e => handleWeightChange(e.target.value)} className={`${THEME.input} h-11 text-center font-black pr-8 w-full transition-all ${inputStyle}`} />
            {estimated1RM && (
                <div className="absolute -top-2 right-1 bg-primary text-white text-[7px] font-black px-1.5 py-0.5 rounded shadow-lg">
                    1RM: {estimated1RM}
                </div>
            )}
        </div>

        {/* REPS INPUT */}
        <div className="relative flex-1 min-w-[70px]">
            <input type="number" placeholder={ghost?.reps ? `${ghost.reps}` : "Reps"} value={set.reps} onChange={e => handleRepsChange(e.target.value)} className={`${THEME.input} h-11 text-center font-black w-full transition-all ${inputStyle}`} />
        </div>
        
        {/* REMOVE BUTTON (Alleen tonen als > 1 set) */}
        {showRemove && (
            <div className="flex gap-1 shrink-0">
                <button type="button" onClick={onRemove} className="h-11 w-8 flex items-center justify-center text-zinc-700 hover:text-red-500 transition-colors">
                    ✕
                </button>
            </div>
        )}
        </div>
    </Reorder.Item>
  )
}