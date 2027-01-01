declare const assets: string[]
declare function addEventListener(
  type: 'activate',
  listener: (event: Pick<FetchEvent, 'waitUntil'>) => void
): void
declare function addEventListener(type: 'fetch', listener: (event: FetchEvent) => void): void
declare const clients: { claim(): Promise<void> }
declare const registration: { scope: string }

const scope = registration.scope
const name = 'brrnb:' + scope
const urls = new Set(assets.map((path) => new URL(path, scope).href))

async function activate() {
  await clients.claim()
  const cache = await caches.open(name)
  const old = (await cache.keys()).filter((request) => !urls.has(request.url))
  await Promise.all(old.map((request) => cache.delete(request)))
}

async function load(event: FetchEvent) {
  const request = event.request
  const cache = await caches.open(name).catch(() => null)
  const hit = await cache?.match(request).catch(() => null)
  if (hit) return hit
  const response = await fetch(request)
  if (cache && response.status === 200 && !response.redirected)
    event.waitUntil(cache.put(request, response.clone()).catch(() => {}))
  return response
}

addEventListener('activate', (event) => {
  event.waitUntil(activate().catch(() => {}))
})
addEventListener('fetch', (event: FetchEvent) => {
  const { request } = event
  if (request.method !== 'GET' || request.headers.has('Range')) return
  if (urls.has(request.url)) event.respondWith(load(event))
  else if (request.mode === 'navigate' && [scope, scope + 'index.html'].includes(request.url.split('?')[0]))
    event.respondWith(fetch(request, { cache: 'no-cache' }))
})
export {}
