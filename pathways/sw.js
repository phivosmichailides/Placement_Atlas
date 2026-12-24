/* Service worker for /pathways/ only. The pharmacy app's worker covers the whole site and falls back to the pharmacy
 * home page when offline, so this narrower one takes over for these pages. Network first, so an update shows at once.
 * It only ever touches its own cache. */
const CACHE = 'atlas-pathways-v1';
const SHELL = ['index.html', 'styles.css', 'app/theme.js', '/vendor/leaflet.js', '/vendor/leaflet.css', '/fonts/PlusJakartaSans-VariableFont_wght.woff2', '/placement-atlas-globe.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('atlas-pathways-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') cache.put(request, response.clone());
      return response;
    } catch (error) {
      const saved = await cache.match(request, { ignoreSearch: request.mode === 'navigate' }) || (request.mode === 'navigate' && await cache.match('index.html'));
      if (saved) return saved;
      throw error;
    }
  })());
});
