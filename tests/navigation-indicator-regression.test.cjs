'use strict';
/* Prevent the "ghost pill" overlapping navigation tabs on reload, scroll,
   resize or first paint in any palette or color theme. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const html=read('index.html'),script=read('motion-effects.js');
const styles=read('motion-effects.css'),sw=read('sw.js');

test('no detached slider is constructed in navigation',()=>{
  assert.doesNotMatch(script,/createElement\s*\(\s*['"]span['"]\s*\)/);
  assert.doesNotMatch(script,/nav\.append\(marker\)|active\.offsetLeft|translate3d\(/);
  assert.match(script,/classList\.remove\(['"]tabMotionReady['"]\)/);
  assert.match(script,/querySelectorAll\(['"]\.atlasTabIndicator['"]\)/);
});
test('a legacy slider stays hidden, even with stale JavaScript',()=>{
  assert.match(styles,/\.atlasTabIndicator\s*\{\s*display:none!important\s*\}/);
  assert.doesNotMatch(styles,/\.tab\.active\s*\{\s*background:transparent!important/);
});
test('new versions of both assets are loaded and prefetched by the PWA',()=>{
  const css='motion-effects.css?v=20261121nav-pill-fix1';
  const js='motion-effects.js?v=20261121nav-pill-fix1';
  for(const src of [css,js]){
    assert.ok(html.includes(src),'Homepage missing: '+src);
    assert.ok(sw.includes(src),'Offline shell missing: '+src);
  }
  const swipeCss='swipe-mode-workspace.css?v=20261121swipe-layout4';
  assert.ok(html.includes(swipeCss),'Homepage missing Swipe Mode workspace stylesheet');
  assert.ok(sw.includes(swipeCss),'Offline shell missing Swipe Mode workspace stylesheet');
  assert.match(sw,/CACHE_NAME='placement-atlas-shell-\d{4}-\d{2}-\d{2}-v\d+-[^']+'/);
});
test('primary tab controls remain in the markup and operate via existing handlers',()=>{
  for(const id of ['explore','shortlist','simulator','tinderMode','learn','prefs']){
    assert.match(html,new RegExp('data-tab="'+id+'"'),'Missing nav tab '+id);
  }
});

test('page zoom controls stay hidden until browser scale actually changes',()=>{
  const vm=require('node:vm');
  let active=false,timer;
  const events={},viewportEvents={},control={tabIndex:0,removeAttribute(){this.tabIndex=0}};
  const dock={querySelectorAll:()=>[control],querySelector:()=>null,classList:{add(){active=true},remove(){active=false}},addEventListener(){}};
  const window={devicePixelRatio:2,visualViewport:{scale:1,addEventListener:(name,fn)=>viewportEvents[name]=fn},
    addEventListener:(name,fn)=>events[name]=fn,matchMedia:()=>({addEventListener(){},removeEventListener(){}}),
    setTimeout:fn=>(timer=fn,1),clearTimeout(){}};
  vm.runInNewContext(read('atlas-zoom-on-scroll.js'),{window,document:{getElementById:()=>dock,addEventListener(){}}});
  assert.equal(active,false);
  assert.equal(events.scroll,undefined);
  events.resize();assert.equal(active,false);
  window.devicePixelRatio=2.5;events.resize();assert.equal(active,true);
  timer();assert.equal(active,false);
  window.visualViewport.scale=1.2;viewportEvents.resize();assert.equal(active,true);
  timer();assert.equal(active,false);
});


test('Swipe Mode shows the final flame SVG before the lazy module loads',()=>{
  const button=html.match(/<button\b[^>]*data-tab="tinderMode"[^>]*>([\s\S]*?)<\/button>/)?.[1];
  const firstPaint=button?.match(/<span class="tdNavFlame"[^>]*>(<svg[\s\S]*?<\/svg>)<\/span>/)?.[1];
  const mounted=read('tinder-mode.js').match(/^\s*flame:'(<svg.*?<\/svg>)',/m)?.[1];
  assert.ok(mounted,'Missing final flame SVG in Swipe Mode module');
  assert.equal(firstPaint,mounted,'First-paint flame must match the mounted icon exactly');
  assert.doesNotMatch(button,/♧/,'Do not render a temporary placeholder');
  assert.match(button,/<span class="atlasTabLabel">Swipe Mode<\/span>/);
});
