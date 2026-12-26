'use client'
/* ============================================================
   TITAN v2 — shared icons & primitives
   Ported from the design handoff (tokens.jsx).
   ============================================================ */
import React from 'react'

/* ---------- ICONS (lucide-style, 24 grid, stroke 1.8) ---------- */
export const ICON_PATHS: Record<string, string> = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  dumbbell: '<path d="M6.5 6.5v11M9.5 8v8M14.5 8v8M17.5 6.5v11"/><path d="M3.5 12h17"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  layers: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
  book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  message: '<path d="M21 11.5a8 8 0 0 1-11.7 7L4 20l1.5-4.8A8 8 0 1 1 21 11.5Z"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/><path d="M9 17h6M10 21h4M12 14v3"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="M9 14.5 8 22l4-2 4 2-1-7.5"/>',
  flame: '<path d="M12 3c1 3-2 4-2 7a4 4 0 0 0 8 0c0-2-1-3-1.5-4 2 1.5 3.5 4 3.5 7a8 8 0 0 1-16 0c0-4 4-6 8-10Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  x: '<path d="M6 6 18 18M18 6 6 18"/>',
  chevR: '<path d="m9 5 7 7-7 7"/>',
  chevL: '<path d="m15 5-7 7 7 7"/>',
  chevD: '<path d="m5 9 7 7 7-7"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 13.5a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-2.7-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3 1.6 1.6 0 0 0 .9-1.4V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8 1.6 1.6 0 0 0 1.4.9H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5.9Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  swords: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M5 14l-2 2v3h3l2-2M3.5 13.5 13 4"/>',
  trendUp: '<path d="M3 17 10 10l4 4 7-7"/><path d="M17 7h4v4"/>',
  trendDown: '<path d="M3 7 10 14l4-4 7 7"/><path d="M17 17h4v-4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 9h18M8 3v4M16 3v4"/>',
  play: '<path d="M7 4.5 19 12 7 19.5Z"/>',
  pause: '<path d="M8 4v16M16 4v16"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 13V9M9 2h6M18 6l1.5 1.5"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
  pen: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  sparkles: '<path d="M12 3l1.8 4.8L18.5 9.5 13.8 11.2 12 16l-1.8-4.8L5.5 9.5l4.7-1.7Z"/><path d="M19 14l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7Z"/>',
  weight: '<circle cx="12" cy="12" r="9"/><path d="M9 9h6l-1 6h-4Z"/>',
  heart: '<path d="M12 20S4 14.5 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5.5-8 11-8 11Z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit2: '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  send: '<path d="M21 3 11 13M21 3l-6.5 18-3.5-8-8-3.5L21 3Z"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  cloudOff: '<path d="m2 2 20 20"/><path d="M5.8 8.6A6 6 0 0 0 7 20h10.5"/><path d="M20.7 17.6A4.5 4.5 0 0 0 17.5 11h-.6A7 7 0 0 0 9.2 5.4"/>',
  swap: '<path d="M7 4 3 8l4 4"/><path d="M3 8h14"/><path d="m17 12 4 4-4 4"/><path d="M21 16H7"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-6-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/>',
  grip: '<circle cx="9" cy="6" r="1.3" fill="currentColor"/><circle cx="15" cy="6" r="1.3" fill="currentColor"/><circle cx="9" cy="12" r="1.3" fill="currentColor"/><circle cx="15" cy="12" r="1.3" fill="currentColor"/><circle cx="9" cy="18" r="1.3" fill="currentColor"/><circle cx="15" cy="18" r="1.3" fill="currentColor"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  lock: '<rect x="4" y="10.5" width="16" height="10.5" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  // cardio-apparaten (zijaanzicht)
  treadmill: '<rect x="2" y="16" width="15" height="4" rx="2"/><path d="M15.5 16 19 4.5"/><path d="M17 4.5h4.5"/><path d="M17.5 10h-4"/>',
  stairs: '<path d="M3 20h4.5v-4.5H12V11h4.5V6.5H21"/>',
  bike: '<path d="M5 20h14"/><path d="M8 20l3-8"/><circle cx="15" cy="15.5" r="3.5"/><path d="M11 12l-1.5-5h-3M9.5 7l7 1.5M16.5 8.5 18 5h2.5"/>',
  elliptical: '<ellipse cx="12" cy="18.5" rx="8.5" ry="2.5"/><path d="M8.5 16 11 4.5M15.5 16 13 4.5"/><path d="M9.5 4.5h5"/>',
  rower: '<path d="M2 19h20"/><circle cx="5.5" cy="13.5" r="3.5"/><rect x="12" y="15.5" width="5" height="3.5" rx="1.2"/><path d="M9 13.5h5"/>',
  userPlus: '<circle cx="10" cy="8" r="4"/><path d="M2 21a8 8 0 0 1 13.5-5.8"/><path d="M19 14v6M16 17h6"/>',
}

export type IconName = keyof typeof ICON_PATHS

export function Icon({
  name, size = 22, stroke = 1.8, color = 'currentColor', style, fill = 'none',
}: {
  name: string; size?: number; stroke?: number; color?: string
  style?: React.CSSProperties; fill?: string
}) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color}
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style}
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] || '' }}
    />
  )
}

/* ---------- logo ---------- */
/**
 * TITAN-merkteken: een halter die tegelijk de letter T vormt. Neemt de
 * accentkleur van het actieve thema over (zelfde vorm als public/titan-mark.svg).
 */
