'use client'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { EmptyState } from '@/app/components/ui/titan'
import { reportError } from '@/lib/errorReport'

/**
 * Vangnet per scherm: als één scherm crasht, zie je een nette melding met
 * "Opnieuw proberen" i.p.v. een wit scherm — en de rest van de app (menu,
 * header) blijft gewoon werken.
 *
 * Na een nieuwe versie op Vercel bestaan de stukjes code van de vorige versie
 * niet meer (ChunkLoadError). Dan laden we één keer automatisch opnieuw.
 */

const RELOAD_KEY = 'titan_chunk_reload'
const LOG_KEY = 'titan_error_log'

export function isChunkError(e: unknown): boolean {
  const msg = e instanceof Error ? `${e.name} ${e.message}` : String(e)
  return /ChunkLoadError|Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed/i.test(msg)
}

/** Laatste fouten lokaal bewaren (max 10) — handig bij "hij deed raar". */
/** Bewaart de fout lokaal (laatste 10) en meldt hem aan de eigenaar. */
export function rememberError(e: unknown, where: string) {
  reportError(e, where)
  try {
    const list = JSON.parse(localStorage.getItem(LOG_KEY) || '[]') as unknown[]
    const msg = e instanceof Error ? e.message : String(e)
    list.unshift({ at: new Date().toISOString(), where, msg: msg.slice(0, 300) })
    localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(0, 10)))
  } catch { /* ignore */ }
}

interface Props {
  children: ReactNode
  where: string
  onHome?: () => void
  /** tekst op de terug-knop (standaard "Naar Training") */
  homeLabel?: string
  /** fallback als schermvullende laag (voor overlays zoals de geleide sessie) */
  overlay?: boolean
}
interface State { error: unknown | null }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: unknown): State {
    return { error }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error(`[${this.props.where}]`, error, info.componentStack)
    // geen internet is geen fout van de app, en herladen helpt dan niet
    const offline = isChunkError(error) && !navigator.onLine
    if (!offline) rememberError(error, this.props.where)
    if (isChunkError(error) && !offline) {
      // maar één keer per minuut, anders blijft hij herladen als de server echt weg is
      try {
        const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0)
        if (Date.now() - last > 60_000) {
          sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
          window.location.reload()
        }
      } catch { /* ignore */ }
    }
  }

  reset = () => this.setState({ error: null })

  render() {
    if (this.state.error === null) return this.props.children
    const chunk = isChunkError(this.state.error)
    const offline = chunk && typeof navigator !== 'undefined' && !navigator.onLine
    return (
      <div
        className="page"
        role="alert"
        style={this.props.overlay ? { position: 'fixed', inset: 0, zIndex: 150, background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' } : undefined}
      >
        <EmptyState
          icon={chunk ? 'refresh' : 'zap'}
          title={offline ? 'Geen internet' : chunk ? 'Er is een nieuwe versie' : 'Dit scherm liep vast'}
          text={offline
            ? 'Dit scherm staat nog niet op je telefoon. Loggen werkt gewoon door.'
            : chunk
            ? 'Herlaad de app om verder te gaan. Je gelogde sets zijn veilig.'
            : 'Je data is veilig. Probeer het opnieuw — blijft het misgaan, ga dan even terug naar Training.'}
          action={
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 14 }}>
              <button className="btn btn-primary btn-sm" onClick={chunk ? () => window.location.reload() : this.reset}>
                {chunk && !offline ? 'Herladen' : 'Opnieuw proberen'}
              </button>
              {(!chunk || offline) && this.props.onHome && (
                <button className="btn btn-ghost btn-sm" onClick={() => { this.reset(); this.props.onHome?.() }}>
                  {this.props.homeLabel ?? 'Naar Training'}
                </button>
              )}
            </div>
          }
        />
      </div>
    )
  }
}
