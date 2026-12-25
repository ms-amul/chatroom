const CACHE_PREFIX = 'goszip-';
const STATIC_MEDIA_CACHE = `${CACHE_PREFIX}public-media-v4`;
const NEXT_CHUNKS_CACHE = `${CACHE_PREFIX}next-chunks-v2`;
const IMAGE_OPTIMIZER_CACHE = `${CACHE_PREFIX}images-v3`;

const PRECACHE_PUBLIC_ASSETS = [
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/icons/badge-96x96.png',
  '/icon.svg',
  '/bg/whatsapp-light.svg',
  '/bg/whatsapp-dark.svg',
  '/bg/weather-clouds.svg',
  '/bg/weather-storm.svg',
  '/bg/weather-snow.svg',
  '/bg/weather-rain.svg',
  '/bg/weather-sun.svg',
  '/notification.mp3',
  '/audio/game-win.wav',
  '/audio/game-lose.wav',
  '/audio/game-draw.wav',
];

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length <= maxEntries) return;
    const excess = keys.length - maxEntries;
    for (let i = 0; i < excess; i += 1) {
      await cache.delete(keys[i]);
    }
  } catch {
    // Ignore quota trimming errors.
  }
}

async function cacheFirst(request, cacheName, maxEntries) {
  try {
    const cached = await caches.match(request);
    if (cached) return cached;
  } catch {
    // Continue to network.
  }
  const response = await fetch(request);
  if (response && response.ok && response.type === 'basic') {
    caches
      .open(cacheName)
      .then(cache => cache.put(request, response.clone()).then(() => trimCache(cacheName, maxEntries)))
      .catch(() => {});
  }
  return response;
}

async function staleWhileRevalidate(request, cacheName, maxEntries) {
  const cache = await caches.open(cacheName).catch(() => null);
  const cached = cache ? await cache.match(request).catch(() => null) : null;
  const networkPromise = fetch(request).then(response => {
    if (cache && response && response.ok && response.type === 'basic') {
      cache
        .put(request, response.clone())
        .then(() => trimCache(cacheName, maxEntries))
        .catch(() => {});
    }
    return response;
  });
  return cached || networkPromise;
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(STATIC_MEDIA_CACHE)
      .then(cache => Promise.allSettled(PRECACHE_PUBLIC_ASSETS.map(url => cache.add(url))))
      .finally(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  const keep = new Set([STATIC_MEDIA_CACHE, NEXT_CHUNKS_CACHE, IMAGE_OPTIMIZER_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
        Promise.all(
          keys.filter(key => key.startsWith(CACHE_PREFIX) && !keep.has(key)).map(key => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never interfere with local dev HMR / unhashed chunks.
  if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') return;

  // Never intercept navigations, RSC Flight payloads, APIs, WebSocket upgrades, or admin routes.
  if (request.mode === 'navigate' || url.searchParams.has('_rsc')) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/admin')) return;
  if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') return;

  // 1. Production immutable hashed Next.js JS/CSS/font chunks
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request, NEXT_CHUNKS_CACHE, 160));
    return;
  }

  // 2. Mutable public static media (backgrounds, role badges, icons) -> instant cache + background refresh on new deploys
  if (
    url.pathname.startsWith('/bg/') ||
    url.pathname.startsWith('/roles/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/icon.svg'
  ) {
    event.respondWith(staleWhileRevalidate(request, STATIC_MEDIA_CACHE, 120));
    return;
  }

  // 3. Static audio and avatars
  if (
    url.pathname.startsWith('/audio/') ||
    url.pathname.startsWith('/pfp/') ||
    url.pathname === '/notification.mp3'
  ) {
    event.respondWith(cacheFirst(request, STATIC_MEDIA_CACHE, 120));
    return;
  }

  // 3. Local optimized images (PFPs & role assets)
  if (url.pathname === '/_next/image') {
    event.respondWith(staleWhileRevalidate(request, IMAGE_OPTIMIZER_CACHE, 80));
  }
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

self.addEventListener('push', event => {
  if (!event.data) return;
  let payload = null;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'GosZip', body: event.data.text() };
  }
  const title = (payload && payload.title) || 'GosZip';
  const options = {
    body: (payload && payload.body) || 'New activity in GosZip',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/badge-96x96.png',
    tag: (payload && payload.tag) || `goszip-push-${Date.now()}`,
    renotify: true,
    data: {
      url: (payload && payload.url) || '/chat',
      chatId: payload && payload.chatId,
      roomId: payload && payload.roomId,
    },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};
  const targetUrl = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/chat';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
      for (const client of clients) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({
            type: 'goszip:notification-click',
            tag: event.notification.tag,
            data,
            url: targetUrl,
          });
          return client;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    })
  );
});
