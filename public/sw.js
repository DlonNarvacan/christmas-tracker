// Keeps the app's own files on the device so it opens without a signal.
// Your data is not cached here: it lives in your Google Sheet (and in the
// app's local copy until it syncs).
const CACHE = 'xt-v1'
self.addEventListener('install', e => self.skipWaiting())
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))))
  self.clients.claim()
})
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  // Network first, so a new version shows up at once; the cache is the fallback offline.
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone()
        caches.open(CACHE).then(c => c.put(e.request, copy))
        return res
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match(self.registration.scope)))
  )
})