export function TitanMark({
  size = 22, color = 'var(--accent)', glow = true, style,
}: {
  size?: number; color?: string; glow?: boolean; style?: React.CSSProperties
}) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 64 64" fill={color} aria-hidden="true"
      style={{ flexShrink: 0, filter: glow ? 'drop-shadow(0 0 7px var(--accent-glow))' : undefined, ...style }}
    >
      <rect x="7" y="17.5" width="50" height="6" rx="3" />
      <rect x="13" y="10.5" width="7.5" height="20" rx="3.4" />
      <rect x="43.5" y="10.5" width="7.5" height="20" rx="3.4" />
      <rect x="27.75" y="23" width="8.5" height="30" rx="4.25" />
    </svg>
  )
}

/* ---------- small primitives ---------- */
export function Eyebrow({ children, icon, color }: {
  children: React.ReactNode; icon?: string; color?: string
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
      {icon && <Icon name={icon} size={13} color={color || 'var(--text-3)'} />}
      <span className="eyebrow" style={color ? { color } : undefined}>{children}</span>
    </div>
  )
}

export function Delta({ value, suffix = '', invert = false }: {
  value: number | null | undefined; suffix?: string; invert?: boolean
}) {
  if (value === 0 || value === undefined || value === null)
    return <span className="delta flat">— gelijk</span>
  const good = invert ? value < 0 : value > 0
  return (
    <span className={'delta ' + (good ? 'up' : 'down')}>
      <Icon name={good ? 'trendUp' : 'trendDown'} size={11} />
      {value > 0 ? '+' : ''}{value}{suffix}
    </span>
  )
}

/* progress ring (conic) */
export function Ring({ pct, size = 54, stroke = 6, color = 'var(--accent)', children }: {
  pct: number; size?: number; stroke?: number; color?: string; children?: React.ReactNode
}) {
  const p = Math.max(0, Math.min(100, pct))
  return (
    <div className="prog-ring" style={{
      width: size, height: size, position: 'relative', flexShrink: 0,
      background: `conic-gradient(${color} ${p * 3.6}deg, var(--surface-2) 0)`,
    }}>
      <div style={{
        position: 'absolute', inset: stroke, borderRadius: 999, background: 'var(--surface)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>{children}</div>
    </div>
  )
}

/* screen title block (eyebrow + h1 + optional right slot) */
export function ScreenTitle({ eyebrow, title, right }: {
  eyebrow?: string; title: string; right?: React.ReactNode
}) {
  return (
    <div className="anim-up" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', padding: '4px 4px 18px' }}>
      <div>
        {eyebrow && <p className="eyebrow" style={{ marginBottom: 6 }}>{eyebrow}</p>}
        <h1 className="h1">{title}</h1>
      </div>
      {right}
    </div>
  )
}

/* sub-view back bar (shared by profile sub-pages) */
export function SubBack({ label = 'Profiel', onBack }: { label?: string; onBack: () => void }) {
  return (
    <div className="anim-up" style={{ padding: '2px 4px 2px' }}>
      <button className="chip" style={{ background: 'transparent', padding: '4px 4px 4px 0', color: 'var(--text-3)' }} onClick={onBack}>
        <Icon name="chevL" size={16} /> {label}
      </button>
    </div>
  )
}

/* ---------- bouwstenen (design system) ---------- */
type Tone = 'neutral' | 'accent' | 'gold' | 'red' | 'green'

/** Vierkant icoonvlak met een toon — gebruik i.p.v. losse gestylede divs. */
export function IconBadge({ icon, tone = 'neutral', size = 'md' }: {
  icon: string; tone?: Tone; size?: 'sm' | 'md' | 'lg'
}) {
  const px = size === 'sm' ? 15 : size === 'lg' ? 20 : 17
  return (
    <span className={`icon-badge ${size === 'md' ? '' : size} ${tone === 'neutral' ? '' : tone}`}>
      <Icon name={icon} size={px} />
    </span>
  )
}

/** Kop boven een groep kaarten: eyebrow links, optionele meta rechts. */
export function SectionHead({ children, icon, meta }: {
  children: React.ReactNode; icon?: string; meta?: React.ReactNode
}) {
  return (
    <div className="section-head">
      <Eyebrow icon={icon}>{children}</Eyebrow>
      {meta != null && <span className="meta">{meta}</span>}
    </div>
  )
}

/** Lege staat: icoon, korte titel, één zin uitleg, optionele actie. */
export function EmptyState({ icon, title, text, action }: {
  icon: string; title: string; text?: string; action?: React.ReactNode
}) {
  return (
    <div className="empty">
      <IconBadge icon={icon} size="lg" />
      <p className="empty-title">{title}</p>
      {text && <p className="empty-text">{text}</p>}
      {action}
    </div>
  )
}

/** Eén rij in een gegroepeerde lijst (`<div className="card list">`). */
export function ListRow({ icon, tone = 'neutral', title, meta, right, onClick }: {
  icon: string; tone?: Tone; title: string; meta?: React.ReactNode
  right?: React.ReactNode; onClick?: () => void
}) {
  return (
    <button className="list-row" onClick={onClick}>
      <IconBadge icon={icon} tone={tone} size="sm" />
      <div className="row-main">
        <p className="row-title" style={{ fontSize: 14.5 }}>{title}</p>
        {meta && <p className="row-meta">{meta}</p>}
      </div>
      {right}
      <Icon name="chevR" size={16} color="var(--text-3)" />
    </button>
  )
}

/** Zoekveld met vergrootglas en wis-knop — één stijl voor de hele app. */
export function SearchField({ value, onChange, placeholder, className = '' }: {
  value: string; onChange: (v: string) => void; placeholder: string; className?: string
}) {
  return (
    <label className={`search-field ${className}`}>
      <Icon name="search" size={16} color="var(--text-3)" />
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoCapitalize="none"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Zoekveld leegmaken" className="search-clear">
          <Icon name="x" size={15} />
        </button>
      )}
    </label>
  )
}
