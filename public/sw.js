/* TITAN service worker — laat de app direct en ook offline opstarten.
 *
 *  - Pagina's (HTML):            netwerk eerst (max 3 s), anders de bewaarde versie.
 *  - /_next/static/* (gehasht):  cache eerst; deze bestanden veranderen nooit.
 *  - Overige eigen bestanden:    bewaarde versie meteen, op de achtergrond bijwerken.
 *  - Supabase, /api en andere domeinen: niet aangeraakt (data regelt lib/offline).
 */
const VERSION = 'titan-v1'
const PAGES = `${VERSION}-pages`
const STATIC = `${VERSION}-static`
const ASSETS = `${VERSION}-assets`
const NAV_TIMEOUT = 3000

// Niets vooraf bewaren: '/' zou bij een uitgelogde gebruiker de loginpagina
// opleveren. Pagina's worden bewaard zodra je ze echt bezoekt.
self.addEventListener('install', () => { self.skipWaiting() })

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([PAGES, STATIC, ASSETS])
    for (const key of await caches.keys()) if (!keep.has(key)) await caches.delete(key)
    await self.clients.claim()
  })())
})

const isCacheable = (res) => res && res.ok && res.type === 'basic'

async function trim(cacheName, max) {
  const c = await caches.open(cacheName)
  const keys = await c.keys()
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i])
}

async function pageRequest(request) {
  const cache = await caches.open(PAGES)
  const network = fetch(request).then((res) => {
    if (isCacheable(res)) cache.put(request, res.clone())
    return res
  })
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAV_TIMEOUT))
  try {
    const res = await Promise.race([network, timeout])
    if (res) return res
  } catch { /* offline */ }
  const url = new URL(request.url)
  const cached = (await cache.match(request, { ignoreSearch: true }))
    || (url.pathname.startsWith('/login') ? await cache.match('/login') : await cache.match('/'))
  if (cached) { network.catch(() => {}); return cached }
  return network // niets bewaard: wachten op het netwerk (of de fout tonen)
}

async function staticRequest(request) {
  const cache = await caches.open(STATIC)
  const hit = await cache.match(request)
  if (hit) return hit
  const res = await fetch(request)
  if (isCacheable(res)) { cache.put(request, res.clone()); trim(STATIC, 250) }
  return res
}

async function assetRequest(request) {
  const cache = await caches.open(ASSETS)
  const hit = await cache.match(request)
  const network = fetch(request).then((res) => {
    if (isCacheable(res)) cache.put(request, res.clone())
    return res
  }).catch(() => hit)
  return hit || network
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate' || url.searchParams.has('_rsc')) {
    event.respondWith(pageRequest(request))
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(staticRequest(request))
  } else {
    event.respondWith(assetRequest(request))
  }
})
