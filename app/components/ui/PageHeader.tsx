'use client'

interface PageHeaderProps {
  /** Main title — first word stays in default text color */
  title: string
  /** Italic accent — second part of the title in primary/italic */
  accent?: string
  /** UPPERCASE tracked subtitle line below */
  subtitle?: string
  /** Optional highlighted segment inside the subtitle (e.g. username, count) */
  highlight?: string
  /** Visual size — 'lg' is the default for top-of-view headers, 'md' for in-card */
  size?: 'lg' | 'md'
}

/**
 * Standard page header used across the app.
 *
 * On intense themes (Titan, Ares etc.) renders bold italic uppercase tracking.
 * On minimalistic themes (Ink Wash, Crème, Steel, Taupe) the .page-header CSS
 * overrides in globals.css flatten the type to a calmer treatment.
 */
export default function PageHeader({ title, accent, subtitle, highlight, size = 'lg' }: PageHeaderProps) {
  const titleSize = size === 'lg' ? 'text-2xl' : 'text-xl'

  return (
    <div className="page-header text-center space-y-1">
      <h2 className={`page-header-title ${titleSize} font-bold tracking-widest uppercase text-neutral-100`}>
        {title}
        {accent && <span className="page-header-accent text-primary italic"> {accent}</span>}
      </h2>
      {subtitle && (
        <p className="page-header-subtitle text-[9px] font-black text-neutral-500 uppercase tracking-[0.3em]">
          {subtitle}
          {highlight && (
            <>
              {' • '}
              <span className="text-white">{highlight}</span>
            </>
          )}
        </p>
      )}
    </div>
  )
}
