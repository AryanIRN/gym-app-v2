/**
 * Confetti bij een PR of nieuwe badge, in de kleuren van het actieve thema.
 * De library wordt pas geladen als er echt iets te vieren valt, zodat hij
 * niet in de start-bundle zit.
 */
let fire: ReturnType<typeof import('canvas-confetti')['create']> | null = null

export async function celebrate(originY = 0.7, particleCount = 150): Promise<void> {
  if (typeof window === 'undefined') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const { default: confetti } = await import('canvas-confetti')
  const css = getComputedStyle(document.documentElement)
  const tone = (v: string, fallback: string) => css.getPropertyValue(v).trim() || fallback
  // zonder worker: die start vanaf een blob:, en dat houdt onze CSP tegen
  fire ??= confetti.create(undefined, { resize: true, useWorker: false })
  void fire({
    particleCount,
    zIndex: 10_000, // vóór de recordkaart, anders zie je er niets van
    spread: 72,
    origin: { y: originY },
    colors: [tone('--accent', '#4F7CFF'), tone('--gold', '#F5B43C')],
  })
}
