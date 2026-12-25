'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const assetURL=(source,name)=>{const safe=name.replaceAll('.','\\.');const found=source.match(new RegExp(safe+'\\?v=[0-9a-z_-]+','i'));assert.ok(found,'Missing versioned asset '+name);return found[0]};
const assertAssetSynced=(html,sw,name)=>assert.equal(assetURL(html,name),assetURL(sw,name),'App/offline cache mismatch for '+name);

test('live project does not ship a copy of the earlier explorer', () => {
  assert.equal(fs.existsSync(path.join(root, 'legacy.html')), false);
  const html = read('index.html');
  const app = read('app-base.js');
  assert.doesNotMatch(html, /legacy\.html|original explorer|forked from|github\.com\/(?!phivosmichailides\/)[^\s"'<>]+\/oriel-placement-explorer/i);
  assert.doesNotMatch(app, /legacy\.html|original explorer|forked from|github\.com\/(?!phivosmichailides\/)[^\s"'<>]+\/oriel-placement-explorer/i);
});

test('current deployable assets contain no obsolete explorer branding or data loader', () => {
  for (const oldFile of ['core.js','ui.js','styles.css','legacy.html']) {
    assert.equal(fs.existsSync(path.join(root,oldFile)),false,`obsolete file remains: ${oldFile}`);
  }
  const html=read('index.html');
  const paths=new Set(['index.html','app.js','app-base.js','app-product.js',
    ...Array.from(html.matchAll(/<script[^>]+src="([^"]+)"/g),m=>m[1].split('?')[0])
      .filter(name=>!/^https?:\/\//.test(name))]);
  for (const filename of paths) {
    const content=read(filename);
    assert.doesNotMatch(content,/legacy\.html|original explorer|forked from|github\.com\/(?!phivosmichailides\/)[^\s"'<>]+\/oriel-placement-explorer/i,
      `Obsolete source attribution in ${filename}`);
  }
  assertAssetSynced(html,read('sw.js'),'app.js');
  assert.match(read('app.js'),/app-product\.js\?v=[0-9a-z_-]+/);
  assert.match(read('app.js'),/generic-public\.js\?v=[0-9a-z_-]+/);
  assert.match(read('app-product.js'),/app-base\.js\?v=[0-9a-z_-]+/);
  assert.match(html,/rail-stations\.js\?v=20261109national1/);
  // The brand title lives in index.html; session-ui.js adds the active view and language.
  assert.match(html,/<title>[^<]*Placement Atlas[^<]*<\/title>/);
  assert.doesNotMatch(read('generic-public.js'),/document\.title=/);
  assert.match(read('session-ui.js'),/document\.title=/);
  assert.doesNotMatch(read('generic-public.js'),/Oriel Placement Desk/);
});

test('site uses maintainer-supplied catalogue without rewriting stable saved IDs', () => {
  const app = read('app-base.js');
  assert.match(app, /const KEY='phivos-desk-v2'/);
  assert.match(app, /const CATALOGUE_PARTS=Object\.freeze/);
  assert.match(app, /id:String\(o\['Programme Number'\]\|\|o\.Preference/);
  assert.match(app, /existingIds\.some\(id=>ids\.has\(id\)\)/);
  assert.match(app, /throw Error\('The public Oriel catalogue is unavailable/);
});

test('maps use independent third-party map libraries and retain data credits', () => {
  const html = read('index.html');
  const basemap = read('map-basemap.js');
  assert.match(html, /id="mapStyle"/);
  assert.match(html, /src="map-basemap\.js/);
  assert.match(basemap, /api\.maptiler\.com\/maps\//);
  assert.match(basemap, /streets-v4-dark/);
  assert.match(basemap, /OpenStreetMap contributors/);
  assert.doesNotMatch(basemap, /openfreemap\.org\/styles/);
  assert.match(basemap, /oriel-basemap-style-v3/);
});

test('programme mini-map credits are unobtrusive but remain accessible and versioned',()=>{
  const html=read('index.html'),sw=read('sw.js'),workspace=read('workspace-ux.js'),css=read('atlas-cohesion.css');
  assertAssetSynced(html,sw,'workspace-ux.js');
  assertAssetSynced(html,sw,'atlas-cohesion.css');
  assert.match(sw,/placement-atlas-shell-2026-12-25-v181-phone-fixes/);
  assert.ok(workspace.includes('function attachMiniMapCredits(map,holder)'));
  assert.ok(workspace.includes('attributionControl?.getContainer?.()'));
  assert.ok(workspace.includes('mapFrame.append(map);panel.append(mapFrame)'));
  assert.ok(workspace.includes('aria-expanded'));
  assert.ok(css.includes('.uxMiniMapCreditsToggle'));
  assert.ok(css.includes('.uxMiniMapCreditsCompact'));
  assert.ok(css.includes('.uxMiniMapCreditsPanel[hidden]{display:none!important}'));
  assert.ok(css.includes('.uxMiniMapCreditsAttribution a'));
  assert.match(css,/#shortlistList \.uxMiniMapFrame \.uxMiniMapCredits\s*\{\s*position:static/);
});

test('public files document historical provenance, not a fictional authorship claim', () => {
  const notice=read('THIRD_PARTY_NOTICES.md');
  assert.match(notice, /originally started from a GitHub fork/);
  assert.match(notice, /copyright rights/);
});

test('Placement Atlas branding and install assets are complete', () => {
  const html=read('index.html');
  assert.match(html,/<title>Placement Atlas \| Independent Oriel Pharmacy Placement Tool<\/title>/);
  assert.ok(html.includes('name="description" content="Placement Atlas helps UK MPharm students compare Oriel'));
  assert.match(html,/<link rel="icon" type="image\/png" sizes="192x192" href="\/icons\/placement-atlas-192\.png">/);
  assert(html.includes('<link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg" media="(prefers-color-scheme: dark)">'));
  assert(html.indexOf('type="image/png"')<html.indexOf('type="image/svg+xml"'));
  assert(read('sw.js').includes("'favicon.svg'"));
  assert.doesNotMatch(html,/fonts\.googleapis\.com|fonts\.gstatic\.com/);
  assert.match(html,/preload[^>]+PlusJakartaSans-VariableFont_wght\.woff2/);
  const typography=read('design-refresh.css');
  assert(typography.includes('@font-face{'));
  assert(typography.includes('font-weight:200 800'));
  assert(typography.includes('font-display:swap'));
  assert(typography.includes('font-family:"Plus Jakarta Sans"'));
  const fontBytes=fs.readFileSync(path.join(root,'fonts/PlusJakartaSans-VariableFont_wght.ttf'));
  assert.deepEqual([...fontBytes.subarray(0,4)],[0,1,0,0],'Plus Jakarta Sans font must be a valid TrueType file');
  const compressedFont=fs.readFileSync(path.join(root,'fonts/PlusJakartaSans-VariableFont_wght.woff2'));
  assert.equal(compressedFont.subarray(0,4).toString(),'wOF2');
  assert.ok(compressedFont.length<fontBytes.length,'Web font must be smaller than the TrueType fallback');
  assert(read('sw.js').includes('fonts/PlusJakartaSans-VariableFont_wght.woff2?v=1'));
  assert.match(html,/rel="manifest"[^>]+manifest\.webmanifest/);
  assert.match(html,/id="installAppBtn"/);
  assert.match(html,/pwa\.js\?v=/);
  const manifest=JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.name,'Placement Atlas');
  assert.equal(manifest.short_name,'Placement Atlas');
  assert.equal(manifest.display,'standalone');
  assert(manifest.icons.some(icon=>icon.sizes==='192x192'&&icon.src==='icons/placement-atlas-192.png'));
  assert(manifest.icons.some(icon=>icon.sizes==='512x512'&&icon.src==='icons/placement-atlas-512.png'));
  assert.match(read('favicon.svg'),/<svg[\s\S]*?<\/svg>/);
  for(const file of ['icons/placement-atlas-192.png','icons/placement-atlas-512.png']){
    const bytes=fs.readFileSync(path.join(root,file));
    assert.deepEqual([...bytes.subarray(0,8)],[137,80,78,71,13,10,26,10],file+' is not a valid PNG');
  }
});

test('primary navigation and footer management use separate, cache-versioned assets', () => {
  const html=read('index.html');
  const sw=read('sw.js');
  assertAssetSynced(html,sw,'atlas-navigation.css');
  assertAssetSynced(html,sw,'atlas-navigation.js');
  assert.match(sw,/atlas-navigation\.css\?v=[0-9a-z_-]+/);
  assert.match(sw,/atlas-navigation\.js\?v=[0-9a-z_-]+/);
  assert.match(read('atlas-navigation.js'),/header\.insertBefore\(nav,/);
  assert.match(read('atlas-navigation.js'),/footer\.insertAdjacentElement\('beforebegin',utilities\)/);
});

test('theme-aware header and muted map remain purely visual changes', () => {
  const html=read('index.html'),nav=read('atlas-navigation.js');
  const theme=read('atlas-map-tones.css'),app=read('desk-enhancements.js');
  assertAssetSynced(html,read('sw.js'),'atlas-map-tones.css');
  assert.match(nav,/headerTools\.append\(headerActions\)/);
  assert.match(html,/<svg class="atlasGlobeMark" viewBox="0 0 64 64"[^>]*stroke="currentColor"/);
  assert.match(html,/<svg class="atlasGlobeMark atlasFooterMark" viewBox="0 0 64 64"[^>]*stroke="currentColor"/);
  assert.doesNotMatch(nav,/logo\.replaceChildren\(mark\)/);
  assert.doesNotMatch(nav,/placement-atlas-compass-pin\.webp/);
  assert.match(nav,/placeHistory\(\)/);
  assert.match(app,/desk:history-ready/);
  assert.match(theme,/streets-editorial-light/);
  assert.match(theme,/streets-editorial-dark/);
  assert.match(read('map-basemap.js'),/keepBuffer:mainMap\?6:3/);
});

test('Tinder Mode preloads a visible three-card stack and keeps it isolated', () => {
  const js=read('tinder-mode.js'),css=read('tinder-mode.css');
  const html=read('index.html'),sw=read('sw.js');
  assertAssetSynced(html,sw,'atlas-lazy-swipe.js');
  assert.ok(read('atlas-lazy-swipe.js').includes('tinder-mode.js?v=20261225mobile10'));
  assert.ok(html.includes('tinder-mode.css?v=20261209swipe2'));
  assert.ok(sw.includes('tinder-mode.js?v=20261225mobile10'));
  assert.ok(sw.includes('tinder-mode.css?v=20261209swipe2'));
  assert.ok(js.includes('const build=(p,underlay=false,depth=1)=>'));
  assert.ok(js.includes('cardSlot.append(thirdCard)'));
  assert.ok(js.includes('const EXIT_MS=640'));
  assert.ok(js.includes('deltaY'));
  assert.ok(js.includes("commit(p,'love',0,deltaY)"));
  assert.ok(js.includes('tdSuperCelebration'));
  assert.doesNotMatch(js,/tdShowingNext/);
  assert.ok(css.includes('display:block!important'));
  assert.ok(css.includes('.tdNextCard.tdThirdCard'));
  assert.ok(css.includes('tdSuperCelebration'));
  assert.ok(css.includes('.tdCardDeck{position:relative;z-index:0'));
  assert.ok(css.includes('.tdActions{position:relative;z-index:1'));
  assert.ok(css.includes('.tdActionLegend{position:relative;z-index:1'));
  assert.ok(css.includes('tdSwipeCard.tdLeaving{opacity:1'));
});
test('Tinder Mode-only directional shines, instruction hints and decision drawers remain scoped', () => {
  const html=read('index.html'),sw=read('sw.js'),js=read('tinder-mode.js'),css=read('tinder-mode.css');
  assertAssetSynced(html,sw,'atlas-lazy-swipe.js');
   assert.match(read('atlas-lazy-swipe.js'),/tinder-mode\.js\?v=20261225mobile10/);
  assert.match(html,/tinder-mode\.css\?v=20261209swipe2/);
  assert.match(sw,/tinder-mode\.js\?v=[0-9a-z_-]+/);
  assert.match(sw,/tinder-mode\.css\?v=20261209swipe2/);
  assert.match(js,/const shine=\(status\)=>/);
  assert.match(js,/tdDirectionalParticles/);
  assert.match(js,/tdSwipeHints/);
  assert.match(js,/const savedLists=\(\)=>/);
  assert.match(js,/tdDecisionDrawer/);
  assert.match(js,/setMark\(p,\{status,priority:''\},false\)/);
  assert.match(css,/body\[data-atlas-view="tinderMode"\] #uxDrawerLauncher/);
  assert.match(css,/tdDragNo/);
  assert.match(css,/tdLeavingSuper/);
});

test('Tinder refines its own programme pool and keeps outgoing stars independent of map',()=>{
  const game=read('tinder-mode.js'),mobile=read('session-ui.js');
  assert.match(game,/const defaultFilters=\(\)=>/);
  assert.match(game,/const exitTwinkles=\(card,status\)=>/);
  assert.match(game,/tdExitTwinkles-/);
  assert.match(game,/id="tinderFilterToggle"/);
  assert.match(game,/id="tinderFilterPanel"/);
  assert.match(game,/ff\.hideDecided/);
  assert.match(mobile,/collapsed=savedCollapse===null\?!!window\.matchMedia\?\.\('\(max-width:760px\)'\)\.matches:savedCollapse==='1'/);
  assert.doesNotMatch(mobile,/mobileFirst\?true:/);
  assert.match(read('atlas-navigation.css'),/max-width:720px/);
  assert.match(read('tinder-mode.css'),/tdExitStar/);
});

test('personal fit requires onboarding and quiz can set appearance without changing map sources', () => {
  const app=read('app-product.js'),quiz=read('onboarding.js'),tinder=read('tinder-mode.js');
  const nav=read('atlas-navigation.css'),html=read('index.html'),sw=read('sw.js');
  assert.match(app,/data-atlas-start-quiz/);
  assert.match(app,/unpersonalised/);
  assert.match(app,/state\.prefs\.onboarding/);
  assert.doesNotMatch(quiz,/data-ob-palette/);
  assert.match(quiz,/data-ob-mode/);
  assert.match(quiz,/window\.OrielCloud\?\.signIn/);
  assert.match(quiz,/Maybe later/);
  assert.match(tinder,/FIT · TAKE QUIZ/);
  assert.match(nav,/atlasSubnavChoices/);
  assert.match(html,/simulator-refinement\.css\?v=20261109fit1/);
  assert.match(sw,/onboarding\.js\?v=[0-9a-z_-]+/);
});

test('premium palette is fixed in Settings, onboarding and cloud hydration; light/dark remains', () => {
  const quiz=read('onboarding.js'),html=read('index.html'),app=read('app.js');
  const workspace=read('workspace-ux.js'),cloud=read('supabase-cloud.js');
  assert.doesNotMatch(html,/data-ux-palette=/);
  assert.doesNotMatch(quiz,/data-ob-palette/);
  assert.match(quiz,/data-ob-mode="light"/);
  assert.match(quiz,/data-ob-mode="dark"/);
  assert.match(html,/data-ux-brightness="light"/);
  assert.match(html,/data-ux-brightness="dark"/);
  for(const source of [html,workspace,quiz,cloud])assert.match(source,/setAttribute\('data-palette','forest'\)/);
  assertAssetSynced(html,read('sw.js'),'atlas-premium.css');
  for(const name of ['app.js','supabase-cloud.js','workspace-ux.js','theme-outcome.js','placement-profile.js'])assertAssetSynced(html,read('sw.js'),name);
  assert.match(app,/onboarding\.js\?v=20261225mobile10/);
  assert.match(read('sw.js'),/onboarding\.js\?v=20261225mobile10/);
  const css=read('atlas-premium.css');
  assert.match(css,/--bg:#f5f5f2; --panel:#fff/);
  assert.match(css,/--bg:#17191b; --panel:#222427/);
  assert.match(css,/env\(safe-area-inset-bottom/);
  assert.match(css,/overflow-y:auto/);
});


test('contextual dashboard actions and compact filters are wired to the live app',()=>{
  const html=read('index.html'),ui=read('atlas-interactions.js'),css=read('atlas-interactions.css');
  const session=read('session-ui.js'),app=read('app.js'),sw=read('sw.js');
  assert.match(html,/atlas-interactions\.js\?v=20261209titles1/);
  assert.match(html,/atlas-interactions\.css\?v=20261110ux1/);
  assert.match(sw,/atlas-interactions\.js\?v=20261209titles1/);
  assert.match(sw,/atlas-interactions\.css\?v=20261110ux1/);
  assert.match(app,/sector-map\.js\?v=[0-9a-z_-]+/);
  for(const action of ['shortlist','catalogue','places','hospital','gp','matches'])
    assert(ui.includes("'"+action+"'"),'Missing dashboard action '+action);
  assert.match(ui,/window\.OrielEnhanceProgrammeCards/);
  assert.match(ui,/window\.OrielReleaseProgrammeCards/);
  assert.match(ui,/Remove preferences/);
  assert.match(ui,/state\.prefs=.*DEFAULT/);
  assert.match(ui,/brand\.addEventListener\('click',goHome\)/);
  assert.match(session,/Viewport changes should not silently override/);
  assert.match(css,/#atlasRefinePill/);
  assert.match(css,/#explore\.uxFiltersCollapsed #uxFilterSidebar/);
});

test('map legend reflects rendered markers and does not duplicate old status dots',()=>{
  const html=read('index.html'),map=read('sector-map.js');
  assert.doesNotMatch(html,/<i class="dot green"><\/i> Shortlisted/);
  assert.doesNotMatch(map,/Muted burgundy ring = shortlisted/);
  assert.match(map,/renderLegend\(displayGroups\)/);
  assert.match(map,/palette\[key\]/);
  assert.match(map,/const visible=new Set\(\)/);
});


test('preference removal refreshes safely and keeps the shortlist',()=>{
  const js=read('atlas-interactions.js');
  const cloud=read('supabase-cloud.js');
  assert.match(js,/const clearPersonalisation=async\(\)=>/);
  assert.match(js,/state\.prefs=.*DEFAULT/);
  assert.match(js,/state\.filters=.*FILTER_DEFAULTS/);
  assert.match(js,/window\.OrielCommuteProfile\?\.save\?\.\('',\{silent:true\}\)/);
  assert.match(js,/window\.OrielCloud\.saveNow\(\)/);
  assert.match(js,/sessionStorage\.removeItem\('oriel-desk-last-view-v1'\)/);
  assert.match(js,/window\.location\.reload\(\)/);
  assert.match(cloud,/const saveNow=async\(\)=>/);
  assert.match(cloud,/return await flush\(\)/);
  assert.match(cloud,/saveNow\};/);
  assert.doesNotMatch(js,/state\.marks\s*=\s*\{\}/);
});

test('map popup titles open the exact programme without removing Open actions',()=>{
  const map=read('sector-map.js');
  const app=read('app-base.js');
  const css=read('atlas-footer.css');
  assert.match(map,/class="atlasPopupTitle" data-open/);
  assert.match(map,/class="atlasPopupOpen" data-open/);
  assert.match(app,/closest\('\[data-open\]'\)/);
  assert.match(css,/atlasPopupProgramme \.atlasPopupTitle/);
});

test('professional footer stays navigation-friendly and keeps existing data tools',()=>{
  const html=read('index.html'),nav=read('atlas-navigation.js');
  const css=read('atlas-footer.css'),sw=read('sw.js');
  assert.match(html,/class="app-footer atlasFooter"/);
  assert.match(html,/atlasFooterGrid/);
  for(const tab of ['explore','foryou','shortlist','compare','simulator','prefs'])
    assert(html.includes('data-atlas-footer-tab="'+tab+'"'));
  assert.match(html,/guide\.html/);
  assert.match(html,/Feedback &amp; ideas/);
  assert.match(html,/2026 Oriel CSV snapshot/);
  assert.match(nav,/preferencesPanel\.append\(utilities\)/);
  assert.match(html,/data-atlas-footer-action="offers"/);
  assert.match(nav,/footer\.querySelectorAll\('\[data-atlas-footer-tab\]'\)/);
  assert.match(nav,/atlasSaveHelp/);
  assert.match(css,/atlasFooterBottom/);
  assert.match(sw,/atlas-footer\.css\?v=20261113responsive1/);
});



test('finishing pass keeps learning, device theme and map colour placement wired',()=>{
  const html=read('index.html'),sw=read('sw.js'),map=read('sector-map.js'),css=read('atlas-completion.css');
  for(const name of ['learning-library.js','atlas-completion.css','premium-quiet-interface.css','premium-workspace.js'])assertAssetSynced(html,sw,name);
  assert.match(html,/setAttribute\('data-palette','forest'\)/);
  assert.match(html,/prefers-color-scheme: dark/);
  assert.match(map,/prefsGrid\.insertBefore\(settings,resetCard\|\|null\)/);
  assert.match(map,/paMapColourReset/);
  assert.match(css,/#prefs \.atlasMapColourSettings \.paMapColourReset/);
  const pager=read('workspace-ux.js');
  for(const option of ["['36','36']","['72','72']","['100','100']","['200','200']","['500','500']","['all','All (may be slower)']"])assert.ok(pager.includes(option),`Missing page-size option ${option}`);
  assert.match(read('tinder-mode.js'),/detailsButton\.textContent='Show details'/);
});

test('fit sorting analyses each programme once instead of recalculating inside the comparator',()=>{
  const source=read('app-base.js');
  const sorted=source.match(/function sorted\(a\)\{[\s\S]*?\n\}/)?.[0]||'';
  assert.match(sorted,/const scored=a\.map\(\(programme,index\)=>\(\{programme,score:analyse\(programme\)\.score,index\}\)\)/);
  assert.match(sorted,/scored\.sort\(\(x,y\)=>y\.score-x\.score/);
  assert.doesNotMatch(sorted,/sort\(\(x,y\)=>analyse\(/);
});

test('premium discovery prototype is reversible and keeps the original programme logic',()=>{
  const html=read('index.html');
  const css=read('premium-discovery-preview.css');
  const js=read('premium-discovery-preview.js');
  const sw=read('sw.js');
  const app=read('app-base.js');
  const product=read('app-product.js');
  assertAssetSynced(html,sw,'premium-discovery-preview.js');
  assert.match(html,/premium-discovery-preview\.css\?v=20261111makeover5/);
  assert.match(sw,/premium-discovery-preview\.js\?v=[0-9a-z_-]+/);
  assert.match(sw,/premium-discovery-preview\.css\?v=20261111makeover5/);
  assert.match(js,/atlasClassic/,'Prototype has a simple off switch');
  assert.match(js,/atlasPremiumPreview/,'Prototype is scoped to its opt-in class');
  assert.match(css,/html\.atlasPremiumPreview/);
  assert.match(js,/className='atlasCompactSummary'/,'Compact summaries are additive');
  assert.match(js,/const cleanTitle=/,'Raw source titles remain preserved');
  assert.match(js,/const details=document\.createElement\('details'\)/,'Advanced controls remain accessible');
  assert.match(js,/for\(const node of advanced\)/,'Controls are moved intact, not duplicated');
  assert.match(js,/region'\)\?\.addEventListener\('change',syncMapToRegion/);
  assert.match(app,/function card\(p,compact=false\)/);
  assert.match(product,/card=\(p,compact=false\)=>/);
  assert.doesNotMatch(js,/state\.marks\s*=/,'Prototype must not overwrite decisions');
  assert.doesNotMatch(js,/localStorage\.clear\s*\(/);
});


test('editorial palette prototype keeps neutral surfaces and six distinct accessible accents',()=>{
  const html=read('index.html'),pwa=read('sw.js'),css=read('premium-editorial-palettes.css');
  assert.match(html,/premium-editorial-palettes\.css\?v=20261111makeover5/);
  assert.match(pwa,/premium-editorial-palettes\.css\?v=20261111makeover5/);
  assert.match(css,/--bg:#141719/);
  assert.match(css,/--panel:#22272A/);
  assert.match(css,/--line:#373E42/);
  assert.match(css,/--ux-accent:#9EBEAD/);
  const stableCanvas=css.split('Give the neutral canvas')[1]?.split('/* Existing palettes')[0]||'';
  assert.match(stableCanvas,/--bg:#141719/,'Exact charcoal canvas must override older palette rules');
  assert.match(stableCanvas,/--panel:#22272A/,'Neutral surfaces must override old green tint');
  assert.match(stableCanvas,/--line:#373E42/,'Neutral border contrast must override legacy palettes');
  for(const palette of ['forest','copper','mauve','amber','cocoa','mono']){
    assert(stableCanvas.includes('data-theme="dark"][data-palette="'+palette+'"]'),
      'Explicit high-specificity dark neutral canvas missing for '+palette);
    assert(stableCanvas.includes('data-theme="light"][data-palette="'+palette+'"]'),
      'Explicit high-specificity light neutral canvas missing for '+palette);
    assert(css.includes('data-theme="dark"][data-palette="'+palette+'"]'),
      'Missing dark palette '+palette);
    assert(css.includes('data-theme="light"][data-palette="'+palette+'"]'),
      'Missing light palette '+palette);
    assert(css.includes('[data-ob-palette="'+palette+'"]'),
      'Missing updated onboarding swatch '+palette);
  }
  assert.match(css,/\.atlasSummaryChipPrimary/,'Informational setting chips must be neutral');
  assert.match(css,/\.salary-value/,'Salary values are read-only information');
  assert.match(css,/\.atlasSummaryChipCaution/,'Warnings keep distinct semantic colour');
  assert.match(css,/\.productIntro\.card/,'Hero should have a neutral surface');
  assert.match(css,/html\.atlasPremiumPreview/,'Palette changes must remain prototype-scoped');
});


test('discovery redesign uses progressive disclosure and concise, evidence-led summaries',()=>{
  const html=read('index.html');
  const sw=read('sw.js');
  const hero=read('premium-discovery-preview.js');
  const heroCss=read('premium-discovery-preview.css');
  const cards=read('premium-card-tabs.js');
  const cardCss=read('premium-card-tabs.css');
  assertAssetSynced(html,sw,'premium-discovery-preview.js');
  assertAssetSynced(html,sw,'premium-card-tabs.js');
  assert.match(cards,/key==='locations'&&previousKey!=='locations'/,'Opening Locations must initialise its lazy mini-map after the tab becomes visible');
  assert.match(hero,/className='atlasHowItWorks'/,'Introductory explanations should remain accessible behind disclosure');
  assert.match(hero,/enhanceNavigation/,'Secondary navigation should be grouped');
  assert.match(hero,/activeAdvanced/,'Active advanced filters should reopen automatically');
  assert.match(hero,/OrielFitMapToScope/,'Region changes should fit the filtered map bounds');
  assert.match(hero,/Hospital rotation: '\+h\+' weeks/,'Fit language should state sourced rotation weeks');
  assert.match(hero,/Stated gross salary/,'Vague salary praise should be replaced by a factual amount');
  assert.match(hero,/atlasTitleExpand/,'Concise programme titles must retain access to their original full names');
  assert.match(heroCss,/atlasTitleExpand/,'The full-title control needs visible keyboard focus styling');
  assert.match(heroCss,/atlasMoreNav/,'Secondary navigation needs a visible More disclosure');
  assert.match(heroCss,/atlasHowItWorks/,'How it works disclosure needs a clear presentation');
  assert.match(cards,/atlasCompactTakeHome/,'Compact cards should show the estimated monthly take-home');
  assert.match(cards,/facts\.push\(\['caution','Travel',postcodes\+' listed postcodes'\]\)/,'Multi-postcode programmes must show supplied location count as a travel check');
  assert.match(cards,/facts\.push\(\['neutral','Skilled Worker visa','Not confirmed'\]\)/,'Unknown sponsorship must remain unconfirmed');
  assert.doesNotMatch(cards,/facts\.push\(\['good','Hospital \+ GP'/,
    'A training setting is factual, not inherently a positive recommendation');
  assert.match(cardCss,/atlasCompactTakeHome/,'Compact take-home needs a readable secondary style');
});


test('preferences remain grouped and the first Explore page stays lightweight', () => {
  const html=read('index.html'),pager=read('workspace-ux.js'),sw=read('sw.js');
  assert.match(html,/<div class="settingsCard card"><div class="eyebrow">LOCATIONS<\/div><h2>Area preferences<\/h2>/);
  assert.doesNotMatch(html,/<div class="settingsCard card><div class="eyebrow">LOCATIONS/);
  assert.match(pager,/const PAGE_SIZE_KEY='oriel-desk-page-size-v2'/);
  assert.match(pager,/let pageSize=read\(PAGE_SIZE_KEY,'36'\)/);
  assert.match(pager, /\['all','All \(may be slower\)'\]/);
  assertAssetSynced(html,sw,'workspace-ux.js');
  assertAssetSynced(html,sw,'atlas-grid-performance.css');
  assert.match(read('atlas-grid-performance.css'),/align-items:baseline!important/);
  assert.match(read('atlas-grid-performance.css'),/margin-top:0!important/);
});


test('programme title enhancers do not duplicate names and navigation rail stays transparent', () => {
  const html=read('index.html'),sw=read('sw.js');
  const preview=read('premium-discovery-preview.js');
  const titles=read('placement-titles.js');
  const workspace=read('workspace-ux.js');
  const css=read('atlas-grid-performance.css');
  assert.match(preview,/title\.querySelector\('\.atlasTitleConcise,\.atlasTitleOriginal,\.atlasTitleExpand'\)/);
  assert.match(preview,/String\(p\.title\|\|p\.employer\|\|title\.textContent\|\|''\)/);
  assert.match(titles,/AtlasPrototypeFormatTitleSpacing/);
  assert.match(workspace,/titleControl\.textContent=isExpanded\?'Less':'Full name'/);
  assert.match(css,/\.uxTitleExpanded>\.atlasTitleConcise/);
  assert.match(css,/nav\.tabs\s*\{/);
  assert.match(css,/background:transparent!important/);
  for(const name of ['premium-discovery-preview.js','placement-titles.js','workspace-ux.js','shortlist-refinement.js','atlas-grid-performance.css'])
    assertAssetSynced(html,sw,name);
});
