/**
 * Eén rusttimer voor de hele app. De tijd loopt hier, niet in een scherm: hij
 * gaat dus ook af als je de sessie minimaliseert of naar een ander tabblad gaat,
 * en precies één keer, hoeveel schermen hem ook tonen.
 */
import { haptic } from '@/lib/haptics'
import { cancelNativeRest, dismissNativeRest, nativeRestArmed, scheduleNativeRest } from '@/lib/nativeRest'

export interface RestState { active: boolean; seconds: number; total: number }

const KEY = 'titan_timer_end'
const IDLE: RestState = { active: false, seconds: 0, total: 0 }

let state: RestState = IDLE
let end = 0
let interval: ReturnType<typeof setInterval> | null = null
let listening = false
const subs = new Set<() => void>()

const set = (next: RestState) => { state = next; subs.forEach(f => f()) }

export const getRest = (): RestState => state
export const getServerRest = (): RestState => IDLE

export function subscribeRest(f: () => void): () => void {
  subs.add(f)
  return () => { subs.delete(f) }
}

let audio: AudioContext | null = null
/** Bij een tik klaarzetten: zonder tik mag de browser geen geluid maken. */
function prepareAudio() {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  } catch { /* geen geluid beschikbaar */ }
}

function beep() {
  if (!audio) return
  try {
    for (const at of [0, 0.22]) {
      const t = audio.currentTime + at
      const osc = audio.createOscillator(), gain = audio.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(880, t)
      gain.gain.setValueAtTime(0.5, t)
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18)
      osc.connect(gain); gain.connect(audio.destination)
      osc.start(t); osc.stop(t + 0.18)
    }
  } catch { /* ignore */ }
}

async function notify() {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const body = 'Rust voorbij! Tijd voor de volgende set.'
    // Chrome op Android staat alleen meldingen via de service worker toe
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) await reg.showNotification('TITAN', { body, icon: '/logo.png', tag: 'rest' })
    else new Notification('TITAN', { body, icon: '/logo.png', tag: 'rest' })
  } catch { /* ignore */ }
}

function finish() {
  const late = Date.now() - end
  const armed = nativeRestArmed()
  // scherm uit of andere app: Android laat zelf een melding horen, dus die laten staan
  if (armed && document.visibilityState === 'hidden') { reset(); return }
  stopRest()
  // Android ging net al af terwijl je scherm uit was: niet nog een keer piepen
  if (armed && late > 1000) return
  // kom je pas minuten later terug in de app, dan heeft een alarm geen zin meer
  if (late > 60_000) return
  beep()
  haptic('alarm')
  void notify()
}

function onVisibility() {
  if (!state.active && document.visibilityState === 'visible') void dismissNativeRest()
  tick()
}

function tick() {
  if (!state.active) return
  const left = Math.ceil((end - Date.now()) / 1000)
  if (left <= 0) finish()
  else if (left !== state.seconds) set({ ...state, seconds: left })
}

function run(seconds: number, total: number) {
  set({ active: true, seconds, total })
  if (interval) clearInterval(interval)
  interval = setInterval(tick, 250)
  if (!listening) {
    listening = true
    document.addEventListener('visibilitychange', onVisibility)
  }
}

export function startRest(seconds: number): void {
  if (!(seconds > 0)) return
  prepareAudio()
  try { if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission() } catch { /* ignore */ }
  end = Date.now() + seconds * 1000
  try { localStorage.setItem(KEY, String(end)) } catch { /* ignore */ }
  run(seconds, seconds)
  void scheduleNativeRest(end)
}

/** Meer tijd erbij, zonder dat de balk opnieuw vol begint. */
export function extendRest(seconds: number): void {
  if (!state.active) return
  end += seconds * 1000
  try { localStorage.setItem(KEY, String(end)) } catch { /* ignore */ }
  const left = Math.ceil((end - Date.now()) / 1000)
  set({ active: true, seconds: left, total: Math.max(state.total, left) })
  void scheduleNativeRest(end)
}

function reset() {
  if (interval) { clearInterval(interval); interval = null }
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
  set(IDLE)
}

export function stopRest(): void {
  const was = state.active
  reset()
  if (was) void cancelNativeRest()
}

/** Bij het opstarten: een timer die nog liep gewoon door laten lopen. */
export function restoreRest(): void {
  if (state.active) return
  try {
    const saved = parseInt(localStorage.getItem(KEY) || '', 10)
    if (!saved) return
    const left = Math.ceil((saved - Date.now()) / 1000)
    if (left > 0) { end = saved; run(left, left); void scheduleNativeRest(end) } else localStorage.removeItem(KEY)
  } catch { /* ignore */ }
}

export function setDefaultRest(seconds: number): void {
  try { localStorage.setItem('titan_rest_seconds', String(seconds)) } catch { /* ignore */ }
}

/** Je vaste rusttijd uit Instellingen (0 = niet vanzelf starten). */
export function defaultRest(): number {
  try { return Math.max(0, parseInt(localStorage.getItem('titan_rest_seconds') || '0', 10) || 0) } catch { return 0 }
}
