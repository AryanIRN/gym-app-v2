'use client'
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

/**
 * Horizontaal scrollende rij chips. Vervaagt zacht aan de kant waar nog meer
 * staat, zodat je ziet dat je kunt vegen — en niet aan een kant waar de rij al
 * ophoudt (dan blijft de laatste chip gewoon scherp).
 */
export default function ChipScroll({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const left = el.scrollLeft > 2
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
      el.dataset.fade = [left && 'l', right && 'r'].filter(Boolean).join(' ')
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    for (const c of Array.from(el.children)) ro.observe(c)
    return () => { el.removeEventListener('scroll', update); ro.disconnect() }
  }, [children])

  return <div ref={ref} className={`chip-scroll ${className}`.trim()} style={style}>{children}</div>
}
