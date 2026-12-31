const cachePrefix = 'songanh-truyen-offline-';
const cacheName = cachePrefix + '2';
const offlinePage = '/offline';
const offlineStyle = '/offline.css';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName)
    .then(cache => cache.addAll([offlinePage, offlineStyle]))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(cachePrefix) && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (url.pathname === offlineStyle) {
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(offlineStyle) ?? fetch(request)));
    return;
  }

  // Only shell navigations can fall back. Story data always comes from the network.
  const shell = url.pathname === '/' || url.pathname === '/lich-su' || url.pathname === '/nguon' ||
    /^\/truyen\/[a-z0-9][a-z0-9-]{0,119}\/?$/.test(url.pathname);
  if (request.mode !== 'navigate' || !shell) return;
  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(offlinePage) ?? Response.error();
  }));
});
