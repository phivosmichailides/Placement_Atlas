'use strict';
const CACHE_NAME='placement-atlas-shell-2026-12-24-v178-pathways-guard';
const ROOT=new URL('./',self.registration.scope).href;
const EXTRA_ASSETS=[
  'atlas-premium.css?v=20261210profile1','atlas-static-pages.css?v=20261210polish1','atlas-static-pages.js?v=20261211press1',
  'programme-title-format.js?v=20261209titles1',
  'swipe-mode-workspace.css?v=20261121swipe-layout4',
  'motion-effects.css?v=20261121nav-pill-fix1',
  'linkedin-consent.js?v=20261124qa1','linkedin-consent.css?v=20261122compact1',
  'member-profile.js?v=20261120latin1','member-profile.css?v=20261113experience1','atlas-experience.css?v=20261113navigationfix1','responsive-fit.css?v=20261113responsive1','atlas-grid-performance.css?v=20261120d','footer-viewport.js?v=20261113responsive1','offer-journey.js?v=20261122unified1','cloud-auth.css?v=20261112members1','cloud-password-auth.css?v=20261113turnstile1',
  'explore-clarity.css?v=20261121clarity1',
  'atlas-shortlist-compact.css?v=20261122gridfocus1',
  'atlas-cohesion.css?v=20261211shortlistMap1','atlas-zoom-on-scroll.js?v=20261209quiet1','atlas-navigation.js?v=20261214header1','atlas-navigation.css?v=20261214cdn1','atlas-map-tones.css?v=20261111tone2',
  'atlas-completion.css?v=20261214cdn1','shortlist-refinement.css?v=20261123locationcol1','shortlist-refinement.js?v=20261209titles1','learning-library.js?v=20261210guidance1','learning-industry-guide.css?v=20261121industry2','industry-foundation-training.html',
  'atlas-interactions.js?v=20261209titles1','atlas-interactions.css?v=20261110ux1','atlas-footer.css?v=20261113responsive1',
  'premium-discovery-preview.js?v=20261209titles1','premium-discovery-preview.css?v=20261111makeover5',
  'premium-card-tabs.js?v=20261215speed1','premium-card-tabs.css?v=20261111makeover5',
  'premium-editorial-palettes.css?v=20261111makeover5','premium-workspace.css?v=20261120for-you-cta1','premium-quiet-interface.css?v=20261111quiet5','premium-workspace.js?v=20261209titles1',
  'placement-refinements.css?v=20261214cdn1','placement-profile.css?v=20261113security2',
  'placement-makeover.css?v=20261111cards2','placement-fixes.css?v=20261122areas1','placement-fixes.js?v=20261111fix3','placement-mobile-navigation.js?v=20261214header2',
  'placement-profile.js?v=20261210premium1','placement-titles.js?v=20261209titles1',
  'placement-atlas-globe.svg','favicon.svg','placement-atlas-compass-pin.webp?v=20261111logo2','manifest.webmanifest',
  'pwa.js?v=20261214calm1',
  'atlas-turnstile.js?v=20261113turnstile1','cloud-password-auth.js?v=20261113turnstile1','supabase-cloud.js?v=20261210premium1','google-identity.js?v=20261113turnstile1','supabase-config.js?v=20261112gsi2','app.js?v=20261224catalogue1','app-base.js?v=20261224catalogue1','app-product.js?v=20261224catalogue1','generic-public.js?v=20261124qa1',
  'sector-map.js?v=20261209titles1','onboarding.js?v=20261210premium1','deadline-dates.js?v=20261122perf1',
  'map-basemap.js?v=20261124qa1','workspace-ux.js?v=20261211shortlistMap1','rail-stations.js?v=20261109national1',
  'location-blacklist.js?v=20261209titles1','specialist-settings.js','area-rules.js',
  'locations-bundled.js?v=20261106a','tube-stations.js?v=20261108tfl2',
  'desk-enhancements.js?v=20261209history1','tinder-mode.js?v=20261214swipeclean1','atlas-lazy-swipe.js?v=20261214swipeclean1','tinder-mode.css?v=20261209swipe2',
  'swipe-mobile-viewport.css?v=20261121mobile2',
  'swipe-mobile-workspace.css?v=20261215topbar1','swipe-mobile-navigation.js?v=20261214swipeclean1',
  'atlas-i18n-parity.js?v=20261124qa1','atlas-i18n-quiz.js?v=20261121quiz1','atlas-i18n-east-asia.js?v=20261121eastasia1','atlas-i18n.js?v=20261210guidance1','atlas-i18n.css?v=20261121el7',
  'commute-guide.js?v=20261106a','commute-profile.js?v=20261106pcfix',
  'programme-preview.js?v=20261111preview2','location-guides.js?v=20261214cdn1',
  'pay-estimate.js?v=20261105c','research-core.js?v=1','research.js?v=20261210polish1',
  'preferences-ui.js?v=20261124qa1','preferences-ui.css?v=20261111slider1','theme-outcome.js?v=20261210premium1',
  'simulator.js?v=20261209titles1','motion-effects.js?v=20261121nav-pill-fix1',
  'explore-efficiency.js?v=20261214cdn1','explore-efficiency.css?v=20261120ranking-menu1',
  'atlas-card-repairs.css?v=20261120cardfix1','atlas-card-repairs.js?v=20261120cardfix1',
  'session-ui.js?v=20261214swiperoute1','interface-polish.js?v=20261107responsive2',
  'data/oriel-2026.part-01.txt','data/oriel-2026.part-02.txt','data/oriel-2026.part-03.txt',
  'data/oriel-2026.part-04.txt','data/oriel-2026.part-05.txt',
  'data/london-borough-labels.geojson','data/tube-stations.json','data/rail-stations-ew.json?v=20261109national1',
  'data/rail-stations-ew-ODbL.txt','data/rail-stations-ew-ATTRIBUTION.md',
  'locations.json','map-styles/editorial-light.json?v=20261214cdn1',
  'map-styles/editorial-dark.json?v=20261214cdn1',
  'vendor/leaflet.js','vendor/leaflet.css','icons/placement-atlas-192.png','icons/placement-atlas-512.png',
  'fonts/PlusJakartaSans-VariableFont_wght.woff2?v=1'
];
const localURL=value=>new URL(value,ROOT).href;
// Medicine and dentistry have their own offline worker, so this one leaves their pages alone.
const PATHWAYS=new URL('pathways',ROOT);
const isPathways=url=>url.origin===PATHWAYS.origin&&(url.pathname===PATHWAYS.pathname||url.pathname.startsWith(PATHWAYS.pathname+'/'));
const MAP_ASSET_CACHE='placement-atlas-map-assets-v1';
const MAP_TILE_CACHE='placement-atlas-map-tiles-v1';
const REMOTE_MAP_ASSETS=[
 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.0.0/dist/maplibre-gl.js',
 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.0.0/dist/maplibre-gl.css',
 'https://cdn.jsdelivr.net/npm/@maplibre/maplibre-gl-leaflet@0.1.4/leaflet-maplibre-gl.js'
];
const MAP_TILE_HOSTS=new Set(['api.maptiler.com','tile.openstreetmap.org']);
const MAP_TILE_CACHE_LIMIT=700;
const MAP_TILE_TRIM_BATCH=32;
let mapTilesCachedSinceTrim=0;
const trimMapTileCache=async cache=>{
 const keys=await cache.keys();
 const excess=Math.max(0,keys.length-MAP_TILE_CACHE_LIMIT);
 for(let i=0;i<excess;i++)await cache.delete(keys[i]);
};
// CacheStorage.keys() enumerates the entire map-tile cache. Calling it for
// each tile causes unnecessary work during map panning/zooming. Prune only
// after a small batch of successful writes; this keeps the cache bounded to
// roughly the previous limit, with at most 31 extra entries between trims.
const maybeTrimMapTileCache=async cache=>{
 if(++mapTilesCachedSinceTrim<MAP_TILE_TRIM_BATCH)return;
 mapTilesCachedSinceTrim=0;
 await trimMapTileCache(cache);
};
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    const urls=new Set([localURL('./'),localURL('index.html'),localURL('manifest.webmanifest'),localURL('icons/placement-atlas-192.png'),localURL('pwa.css?v=20261108atlas1'),localURL('pwa.js?v=20261214calm1'),...EXTRA_ASSETS.map(localURL)]);
    // Do not activate a new worker unless the current app shell was
    // successfully fetched. This preserves the previous working offline app
    // if an update is attempted during a connection failure.
    const response=await fetch(localURL('index.html'),{cache:'reload'});
    if(!response.ok)throw Error('Placement Atlas app shell could not be refreshed.');
    await cache.put(localURL('index.html'),response.clone());
    const html=await response.text();
    for(const match of html.matchAll(/(?:src|href)=["']([^"'#]+)["']/g)){
      try{const url=new URL(match[1],ROOT);if(url.origin===self.location.origin&&!isPathways(url))urls.add(url.href)}catch{}
    }
    // Bound parallel install traffic so a cold visitor can use the live app while offline assets download.
    const pending=[...urls].filter(url=>url!==localURL('index.html'));
    let cursor=0;
    await Promise.all(Array.from({length:4},async()=>{
      while(cursor<pending.length){
        const url=pending[cursor++];
        try{
          const existing=/[?&]v=/.test(new URL(url).search)?await caches.match(url):null;
          if(existing){await cache.put(url,existing);continue;}
          // no-cache revalidates with the browser's copy, so an unchanged file (such as the ~5 MB catalogue) costs a
          // 304 instead of a full download on every release.
          const response=await fetch(url,{cache:'no-cache'});
          if(response.ok&&response.type==='basic')await cache.put(url,response.clone());
        }catch{}
      }
    }));
    // WebGL packages are optional. Cache them on first Editorial use rather
    // than downloading large CDN assets during the fast Streets install.
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('placement-atlas-shell-')&&key!==CACHE_NAME).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.headers.has('range'))return;
  const url=new URL(request.url);
  if(REMOTE_MAP_ASSETS.includes(url.href)){
    event.respondWith((async()=>{
      const cache=await caches.open(MAP_ASSET_CACHE);
      const cached=await cache.match(request,{ignoreVary:true});
      if(cached)return cached;
      try{
        const response=await fetch(request);
        if(response.ok)await cache.put(url.href,response.clone());
        return response;
      }catch{return Response.error();}
    })());
    return;
  }
  if(MAP_TILE_HOSTS.has(url.hostname)){
    event.respondWith((async()=>{
      const cache=await caches.open(MAP_TILE_CACHE);
      const cached=await cache.match(request,{ignoreVary:true});
      if(cached)return cached;
      try{
        const response=await fetch(request);
        if(response.ok||response.type==='opaque'){
          try{await cache.put(request,response.clone());await maybeTrimMapTileCache(cache)}catch{}
        }
        return response;
      }catch{return Response.error();}
    })());
    return;
  }
  if(url.origin!==self.location.origin||isPathways(url))return;
  if(request.mode==='navigate'){
    event.respondWith((async()=>{
      try{
        const response=await fetch(request);
        if(response.ok){const cache=await caches.open(CACHE_NAME);await cache.put(request,response.clone())}
        return response;
      }catch{
        return await caches.match(request)||await caches.match(localURL('index.html'))||new Response('Placement Atlas is offline. Reconnect and refresh to continue.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
      }
    })());
    return;
  }
  if(!/\.(?:js|css|json|geojson|txt|svg|png|webp|webmanifest|html|ttf|woff2)$/i.test(url.pathname))return;
  event.respondWith((async()=>{
    const cached=await caches.match(request);
    // Versioned files (?v=...) change URL whenever their content changes, and
    // every new service worker re-downloads them, so a cached copy is current.
    // Serving it directly avoids ~100 revalidation requests on repeat visits.
    if(cached&&/[?&]v=/.test(url.search))return cached;
    try{
      const response=await fetch(request);
      if(response.ok&&response.type==='basic'){const cache=await caches.open(CACHE_NAME);await cache.put(request,response.clone())}
      return response;
    }catch{return cached||Response.error()}
  })());
});
