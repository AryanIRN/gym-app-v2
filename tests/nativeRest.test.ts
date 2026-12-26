import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const calls: string[] = []
let display = 'granted', exact = 'granted'
let last: { schedule: { at: Date }; isExactNotification: boolean; channelId: string } | null = null
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    createChannel: async (c: { id: string }) => { calls.push(`kanaal ${c.id}`) },
    checkPermissions: async () => ({ display }),
    requestPermissions: async () => { calls.push('vraag'); display = 'granted'; return { display } },
    checkExactNotificationSetting: async () => ({ exact_alarm: exact }),
    schedule: async (o: { notifications: (typeof last)[] }) => { last = o.notifications[0]; calls.push('zet') },
    cancel: async () => { calls.push('weg') },
    removeDeliveredNotificationsById: async () => { calls.push('opruimen') },
  },
}))

let visibility = 'visible', beeps = 0
const listeners: (() => void)[] = []
const show = (v: string) => { visibility = v; listeners.forEach(f => f()) }
const flush = async () => { await vi.dynamicImportSettled(); for (let i = 0; i < 30; i++) await Promise.resolve(); await vi.advanceTimersByTimeAsync(0) }

async function load(plugin = true) {
  vi.resetModules()
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
  vi.stubGlobal('window', { Capacitor: { isNativePlatform: () => true, isPluginAvailable: () => plugin } })
  vi.stubGlobal('document', { get visibilityState() { return visibility }, addEventListener: (_: string, f: () => void) => { listeners.push(f) } })
  vi.stubGlobal('AudioContext', class {
    state = 'running'; currentTime = 0; destination = {}
    createOscillator() { beeps += 0.5; return { frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} } }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} } }
  })
  return import('@/lib/restTimer')
}

describe('rustalarm met je scherm uit', () => {
  beforeEach(() => { vi.useFakeTimers(); calls.length = 0; listeners.length = 0; last = null; beeps = 0; display = 'granted'; exact = 'granted'; visibility = 'visible' })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

  it('zet een melding klaar, net na het einde van de rust', async () => {
    const { startRest } = await load()
    const t = Date.now()
    startRest(90); await flush()
    expect(calls).toEqual(['kanaal rust', 'kanaal rust-stil', 'zet'])
    expect(last!.schedule.at.getTime()).toBe(t + 90_000 + 1200)
    expect(last!.isExactNotification).toBe(true)
  })
  it('in de app: gewone piep, melding weg', async () => {
    const { startRest } = await load()
    startRest(10); await flush(); await vi.advanceTimersByTimeAsync(10_500)
    expect(beeps).toBe(1)
    expect(calls.at(-1)).toBe('weg')
  })
  it('scherm uit: Android piept, de app niet, ook niet als je terugkomt', async () => {
    const { startRest, getRest } = await load()
    startRest(10); await flush(); show('hidden')
    await vi.advanceTimersByTimeAsync(11_000)
    expect(calls).not.toContain('weg')
    show('visible'); await flush()
    expect(beeps).toBe(0)
    expect(getRest().active).toBe(false)
    expect(calls.at(-1)).toBe('opruimen')
  })
  it('pagina stond stil: bij terugkomst geen tweede alarm', async () => {
    const { startRest } = await load()
    startRest(10); await flush()
    visibility = 'hidden'; vi.setSystemTime(Date.now() + 25_000); show('visible'); await flush()
    expect(beeps).toBe(0)
    expect(calls.at(-1)).toBe('weg')
  })
  it('meer tijd en stoppen gaan mee', async () => {
    const { startRest, extendRest, stopRest } = await load()
    const t = Date.now()
    startRest(60); extendRest(15); await flush()
    expect(last!.schedule.at.getTime()).toBe(t + 76_200)
    startRest(60); stopRest(); await flush()
    expect(calls.at(-1)).toBe('weg') // stop wint, ook al was de start nog bezig
  })
  it('vraagt toestemming, en opent geen instellingenscherm zonder precies-alarm-recht', async () => {
    display = 'prompt'; exact = 'denied'
    const { startRest } = await load()
    startRest(60); await flush()
    expect(calls).toContain('vraag')
    expect(last!.isExactNotification).toBe(false)
  })
  it('geen toestemming of oude APK: gewoon de piep van de app', async () => {
    display = 'denied'
    const a = await load(); a.startRest(5); await flush(); await vi.advanceTimersByTimeAsync(5_500)
    expect(calls).not.toContain('zet'); expect(beeps).toBe(1)
    calls.length = 0
    const b = await load(false); b.startRest(5); await flush(); await vi.advanceTimersByTimeAsync(5_500)
    expect(calls).toEqual([]); expect(beeps).toBe(2)
  })
})
