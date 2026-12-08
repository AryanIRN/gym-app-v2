/**
 * Korte trillingen als bevestiging, voor op Android (web en de app).
 * iOS-Safari kent `navigator.vibrate` niet; daar gebeurt gewoon niets.
 * Uit te zetten in Instellingen (localStorage `titan_haptics` = 'off').
 */
export type HapticKind = 'tap' | 'success' | 'pr' | 'alarm'

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 8,
  success: 18,
  pr: [30, 60, 30, 60, 90],
  alarm: [180, 90, 180, 90, 320],
}

export const HAPTICS_KEY = 'titan_haptics'

export function hapticsEnabled(): boolean {
  try { return localStorage.getItem(HAPTICS_KEY) !== 'off' } catch { return true }
}

export function hapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
}

export function haptic(kind: HapticKind): void {
  if (!hapticsSupported() || !hapticsEnabled()) return
  try { navigator.vibrate(PATTERNS[kind]) } catch { /* sommige WebViews gooien zonder permissie */ }
}
