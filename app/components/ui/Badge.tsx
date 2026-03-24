import { ReactNode } from 'react'
import {
  XCircle,
  CheckCircle2,
  Zap,
  Flame,
  Trophy,
  TrendingDown,
  Dumbbell
} from 'lucide-react'

export type BadgeVariant = 
  | 'failed' 
  | 'easy' 
  | 'solid' 
  | 'warmup' 
  | 'pr' 
  | 'pr-failed' 
  | 'backoff' 
  | 'dropset' 
  | 'working'

interface BadgeProps {
  variant: BadgeVariant
  className?: string
  children?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  isStatusOnly?: boolean
}

export function Badge({ variant, className = '', children, size = 'md', isStatusOnly = false }: BadgeProps) {
  const sizeClasses = {
    sm: 'text-[7px] px-1.5 py-0.5',
    md: 'text-[8px] px-2 py-0.5',
    lg: 'text-[9px] px-2 py-0.5',
  }
  
  let baseClasses = `flex items-center gap-1 ${sizeClasses[size]} rounded uppercase tracking-wider w-fit`
  let variantClasses = ""
  let defaultIcon = null
  let defaultText = ""

  switch (variant) {
    // --- INTENSITY / STATUS (kan op de hele log OF per set zijn) ---
    case 'failed':
      variantClasses = "bg-red-500/10 text-red-500 font-black" + (!isStatusOnly ? " border border-red-500/20" : "")
      defaultIcon = !isStatusOnly ? <XCircle size={10} /> : null
      defaultText = "Mislukt"
      break
    case 'easy':
      variantClasses = "bg-green-500/10 text-green-400 font-black" + (!isStatusOnly ? " border border-green-500/20" : "")
      defaultIcon = !isStatusOnly ? <CheckCircle2 size={10} /> : null
      defaultText = "Easy"
      break
    case 'solid':
      variantClasses = "bg-blue-500/10 text-blue-400 font-black" + (!isStatusOnly ? " border border-blue-500/20" : "")
      defaultIcon = !isStatusOnly ? <Zap size={10} /> : null
      defaultText = "Solid"
      break

    // --- SET TYPES ---
    case 'warmup':
      variantClasses = "bg-amber-500/5 text-amber-500/60 border border-amber-500/10 font-bold"
      defaultIcon = <Flame size={8} />
      defaultText = "Warm-up"
      break
    case 'pr':
      variantClasses = "bg-orange-500/20 text-orange-500 border border-orange-500/50 shadow-[0_0_10px_rgba(249,115,22,0.3)] animate-pulse font-black"
      defaultIcon = <Trophy size={8} />
      defaultText = "PR Attempt"
      break
    case 'pr-failed':
      variantClasses = "bg-neutral-800/50 text-neutral-500 border border-neutral-700 font-black"
      defaultIcon = <Trophy size={8} />
      defaultText = "FAIL"
      break
    case 'backoff':
      variantClasses = "bg-blue-500/5 text-blue-400/60 border border-blue-500/10 font-bold"
      defaultIcon = <TrendingDown size={10} />
      defaultText = "Back-off"
      break
    case 'dropset':
      variantClasses = "bg-purple-500/5 text-purple-400/60 border border-purple-500/10 font-bold"
      defaultIcon = <Zap size={10} />
      defaultText = "Drop Set"
      break
    case 'working':
      variantClasses = "bg-primary/5 text-primary/60 border border-primary/10 font-bold"
      defaultIcon = <Dumbbell size={10} />
      defaultText = "Working Set"
      break
  }

  return (
    <span className={`${baseClasses} ${variantClasses} ${className}`}>
      {defaultIcon}
      {children || defaultText}
    </span>
  )
}
