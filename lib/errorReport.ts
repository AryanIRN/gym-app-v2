/**
 * Stuurt fouten die bij iemand in de app gebeuren naar de tabel client_errors
 * (zie supabase/migrations/20261209_client_errors.sql), zodat de eigenaar ziet
 * wat er misgaat zonder dat vrienden het hoeven te melden.
 *
 * Zuinig en veilig: alleen in productie, per sessie elke fout één keer en
 * hooguit 10 meldingen, geen ruis van browserextensies, en als de tabel (nog)
 * niet bestaat stopt het stil.
 */
import { supabase } from '@/lib/supabase'
import { CHANGELOG_VERSION } from '@/lib/changelog'

const MAX_PER_SESSION = 10
const seen = new Set<string>()
let sent = 0
let disabled = false

const clip = (s: string | undefined | null, n: number) => (s ? String(s).slice(0, n) : null)

/** Ruis die we niet willen: extensies, cross-origin "Script error." en bekende onschuldige meldingen. */
export function isNoise(message: string, source?: string): boolean {
  if (!message) return true
  if (message === 'Script error.' || message === 'Script error') return true
  if (/ResizeObserver loop/i.test(message)) return true
  if (/AbortError|The user aborted a request/i.test(message)) return true
  if (source && /^(chrome|moz|safari)-extension:/.test(source)) return true
  return false
}

export function reportError(error: unknown, context: string): void {
  if (disabled || process.env.NODE_ENV !== 'production' || typeof window === 'undefined') return
  const err = error instanceof Error ? error : new Error(typeof error === 'string' ? error : JSON.stringify(error))
  if (isNoise(err.message)) return
  // na een update laadt de app zichzelf opnieuw (ErrorBoundary); dat is geen bug
  if (err.name === 'ChunkLoadError' || /Loading chunk|Failed to fetch dynamically imported module/i.test(err.message)) return

  const key = `${context}|${err.message}`
  if (seen.has(key) || sent >= MAX_PER_SESSION) return
  seen.add(key)
  sent++

  void supabase.from('client_errors').insert({
    message: clip(err.message, 500) || 'onbekende fout',
    stack: clip(err.stack, 4000),
    context: clip(context, 100),
    url: clip(location.pathname + location.search, 300),
    user_agent: clip(navigator.userAgent, 300),
    app_version: CHANGELOG_VERSION,
  }).then(({ error: e }) => {
    // tabel bestaat nog niet (migratie niet gedraaid) of geen rechten: niet blijven proberen
    if (e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === '42501' || /does not exist|schema cache/i.test(e.message))) disabled = true
  }, () => { /* offline: laat maar */ })
}

/** Vangt fouten op die buiten React om gebeuren (event handlers, promises). */
export function watchGlobalErrors(): () => void {
  const onError = (e: ErrorEvent) => {
    if (isNoise(e.message, e.filename)) return
    reportError(e.error ?? e.message, 'window')
  }
  const onRejection = (e: PromiseRejectionEvent) => reportError(e.reason, 'promise')
  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onRejection)
  return () => {
    window.removeEventListener('error', onError)
    window.removeEventListener('unhandledrejection', onRejection)
  }
}

/** alleen voor tests */
export function _resetErrorReport(): void { seen.clear(); sent = 0; disabled = false }
