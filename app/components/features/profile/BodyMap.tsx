'use client'
import type { MuscleId, MuscleStat } from '@/lib/muscles'
import { MUSCLE_LABEL } from '@/lib/muscles'
import { nl } from '@/lib/format'

/*
 * Gestileerd lichaam (viewBox 120×260). Linkerhelft wordt gespiegeld voor
 * rechts; middenstukken (buik, trapezius, onderrug) staan er één keer in.
 */

const SIL_LEFT = [
  'M30,48 C21,52 17,64 17,80 C16,92 15,100 14,108 C11,122 9,136 9,150 L19,151 C21,137 24,122 27,108 C30,96 32,82 33,66 Z',
  'M35,140 C33,168 35,196 39,212 C37,226 39,240 41,250 L53,250 C54,238 55,224 54,212 C57,192 59,166 60,142 Z',
]
const TORSO = 'M36,44 C44,40 76,40 84,44 C90,47 92,54 90,64 C88,80 84,96 82,116 C84,124 86,132 86,142 L34,142 C34,132 36,124 38,116 C36,96 32,80 30,64 C28,54 30,47 36,44 Z'

type Shape = { id: MuscleId; d: string; mirror: boolean }

const DELT = 'M37,46 C28,43 20,50 19,62 C22,66 28,65 32,61 C35,57 37,51 37,46 Z'
const UPPER_ARM = 'M21,66 C18,74 17,86 18,96 C21,99 26,98 28,95 C30,86 31,76 30,67 C27,65 23,65 21,66 Z'
const FOREARM = 'M16,106 C12,118 10,132 11,146 C14,148 17,148 19,146 C22,132 25,118 27,106 C23,103 19,103 16,106 Z'

const ABS = [80, 93, 106].flatMap(y => [
  `M51,${y + 2} Q51,${y} 53,${y} L57.5,${y} Q59.5,${y} 59.5,${y + 2} L59.5,${y + 9} Q59.5,${y + 11} 57.5,${y + 11} L53,${y + 11} Q51,${y + 11} 51,${y + 9} Z`,
])

const FRONT: Shape[] = [
  { id: 'traps', d: 'M54,38 C49,42 43,44 38,45 C43,47.5 50,47.5 55.5,45 Z', mirror: true },
  { id: 'delts', d: DELT, mirror: true },
  { id: 'chest', d: 'M58.5,50 C50,47 41,48 37.5,54 C35.5,62 37.5,70 43,74 C49,77 56,75.5 58.5,71 Z', mirror: true },
  { id: 'biceps', d: UPPER_ARM, mirror: true },
  { id: 'forearms', d: FOREARM, mirror: true },
  ...ABS.map(d => ({ id: 'abs' as MuscleId, d, mirror: true })),
  { id: 'obliques', d: 'M41,80 C38,88 38,100 40,112 C42,116 45,118 48.5,118 L48.5,82 C46.5,79 43,78 41,80 Z', mirror: true },
  { id: 'quads', d: 'M38,146 C36,164 37,184 41,202 C46,206 52,205 55,200 C57,182 58,162 58,146 C52,142 43,142 38,146 Z', mirror: true },
  { id: 'calves', d: 'M40.5,214 C38.5,224 39.5,236 42.5,244 C45.5,246 49,246 51,243 C53,234 53,222 52,214 C48,211 43.5,211 40.5,214 Z', mirror: true },
]

const BACK: Shape[] = [
  { id: 'traps', d: 'M60,32 C56,38 50,42 39,46 C45,52 52,56 56,66 C58,74 59,82 60,86 C61,82 62,74 64,66 C68,56 75,52 81,46 C70,42 64,38 60,32 Z', mirror: false },
  { id: 'rearDelts', d: DELT, mirror: true },
  { id: 'triceps', d: UPPER_ARM, mirror: true },
  { id: 'forearms', d: FOREARM, mirror: true },
  { id: 'lats', d: 'M55.5,70 C50,61 42,59 37.5,63 C35.5,73 37.5,87 42,98 C46,106 51,111 55.5,113 C57,100 57,84 55.5,70 Z', mirror: true },
  { id: 'lowerBack', d: 'M52,106 C56,110 64,110 68,106 L70,124 C64,128 56,128 50,124 Z', mirror: false },
  { id: 'glutes', d: 'M59,129 C52,125 42,127 38.5,135 C36.5,145 40.5,152 48,154 C54,155 58,152 59,146 Z', mirror: true },
  { id: 'hamstrings', d: 'M39,159 C37,173 38,189 41,202 C46,206 52,205 55,200 C57,186 58,170 57,159 C52,155.5 44,155.5 39,159 Z', mirror: true },
  { id: 'calves', d: 'M40,212 C36,222 37,234 42,242 C46,245 50,244 52,240 C55,230 54,220 52,212 C48,209 43,209 40,212 Z', mirror: true },
]

const MIRROR = 'matrix(-1 0 0 1 120 0)'

export function BodyFigure({ side, load, selected, onSelect, width = 120, label }: {
  side: 'front' | 'back'
  load: Record<MuscleId, MuscleStat> | null
  selected?: MuscleId | null
  onSelect?: (id: MuscleId) => void
  width?: number
  label?: string
}) {
  const shapes = side === 'front' ? FRONT : BACK
  const ids = [...new Set(shapes.map(s => s.id))]
  const interactive = !!onSelect

  return (
    <svg
      className="bm-fig"
      viewBox="0 0 120 260"
      width={width}
      height={(width * 260) / 120}
      role={interactive ? 'group' : 'img'}
      aria-label={label ?? (side === 'front' ? 'Voorkant' : 'Achterkant')}
    >
      <g className="bm-sil">
        <circle cx="60" cy="19" r="12" />
        <rect x="54" y="29" width="12" height="14" rx="5" />
        <path d={TORSO} />
        {[false, true].map(m => (
          <g key={String(m)} transform={m ? MIRROR : undefined}>
            {SIL_LEFT.map((d, i) => <path key={i} d={d} />)}
            <ellipse cx="14" cy="157" rx="5.5" ry="7.5" />
            <ellipse cx="46" cy="253" rx="8" ry="3.5" />
          </g>
        ))}
      </g>
      {ids.map((id, gi) => {
        const st = load?.[id]
        const cls = `bm-m l${st?.level ?? 0}${st?.recovering ? ' hot' : ''}${selected === id ? ' sel' : ''}`
        const parts = shapes.filter(s => s.id === id)
        return (
          <g
            key={id}
            className={cls}
            style={{ ['--i' as string]: gi }}
            {...(interactive ? {
              role: 'button',
              tabIndex: 0,
              'aria-label': `${MUSCLE_LABEL[id]}: ${nl(st ? st.sets : 0, 1)} sets deze week`,
              'aria-pressed': selected === id,
              onClick: () => onSelect!(id),
              onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect!(id) } },
            } : {})}
          >
            {parts.map((s, i) => (
              <g key={i}>
                <path d={s.d} />
                {s.mirror && <path d={s.d} transform={MIRROR} />}
              </g>
            ))}
          </g>
        )
      })}
    </svg>
  )
}

export const LEVEL_LEGEND: { level: number; label: string }[] = [
  { level: 0, label: '0' },
  { level: 1, label: '1–3' },
  { level: 2, label: '4–7' },
  { level: 3, label: '8–11' },
  { level: 4, label: '12+' },
]
