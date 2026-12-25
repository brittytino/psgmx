// Makes the site installable, shows notifications, and says so kindly when
// there is no connection. Pages and data are never stored: phones get shared.
const CACHE = 'app-v1'
const OFFLINE = ['/offline.html', '/art/sit.webp']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(OFFLINE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name)
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline.html')))
  } else if (request.method === 'GET' && OFFLINE.includes(new URL(request.url).pathname)) {
    event.respondWith(fetch(request).catch(() => caches.match(request, { ignoreSearch: true })))
  }
})

const isPath = (path) => typeof path === 'string' && /^\/(?![/\\])/.test(path)

self.addEventListener('push', (event) => {
  let message = {}
  try { message = event.data.json() } catch { /* shown with the fallback title */ }
  event.waitUntil(self.registration.showNotification(message.title || 'News from your placement team', {
    body: message.body || '',
    icon: '/icon-192.png',
    data: { path: isPath(message.path) ? message.path : '/app' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { path } = event.notification.data
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (!open) return self.clients.openWindow(path)
    await open.focus()
    return open.navigate(path)
  })())
})
