/**
 * Hoe lang was je training? Twee bronnen:
 *  - de timer (losse sessie-timer of geleide sessie);
 *  - je logs: van de eerste tot de laatste keer dat je iets opsloeg.
 * Vergat je de timer te starten, dan vullen je logs het aan. Vergat je hem uit
 * te zetten, dan telt hij niet mee: niemand traint langer dan vier uur.
 */
import { toLocalDateString } from '@/lib/date'

export const MAX_SESSION_SEC = 4 * 3600
/** Zo lang mag het stil zijn na je laatste set voordat de timer vergeten lijkt. */
export const FORGOTTEN_MS = 45 * 60_000

export const saneSeconds = (sec: number | null | undefined) => (sec && sec > 0 && sec <= MAX_SESSION_SEC ? sec : 0)

export interface TimedLog { datum: string; created_at?: string | null }
export interface TimedSession { datum: string; duration_sec: number | null }

/** Minuten per dag (alleen dagen met een bekende tijd). */
export function minutesByDay(sessions: TimedSession[], logs: TimedLog[]): Map<string, number> {
  const timer = new Map<string, number>()
  for (const s of sessions) {
    const sec = saneSeconds(s.duration_sec)
    if (sec) timer.set(s.datum, (timer.get(s.datum) ?? 0) + sec)
  }
  const span = new Map<string, [number, number]>()
  for (const l of logs) {
    const t = Date.parse(l.created_at ?? '')
    // later ingevuld? Dan zegt het tijdstip niets over de training zelf
    if (Number.isNaN(t) || toLocalDateString(new Date(t)) !== l.datum) continue
    const cur = span.get(l.datum)
    span.set(l.datum, cur ? [Math.min(cur[0], t), Math.max(cur[1], t)] : [t, t])
  }
  const out = new Map<string, number>()
  for (const d of new Set([...timer.keys(), ...span.keys()])) {
    const [a, b] = span.get(d) ?? [0, 0]
    // je eerste set staat er pas na die oefening: de timer is meestal iets langer
    const sec = Math.max(Math.min(timer.get(d) ?? 0, MAX_SESSION_SEC), saneSeconds((b - a) / 1000))
    if (sec >= 60) out.set(d, Math.round(sec / 60))
  }
  return out
}

/**
 * Einde van een losse timer. Was je laatste set al een tijd geleden, dan ben je
 * vergeten te stoppen en telt dat moment. Zonder sets is een timer van langer
 * dan vier uur niet te redden (null).
 */
export function timerEnd(startedAt: number, now: number, logStamps: number[]): { end: number; forgotten: boolean } | null {
  const last = Math.max(0, ...logStamps.filter(t => t >= startedAt && t - startedAt <= MAX_SESSION_SEC * 1000))
  if (last && now - last > FORGOTTEN_MS) return { end: last, forgotten: true }
  return now - startedAt <= MAX_SESSION_SEC * 1000 ? { end: now, forgotten: false } : null
}
