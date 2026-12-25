/* Service worker for /pathways/ only. The pharmacy app's worker covers the whole site and falls back to the pharmacy
 * home page when offline, so this narrower one takes over for these pages. Network first, so an update shows at once.
 * It only ever touches its own cache. */
/* Written by scripts/pathways/stamp.py, here and in every link between these files. Each version has its own cache. */
const VERSION = '20261225134852-00a8442b34';
const CACHE = `atlas-pathways-${VERSION}`;
const versioned = file => /^(app|data)\/|^styles\.css$/.test(file) ? `${file}?v=${VERSION}` : file;
/* Everything a first visit needs to work offline afterwards. A test checks that no app file is missing. */
const SHELL = ['index.html', 'styles.css', 'app/theme.js',
  'app/core/allocation.js', 'app/core/catalogue.js', 'app/core/criteria.js', 'app/core/csv.js', 'app/core/dates.js', 'app/core/explain.js', 'app/core/extras.js', 'app/core/facts.js', 'app/core/flags.js', 'app/core/geo.js', 'app/core/html.js', 'app/core/idb.js', 'app/core/import.js', 'app/core/platform.js', 'app/core/ranking.js',
  'app/core/recommend.js', 'app/core/review.js', 'app/core/score.js', 'app/core/searches.js', 'app/core/setup.js', 'app/core/shortlist.js', 'app/core/specialty.js', 'app/core/store.js', 'app/core/xlsx.js', 'app/professions/dentistry.js', 'app/professions/medicine.js',
  'app/ui/app.js', 'app/ui/dates.js', 'app/ui/dentistry.js', 'app/ui/explain.js', 'app/ui/facts.js', 'app/ui/map.js', 'app/ui/medicine.js', 'app/ui/pages.js', 'app/ui/parts.js', 'app/ui/review.js', 'app/ui/saved.js', 'app/ui/setup.js',
  'data/index.json', 'data/medicine.json', 'data/dentistry.json', 'data/medicine-sample.json', 'data/dentistry-sample.json',
  '/vendor/leaflet.js', '/vendor/leaflet.css', '/fonts/PlusJakartaSans-VariableFont_wght.woff2', '/placement-atlas-globe.svg'];
self.addEventListener('install', e => e.waitUntil((async () => {
  // For a few minutes after a release the network may hand out an old copy of this file beside a new page. Such a pair would not work offline, so wait for the next try.
  const fresh = file => new Request(versioned(file), { cache: 'no-cache' }), page = await fetch(fresh('index.html'));
  if (!page.ok || !(await page.clone().text()).includes(`?v=${VERSION}"`)) throw new Error('The page is from another version');
  const cache = await caches.open(CACHE); await cache.addAll(SHELL.filter(f => f !== 'index.html').map(fresh)); await cache.put('index.html', page);
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('atlas-pathways-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // Ask the server about the page itself every time. The browser may still hold one from another version for ten minutes, even offline.
      // By address, because Chrome may answer the request itself from that saved copy while this worker starts.
      const response = await (request.mode === 'navigate' ? fetch(url.href, { cache: 'no-cache', redirect: 'manual' }) : fetch(request));
      // Not the page: it may name files that are not saved yet. Offline, the installed page and its own files are used.
      // Unpublished data is never kept: it is only for the visit that asked for it.
      if (response.ok && response.type === 'basic' && request.mode !== 'navigate' && !url.pathname.includes('/staging/')) cache.put(request, response.clone());
      return response;
    } catch (error) {
      const saved = await cache.match(request.mode === 'navigate' ? 'index.html' : request);
      if (saved) return saved;
      throw error;
    }
  })());
});
