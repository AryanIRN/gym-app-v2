/**
 * Rustalarm via het toestel zelf. Met je scherm uit legt Android de webpagina
 * stil, dus dan kan de app niet piepen. Daarom staat er bij elke rust ook een
 * melding klaar bij Android. Zit je nog in de app, dan wordt die net op tijd
 * weggehaald en hoor je alleen de gewone piep.
 *
 * Werkt alleen in een APK waar de plugin in zit; anders gebeurt hier niets.
 */
import { hapticsEnabled } from '@/lib/haptics'

const ID = 1801
/** iets na de echte eindtijd, zodat de app zelf eerst mag piepen */
export const NATIVE_DELAY = 1200

type Plugin = typeof import('@capacitor/local-notifications')['LocalNotifications']
interface Bridge { isNativePlatform?: () => boolean; isPluginAvailable?: (name: string) => boolean }

let armed = false
let queue: Promise<unknown> = Promise.resolve()
let ready: Promise<Plugin | null> | null = null

export function nativeRestAvailable(): boolean {
  const cap = typeof window === 'undefined' ? undefined : (window as { Capacitor?: Bridge }).Capacitor
  return !!cap?.isNativePlatform?.() && !!cap.isPluginAvailable?.('LocalNotifications')
}

/** Staat er een melding klaar bij Android voor deze rust? */
export const nativeRestArmed = () => armed

async function setup(): Promise<Plugin | null> {
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  // twee kanalen: wie trillen uit heeft gezet krijgt alleen geluid
  for (const [id, name, vibration] of [['rust', 'Rusttimer', true], ['rust-stil', 'Rusttimer zonder trillen', false]] as const) {
    await LocalNotifications.createChannel({ id, name, description: 'Als je rust voorbij is', importance: 5, visibility: 1, sound: 'rust.wav', vibration })
  }
  return LocalNotifications
}

/** Eén voor één, zodat een stop nooit door een tragere start wordt ingehaald. */
function run(job: (p: Plugin) => Promise<unknown>): Promise<unknown> {
  if (!nativeRestAvailable()) return Promise.resolve()
  queue = queue.then(async () => {
    ready ??= setup().catch(() => { ready = null; return null })
    // niet de plugin zelf teruggeven aan een await: de Capacitor-proxy doet alsof hij een promise is
    const plugin = await ready.then(p => ({ p }))
    if (plugin.p) await job(plugin.p)
  }).catch(() => { /* melding is extra, nooit in de weg zitten */ })
  return queue
}

export const scheduleNativeRest = (end: number) => run(async p => {
  armed = false
  let perm = (await p.checkPermissions()).display
  if (perm === 'prompt' || perm === 'prompt-with-rationale') perm = (await p.requestPermissions()).display
  if (perm !== 'granted' || end <= Date.now()) return
  // geen recht op precieze alarmen? Dan een gewone melding, in plaats van een instellingenscherm openen
  const exact = (await p.checkExactNotificationSetting()).exact_alarm === 'granted'
  await p.schedule({
    notifications: [{
      id: ID, title: 'Rust voorbij', body: 'Tijd voor je volgende set.', channelId: hapticsEnabled() ? 'rust' : 'rust-stil',
      schedule: { at: new Date(end + NATIVE_DELAY), allowWhileIdle: true }, isExactNotification: exact, autoCancel: true,
    }],
  })
  armed = true
})

export const cancelNativeRest = () => run(async p => {
  armed = false
  await p.cancel({ notifications: [{ id: ID }] })
})

/** Terug in de app: de melding die nog in beeld staat mag weg. */
export const dismissNativeRest = () => run(p => p.removeDeliveredNotificationsById({ ids: [ID] }))
