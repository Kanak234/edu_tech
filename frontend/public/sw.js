// sw.js — service worker that makes VIDYA work OFFLINE after the first visit (PWA).
// WHY: many students study on patchy mobile data. Once a lesson or the topic list has been
// opened online, it opens again without internet (notes, quiz, flashcards, 3D labs).
// STRATEGY:
//   /assets/* (hashed JS/CSS)               → cache-first (files never change)
//   GET /api/lecture/*, /api/curriculum,
//       /api/simulations                    → network-first, fall back to cache when offline
//   page navigations                        → network-first, fall back to the cached app shell
//   everything else (POST, other sites)     → not touched
const VERSION = 'vidya-v13' // bump to force clients to refresh their offline copy
const SHELL = ['/maps/india-official.geojson', '/', '/index.html', '/favicon.svg', '/manifest.webmanifest', '/icon-192.png']

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION)
    await c.addAll(SHELL)
    // Pre-download every page's code (list written by vite.config.js) so all pages work offline.
    try {
      const files = await (await fetch('/precache.json', { cache: 'no-store' })).json()
      await c.addAll(files)
      // Small API lists every page needs (3D Lab catalogue, Class 6–12 topic list) — cache them too.
      await c.addAll(['/api/simulations', '/api/curriculum'])
    } catch { /* first visit offline or list missing — pages are still cached as they are opened */ }
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (e) => {
  // Delete caches from older versions.
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

const API_CACHED = /^\/api\/(lecture\/|curriculum$|simulations$)/

async function networkFirst(req, fallbackUrl) {
  const cache = await caches.open(VERSION)
  try {
    const res = await fetch(req)
    if (res.ok) cache.put(req, res.clone())
    return res
  } catch {
    return (await cache.match(req, { ignoreVary: true })) || (fallbackUrl && (await cache.match(fallbackUrl, { ignoreVary: true }))) || Response.error()
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // Time Map borders (historical-basemaps GeoJSON on GitHub): cache-first, so an era opened once
  // works offline and loads instantly next time (these files never change).
  if (url.hostname === 'raw.githubusercontent.com' && url.pathname.includes('/historical-basemaps/')) {
    e.respondWith(caches.open(VERSION).then(async (c) => {
      const hit = await c.match(req, { ignoreVary: true })
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok) c.put(req, res.clone())
      return res
    }))
    return
  }
  if (url.origin !== self.location.origin) return

  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.open(VERSION).then(async (c) => {
      // ignoreVary: the server sends "Vary: Origin" (CORS) and lazy-page imports carry an Origin
      // header the precache request did not, so a strict match would miss and fail offline.
      const hit = await c.match(req, { ignoreVary: true })
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok) c.put(req, res.clone())
      return res
    }))
  } else if (API_CACHED.test(url.pathname)) {
    e.respondWith(networkFirst(req))
  } else if (req.mode === 'navigate') {
    e.respondWith(networkFirst(req, '/index.html'))
  }
})
