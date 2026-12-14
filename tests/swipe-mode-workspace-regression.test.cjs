'use strict';
/* Desktop Swipe Mode fits inside the viewport at changing in-app zoom while
   leaving mobile rules and every other section untouched. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html'),css=read('swipe-mode-workspace.css'),sw=read('sw.js');

test('viewport-compensated shell is scoped to desktop Swipe Mode',()=>{
  assert.match(css,/@media\s*\(min-width:900px\)\s*and\s*\(hover:hover\)\s*and\s*\(pointer:fine\)/);
  assert.match(css,/body\[data-atlas-view="tinderMode"\] \.shell/);
  assert.match(css,/width:var\(--ux-viewport-compensated-width,var\(--ux-shell-width,100%\)\)!important/);
  assert.match(css,/max-width:var\(--ux-shell-max-width,1540px\)!important/);
  assert.match(css,/margin-inline:auto!important/);
  assert.match(css,/body\[data-atlas-view="tinderMode"\] #tinderMode\.active/);
  assert.match(css,/min-height:calc\(100svh \/ var\(--ux-page-zoom,1\) - 135px\)!important/);
  assert.match(css,/justify-content:center!important/);
});

test('swipe card and shortcuts are contained and comfortable rather than oversized',()=>{
  assert.match(css,/width:min\(100%,920px\)!important/);
  assert.match(css,/width:min\(100%,780px\)!important/);
  assert.match(css,/\.tdProgrammeName\s*\{\s*font-size:clamp\(22px,1\.6vw,29px\)!important/);
  assert.match(css,/\.tdAction\s*\{\s*width:61px!important;height:61px!important/);
  assert.match(css,/\.tdFloatingDecisions \.tdLauncher\s*\{\s*min-width:67px!important;min-height:43px!important/);
  assert.doesNotMatch(css,/\.tdCardDeck\s*\{[^}]*min-height:clamp\(520px/s);
});

test('desktop swipe card is naturally sized with compact, readable vertical spacing',()=>{
  assert.match(css,/\.tdCardTop\s*\{\s*margin-bottom:7px!important/);
  assert.match(css,/\.tdMetrics > div\s*\{\s*padding:8px 10px!important/);
  assert.match(css,/\.tdVerdict ul\s*\{\s*gap:5px!important/);
  assert.match(css,/\.tdShowDetails\s*\{\s*margin:3px 0 4px!important/);
  assert.match(css,/\.tdSwipeCard\s*\{\s*padding:clamp\(15px,1\.05vw,19px\)!important/);
  assert.doesNotMatch(css,/\.tdSwipeCard\s*\{[^}]*height:\d+px/s);
});

test('the workspace stylesheet is versioned in the page and PWA cache',()=>{
  const asset='swipe-mode-workspace.css?v=20261121swipe-layout4';
  assert.ok(html.includes(asset),'Homepage must load the workspace stylesheet');
  assert.ok(sw.includes(asset),'Offline cache must include the workspace stylesheet');
  assert.match(sw,/CACHE_NAME='placement-atlas-shell-\d{4}-\d{2}-\d{2}-v\d+-[^']+'/);
  assert.match(html,/atlas-release" content="2026-11-21-[^"]+"/);
});

test('Swipe Mode reopens after a reload, from a #/swipe link and from Back/Forward',()=>{
  // Swipe Mode is mounted on demand, so startup must ask the loader to open it instead of falling back to Explore.
  const lazy=read('atlas-lazy-swipe.js'),session=read('session-ui.js');
  assert.match(lazy,/window\.AtlasLazySwipe=\{request,isPending:/);
  assert.match(session,/openWhenMounted\(saved\.tab\)/,'saved-view restore must open Swipe Mode once mounted');
  assert.match(session,/want&&openWhenMounted\(want\)/,'a #/swipe link must open Swipe Mode once mounted');
  assert.match(session,/if\(!document\.getElementById\(tab\)\)\{openWhenMounted\(tab\);return;\}/,'Back/Forward must open Swipe Mode once mounted');
  assert.doesNotMatch(session,/const tab=available\.has\(saved\.tab\)\?saved\.tab:'explore'/,'never send a saved Swipe Mode view to Explore');
  assert.match(session,/if\(!choseDuringStartup\(\)\)/,'a tab chosen during loading must win over the saved view');
});

test('a tap on Swipe Mode is never swallowed by the hover preload on phones',()=>{
  // iOS Safari cancels a tap's click when the synthetic mouseover changes the page.
  const lazy=read('atlas-lazy-swipe.js');
  assert.match(lazy,/matchMedia\?\.\('\(hover:hover\) and \(pointer:fine\)'\)/);
  assert.match(lazy,/realHover\?\.matches&&event\.target\.closest\('\[data-tab="tinderMode"\]'\)\)load\(\)/);
});
