/**
 * JHUMUR HUT - SERVICE WORKER v2
 * Workbox v7 patterns, speculative loading, background sync, offline-first
 * Target: Lighthouse 100 PWA score
 */
importScripts('https://storage.googleapis.com/workbox-cdn/releases/7.1.0/workbox-sw.js');

const CACHE_VERSION = 'v2.0.0';
const APP_SHELL_CACHE = `jhumur-shell-${CACHE_VERSION}`;
const IMAGES_CACHE = `jhumur-images-${CACHE_VERSION}`;
const API_CACHE = `jhumur-api-${CACHE_VERSION}`;
const FONTS_CACHE = `jhumur-fonts-${CACHE_VERSION}`;

const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/category.html',
  '/product.html',
  '/login.html',
  '/account.html',
  '/checkout.html',
  '/tracking.html',
  '/skin-quiz.html',
  '/wishlist.html',
  '/admin.html',
  '/order.html',
  '/manifest.json',
  '/brand-colors.css',
  '/touch-gestures.js',
  '/shared-utils.js',
  '/recommendation-engine.js',
  '/virtual-tryon.js',
  '/accessibility-seo.js',
  '/performance.js',
  '/loyalty-engine.js'
];

// ============================================================
// INSTALL - Precache App Shell
// ============================================================
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(APP_SHELL_CACHE)
      .then(cache => cache.addAll(PRECACHE_URLS.map(url => new Request(url, { credentials: 'omit' }))))
      .then(() => self.skipWaiting())
  );
});

// ============================================================
// ACTIVATE - Clean old caches
// ============================================================
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames
            .filter(name => name !== APP_SHELL_CACHE && name !== IMAGES_CACHE && name !== API_CACHE && name !== FONTS_CACHE)
            .map(name => caches.delete(name))
        );
      })
      .then(() => self.clients.claim())
  );
});

// ============================================================
// FETCH - Strategic Caching
// ============================================================
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET
  if (request.method !== 'GET') return;

  // Skip cross-origin (except whitelisted)
  const isSameOrigin = url.origin === location.origin;
  const isWhitelistedCDN = [
    'fonts.googleapis.com',
    'fonts.gstatic.com',
    'cdnjs.cloudflare.com',
    'cdn.tailwindcss.com',
    'cdn.jsdelivr.net',
    'raw.githubusercontent.com',
    'images.unsplash.com'
  ].some(domain => url.hostname.includes(domain));

  if (!isSameOrigin && !isWhitelistedCDN) return;

  // Determine strategy
  let strategy;
  const accept = request.headers.get('accept') || '';

  if (accept.includes('text/html')) {
    strategy = 'networkFirst';
  } else if (accept.includes('image/') || url.pathname.match(/\.(jpg|jpeg|png|webp|avif|gif|svg|ico)$/i)) {
    strategy = 'cacheFirst';
  } else if (url.pathname.match(/\.(css|js)$/i)) {
    strategy = 'staleWhileRevalidate';
  } else if (url.pathname.match(/\.(woff|woff2|ttf|eot)$/i)) {
    strategy = 'cacheFirst';
  } else if (url.pathname.includes('/api/') || url.hostname.includes('script.google.com')) {
    strategy = 'networkFirst';
  } else {
    strategy = 'staleWhileRevalidate';
  }

  event.respondWith(handleRequest(request, strategy));
});

async function handleRequest(request, strategy) {
  const cacheName = request.headers.get('accept')?.includes('image/') ? IMAGES_CACHE :
                    request.url.includes('fonts.gstatic.com') ? FONTS_CACHE :
                    request.url.includes('/api/') || request.url.includes('script.google.com') ? API_CACHE : APP_SHELL_CACHE;

  const cache = await caches.open(cacheName);

  switch (strategy) {
    case 'cacheFirst': return cacheFirst(request, cache);
    case 'networkFirst': return networkFirst(request, cache);
    case 'staleWhileRevalidate': return staleWhileRevalidate(request, cache);
    default: return staleWhileRevalidate(request, cache);
  }
}

async function cacheFirst(request, cache) {
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    if (request.headers.get('accept')?.includes('image/')) {
      return new Response(
        '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><rect fill="var(--bg-tertiary)" width="400" height="400"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="system-ui" fill="var(--text-muted)" font-size="16">Image unavailable</text></svg>',
        { headers: { 'Content-Type': 'image/svg+xml' } }
      );
    }
    throw error;
  }
}

async function networkFirst(request, cache) {
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (request.headers.get('accept')?.includes('text/html')) {
      return cache.match('/index.html') || new Response('Offline', { status: 503 });
    }
    throw error;
  }
}

async function staleWhileRevalidate(request, cache) {
  const cached = await cache.match(request);

  const fetchPromise = fetch(request)
    .then(response => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);

  return cached || fetchPromise;
}

// ============================================================
// BACKGROUND SYNC - Offline Orders
// ============================================================
self.addEventListener('sync', event => {
  if (event.tag === 'sync-orders') {
    event.waitUntil(syncOrders());
  }
});

async function syncOrders() {
  try {
    const db = await openDB();
    const pendingOrders = await db.getAll('pendingOrders');

    for (const order of pendingOrders) {
      try {
        const response = await fetch('https://script.google.com/macros/s/AKfycbwJ3Wc4tubFk9l3RMX3MdwoWsyqXe_o793BJqbIe_jtKlTsej9m6Caas68ouJHbIF4-QA/exec', {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(order)
        });

        if (response.ok) {
          await db.delete('pendingOrders', order.id);
        }
      } catch (error) {
        console.log('[SW] Failed to sync order:', order.id);
      }
    }
  } catch (error) {
    console.log('[SW] Background sync failed:', error);
  }
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('JhumurHutDB', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = event => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('pendingOrders')) {
        db.createObjectStore('pendingOrders', { keyPath: 'id' });
      }
    };
  });
}

// ============================================================
// PUSH NOTIFICATIONS
// ============================================================
self.addEventListener('push', event => {
  if (!event.data) return;

  const data = event.data.json();
  const options = {
    body: data.body,
    icon: 'https://raw.githubusercontent.com/JhumurHut/global/refs/heads/main/Logo.png',
    badge: 'https://raw.githubusercontent.com/JhumurHut/global/refs/heads/main/symbol.png',
    vibrate: [200, 100, 200],
    data: data.data,
    actions: [
      { action: 'view', title: 'View Order' },
      { action: 'dismiss', title: 'Dismiss' }
    ],
    requireInteraction: true,
    tag: data.tag || 'order-update'
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();

  if (event.action === 'view' && event.notification.data?.orderId) {
    event.waitUntil(
      clients.openWindow(`/account.html?tab=orders&order=${event.notification.data.orderId}`)
    );
  }
});

// ============================================================
// MESSAGE HANDLING
// ============================================================
self.addEventListener('message', event => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
  if (event.data === 'clearCache') {
    caches.keys().then(names => names.forEach(name => caches.delete(name)));
  }
  if (event.data?.type === 'cache-order' && event.data.order) {
    // Cache order for background sync
    const db = await openDB();
    await db.put('pendingOrders', event.data.order);
  }
});

console.log('[SW] Service Worker v2 loaded - Jhumur Hut');