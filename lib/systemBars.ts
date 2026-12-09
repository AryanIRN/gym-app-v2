/**
 * Statusbalk en navigatiebalk van de telefoon laten meekleuren met het thema.
 * In de Android-app (Capacitor) zet dit de icoontjes licht of donker; in de
 * browser kleurt `theme-color` de adresbalk mee. Werkt voor elk thema, omdat
 * het naar de echte achtergrondkleur (--bg) kijkt in plaats van naar namen.
 */

/** true als de kleur licht is (dan horen er donkere icoontjes op). */
export function isLightColor(css: string): boolean | null {
  const c = css.trim()
  let r: number, g: number, b: number
  const hex = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split('').map(x => x + x).join('') : hex[1]
    r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16)
  } else {
    const rgb = c.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i)
    if (!rgb) return null
    r = +rgb[1]; g = +rgb[2]; b = +rgb[3]
  }
  // relatieve luminantie (WCAG)
  const lin = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.4
}

type NativeWindow = Window & { Capacitor?: { isNativePlatform?: () => boolean } }

let last = ''

export function syncSystemBars(): void {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
  const light = isLightColor(bg)
  if (light === null || bg === last) return
  last = bg

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', bg)

  if ((window as NativeWindow).Capacitor?.isNativePlatform?.()) {
    // pas laden in de app zelf, zodat de webversie dit niet meesleept
    import('@capacitor/core')
      .then(({ SystemBars, SystemBarsStyle }) =>
        // DARK = lichte icoontjes (voor een donkere achtergrond)
        SystemBars.setStyle({ style: light ? SystemBarsStyle.Light : SystemBarsStyle.Dark }))
      .catch(() => { /* oudere APK zonder SystemBars: niets aan de hand */ })
  }
}

/** Synchroniseert nu en daarna bij elke wissel van thema, modus of accent. */
export function watchSystemBars(): () => void {
  syncSystemBars()
  const obs = new MutationObserver(() => syncSystemBars())
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode', 'data-theme', 'data-accent'] })
  return () => obs.disconnect()
}
