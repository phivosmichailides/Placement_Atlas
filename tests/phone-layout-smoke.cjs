'use strict';
/* The pharmacy planner on phone and iPad screens, by touch.
 *   node tests/phone-layout-smoke.cjs             Chromium
 *   ENGINE=webkit node tests/phone-layout-smoke.cjs   Safari's engine, which finds faults that Chromium does not
 * It starts its own server, and nothing outside this computer is asked for. SHOTS=folder keeps pictures.
 * ONLY=decisions,mapByTouch runs just those. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const playwright=require('playwright'),engine=playwright[process.env.ENGINE||'chromium'];
const ROOT=path.resolve(__dirname,'..'),TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png'};
const server=http.createServer((q,r)=>{let f=decodeURIComponent(new URL(q.url,'http://x').pathname);if(f.endsWith('/'))f+='index.html';const full=path.join(ROOT,f);if(!full.startsWith(ROOT+path.sep)||!fs.existsSync(full)||!fs.statSync(full).isFile()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPES[path.extname(full)]||'text/plain'});fs.createReadStream(full).pipe(r)});
const SIZES=[['small iPhone',320,568],['iPhone SE',375,667],['iPhone',393,852],['Pro Max',430,932],['on its side',852,393],['iPad mini',744,1133],['iPad Air',820,1180],['iPad mini on its side',1133,744],['iPad Air on its side',1180,820]];
const DONE='.placement[data-atlas-detail-tabs="1"]';
let browser,base,passed=0;const ok=(value,text)=>{assert.ok(value,text);passed++;console.log('ok  ',text)};
const shot=(page,name)=>process.env.SHOTS?page.screenshot({path:path.join(process.env.SHOTS,name.replace(/\W+/g,'-')+'.png')}):null;
async function open(width,height,{dark=false,liked=0,quiz=false}={}){
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block',colorScheme:dark?'dark':'light'});
  await context.route(url=>url.origin!==base,route=>route.abort());
  await context.addInitScript(({dark,quiz})=>{localStorage.setItem('phivos-onboarding-v1',JSON.stringify({completed:true}));if(quiz)localStorage.setItem('phivos-desk-v2',JSON.stringify({prefs:{onboarding:{region:'London',environment:'mixed',community:'fine'}}}));localStorage.setItem('placement-atlas-marketing-consent-v1',JSON.stringify({choice:'reject',at:Date.now()}));if(dark)localStorage.setItem('oriel-desk-theme-v1','dark')},{dark,quiz});
  const page=await context.newPage(),errors=[];// Safari's engine reports this when a page is resized while it is measured. Nothing fails: the rest is measured in the next frame.
  page.on('pageerror',e=>{if(!/^ResizeObserver loop completed with undelivered notifications/.test(e.message))errors.push(e.message)});page.setDefaultTimeout(20000);
  await page.goto(base+'/');await page.waitForSelector('#results .placement');
  await page.waitForFunction(sel=>{const all=document.querySelectorAll('#results > .placement[data-id]');return all.length&&all.length===document.querySelectorAll('#results > '+sel).length},DONE);
  for(let i=0;i<liked;i++)await page.evaluate(i=>setMark(placements[i],{status:'yes'}),i);
  return {page,context,errors};
}
const wide=page=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
// The place on a page is put back two frames after a change of tab, and a busy computer can be slow to give them.
const go=(page,tab)=>page.evaluate(async tab=>{switchTab(tab);for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)},tab).then(()=>page.waitForTimeout(400));
const topOf=(page,id)=>page.evaluate(id=>{const c=[...document.querySelectorAll('#results > .placement')].find(x=>x.dataset.id===id);return c?c.getBoundingClientRect().top:null},id);

async function layout([name,width,height]){
  const {page,context,errors}=await open(width,height,{liked:1});
  ok(true,name+': every card has its finished design');
  await shot(page,name);
  const head=await page.evaluate(()=>{const h=document.querySelector('.atlasStickyHeader h1'),r=document.createRange();r.selectNodeContents(h);const tabs=[...document.querySelectorAll('.atlasStickyHeader nav.tabs > *')].filter(t=>t.getClientRects().length);
    const end=Math.max(...[...r.getClientRects()].map(x=>x.right)),next=document.querySelector('.atlasHeaderUtilities').getBoundingClientRect().left;return {over:end-next,lines:new Set([...r.getClientRects()].map(x=>Math.round(x.top))).size,clipped:h.scrollWidth-h.clientWidth,tabs:tabs.map(t=>{const b=t.getBoundingClientRect();return {t:t.textContent.trim(),broken:[...t.querySelectorAll('*'),t].some(e=>[...e.childNodes].some(n=>{if(n.nodeType!==3||!n.data.trim())return false;return n.data.trim().split(/\s+/).some(w=>{const q=document.createRange(),i=n.data.indexOf(w);q.setStart(n,i);q.setEnd(n,i+w.length);return q.getClientRects().length>1})})),left:b.left,right:b.right,row:Math.round(b.top),h:b.height}})}});
  ok(head.lines<=2&&head.clipped<=1&&head.over<=0,name+': the name is whole, and nothing covers it: '+JSON.stringify([head.lines,head.clipped,head.over]));
  if(width<=760){ok(head.tabs.length===6&&head.tabs.every(t=>t.left>=0&&t.right<=width+.5&&t.h>=44&&!t.broken),name+': all six tabs are on the screen, big enough, with no word broken: '+head.tabs.map(t=>t.t+(t.broken?' BROKEN':'')))}
  if(width>=1100){const rows=new Set(head.tabs.map(t=>t.row)).size;ok(rows===1&&head.tabs.length===6&&head.tabs.every((t,i)=>!i||t.left>=head.tabs[i-1].right-1),name+': the tabs are in one row')}
  for(const tab of ['explore','shortlist','simulator','learn','prefs','outcome','compare']){await go(page,tab);const over=await wide(page);assert.ok(over<=1,`${name}: ${tab} is ${over}px too wide`)}
  ok(true,name+': no page slides sideways');
  await go(page,'explore');await page.evaluate(()=>scrollTo({top:1500,behavior:'instant'}));await page.waitForTimeout(300);
  const kept=await page.evaluate(()=>Math.max(0,document.querySelector('.atlasStickyHeader').getBoundingClientRect().bottom));
  ok(kept<=(width<=760||width>=1100||height<500?112:152),name+': the header leaves room to read, '+Math.round(kept)+'px');await shot(page,name+' scrolled');
  // The biggest button on the page has to do something.
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.waitForTimeout(200);await page.getByRole('button',{name:'Explore programmes'}).first().tap();await page.waitForTimeout(1500);
  const landed=await page.evaluate(()=>({top:document.querySelector('#results > .placement').getBoundingClientRect().top,header:document.querySelector('.atlasStickyHeader').getBoundingClientRect().bottom,h:innerHeight}));
  ok(landed.top>=landed.header-1&&landed.top<landed.h*.75,name+': Explore programmes goes to the programmes, '+Math.round(landed.top)+' under a header that ends at '+Math.round(landed.header));await shot(page,name+' explore');
  // Swipe Mode: the whole card and everything to tap, without scrolling. (A tablet held upright keeps its own page.)
  if(width<=430||width>height){
    await page.evaluate(()=>AtlasLazySwipe.request());await page.waitForSelector('#tinderMode.active .tdSwipeCard');await page.waitForTimeout(500);
    const game=await page.evaluate(()=>['#tinderMode .tdSwipeCard:not(.tdNextCard)','#tinderNo','#tinderYes','#tinderSuper','#tdMobileUndo'].map(s=>{const b=document.querySelector(s).getBoundingClientRect();return {s,seen:b.width>0&&b.left>=0&&b.top>=0&&b.right<=innerWidth+.5&&b.bottom<=innerHeight+.5,b}}));
    const [card,...buttons]=game.map(x=>x.b);
    ok(game.every(x=>x.seen)&&buttons.every(b=>b.top>=card.bottom-1||b.left>=card.right-1)&&card.height>=240,name+': Swipe Mode fits the screen, '+game.map(x=>x.seen?'yes':x.s+' NO'));await shot(page,name+' swipe');
    await page.locator('#tinderYes').tap();await page.waitForFunction(()=>!document.getElementById('tdMobileUndo').disabled);await page.waitForTimeout(700);await page.locator('#tdMobileUndo').tap();await page.waitForTimeout(300);
  }
  assert.deepEqual(errors,[]);await context.close();
}
// As if on a slower phone. Only Chromium can.
const slowly=async(page,rate)=>{if(!process.env.ENGINE||process.env.ENGINE==='chromium')await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate',{rate})};
async function decisions(){
  const {page,context,errors}=await open(393,852);
  const id=await page.evaluate(()=>document.querySelectorAll('#results > .placement')[2].dataset.id),card=page.locator('#results > .placement[data-id="'+id+'"]');
  const state=()=>card.evaluate(c=>({open:c.classList.contains('uxExpanded'),tab:c.querySelector('.atlasCardTabActive')?.dataset.atlasCardTab,top:c.getBoundingClientRect().top,slid:c.querySelector('.atlasCardTabs').scrollLeft,done:c.dataset.atlasDetailTabs}));
  const settled=()=>page.waitForFunction(sel=>{const all=document.querySelectorAll('#results > .placement[data-id]');return all.length&&all.length===document.querySelectorAll('#results > '+sel).length},DONE).then(()=>page.waitForTimeout(900));
  await card.locator('[data-ux-expand]').tap();await card.locator('[data-atlas-card-tab="assessment"]').tap();
  for(const [name,act] of [['a decision',async()=>{await card.locator('.decisionPicker > summary').tap();await card.locator('[data-value="love"]').scrollIntoViewIfNeeded();return card.locator('[data-value="love"]')}],['Compare',async()=>{const b=card.locator('[data-action="compare"]');await b.scrollIntoViewIfNeeded();return b}]]){
    const button=await act();await page.waitForTimeout(500);const before=await state();
    // Watched as each frame is shown: the card may not jump away and come back.
    await page.evaluate(id=>{window.tops=[];const look=()=>{const c=[...document.querySelectorAll('#results > .placement')].find(x=>x.dataset.id===id);window.tops.push(c?c.getBoundingClientRect().top:null);if(window.tops.length<70)next()},next=()=>requestAnimationFrame(()=>setTimeout(look,0));next()},id);
    await slowly(page,4);await button.tap();await settled();await slowly(page,1);const after=await state(),worst=await page.evaluate(top=>Math.max(...window.tops.map(t=>t===null?9999:Math.abs(t-top))),before.top);
    ok(after.open&&after.tab==='assessment'&&after.slid>0&&Math.abs(after.slid-before.slid)<=2&&Math.abs(after.top-before.top)<=2&&worst<=2,name+' leaves the card open, on its tab, where it was: '+JSON.stringify([before,after,worst]));
  }
  ok(await page.evaluate(id=>mark(placements.find(p=>p.id===id)).status==='love'&&state.compare[0]===id,id),'and both are saved');await shot(page,'after a decision');
  await page.evaluate(()=>{window.taps=[];for(const type of ['touchstart','click'])addEventListener(type,e=>window.taps.push(type+' '+Math.round(performance.now())+' '+(e.target.textContent||'').trim().slice(0,20)),true)});
  const close=card.locator('[data-ux-expand]');await close.tap();const at=await state(),label=await close.textContent();ok(!at.open&&/View/.test(label),'the card can still be closed: '+JSON.stringify([at,label,await page.evaluate(()=>window.taps)]));
  assert.deepEqual(errors,[]);await context.close();
}
async function compareTable(){
  for(const [width,height] of [[320,568],[393,852]]){
    const {page,context,errors}=await open(width,height);
    await page.evaluate(()=>{state.compare=placements.slice(0,3).map(p=>p.id);save();switchTab('compare')});await page.waitForTimeout(300);
    const seen=await page.evaluate(()=>{const w=document.querySelector('#compare .compareWrap').getBoundingClientRect(),cells=[...document.querySelectorAll('.compareTable tbody tr:first-child td')].map(c=>c.getBoundingClientRect()),label=document.querySelector('.compareTable tbody tr:first-child th').getBoundingClientRect();return {whole:cells.filter(c=>c.left>=w.left-1&&c.right<=w.right+1).length,above:label.bottom<=cells[0].top+1}});
    ok(seen.whole>=2&&seen.above,width+': two programmes side by side, under the name of the row '+JSON.stringify(seen));await shot(page,width+' compare');
    ok(await page.getByRole('columnheader').count()===4&&await page.getByRole('rowheader',{name:'Salary',exact:true}).count()===1&&await page.getByRole('row').first().getByRole('columnheader',{name:/Attribute/}).count()===1,width+': it is still a table to a screen reader');
    const [first,...rest]=await page.evaluate(()=>state.compare),cross=page.locator('[data-compare-remove]').first(),box=await cross.boundingBox();ok(box.width>=44&&box.height>=44,width+': the cross is big enough');
    await cross.tap();ok(await page.evaluate(([first,rest])=>!state.compare.includes(first)&&JSON.stringify(state.compare)===JSON.stringify(rest)&&document.querySelectorAll('.compareTable tbody tr:first-child td').length===2,[first,rest]),width+': and takes out that one only');
    assert.deepEqual(errors,[]);await context.close();
  }
}
async function mapByTouch(){
  const {page,context,errors}=await open(393,852);
  await page.waitForFunction(()=>window.__sectorPinsInstalled);await page.locator('#placementMap').evaluate(m=>m.scrollIntoView({block:'center'}));await page.waitForTimeout(500);
  const look=()=>page.evaluate(()=>({y:scrollY,lat:placementMap.getCenter().lat}));
  if(engine.name()==='chromium'){// Real fingers. Only Chromium can be given them.
    const cdp=await context.newCDPSession(page),box=await page.locator('#placementMap').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
    const swipe=async(fingers,dy)=>{const at=d=>Array.from({length:fingers},(_,i)=>({x:x-50+i*100,y:y+d,id:i}));await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:at(0)});for(let i=1;i<=10;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:at(dy*i/10)});await page.waitForTimeout(16)}const hint=await page.locator('.atlasMapTwoFingers').evaluate(h=>h.classList.contains('on'));await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(700);return hint};
    let before=await look(),hint=await swipe(1,-110),after=await look();ok(after.y-before.y>60&&after.lat===before.lat&&hint,'one finger over the map scrolls the page, and says how to move the map: '+JSON.stringify([before,after,hint]));
    await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),before.y);await page.waitForTimeout(1700);
    before=await look();await swipe(2,-90);after=await look();ok(Math.abs(after.y-before.y)<3&&after.lat<before.lat-.01,'two fingers move the map, and not the page: '+JSON.stringify([before,after]));
    await page.locator('#atlasMapExpand').tap();await page.waitForTimeout(500);before=await look();hint=await swipe(1,-110);after=await look();ok(after.lat<before.lat-.01&&!hint,'one finger moves the expanded map');
    await page.locator('#atlasMapFocusClose').tap();await page.waitForTimeout(400);
  }else{
    ok(await page.evaluate(()=>!placementMap.dragging.enabled()&&/pan-y/.test(getComputedStyle(document.getElementById('placementMap')).touchAction)),'one finger over the map is left to the page');
    await page.locator('#atlasMapExpand').tap();await page.waitForTimeout(400);ok(await page.evaluate(()=>placementMap.dragging.enabled()),'one finger moves the expanded map');await page.locator('#atlasMapFocusClose').tap();await page.waitForTimeout(400);
  }
  ok(await page.evaluate(()=>!placementMap.dragging.enabled()),'and the map in the page is as it was after closing');
  assert.deepEqual(errors,[]);await context.close();
}
// The programmes arrive long after every limit there used to be. Repeating timers run 25 times faster here, so that "long" is three seconds.
async function slowConnection(){
  const context=await browser.newContext({viewport:{width:393,height:852},hasTouch:true,isMobile:true,serviceWorkers:'block'});let arrive;const held=new Promise(done=>{arrive=done});
  await context.route(url=>url.origin!==base,route=>route.abort());await context.route(/oriel-2026\.part/,async route=>{await held;await route.continue()});
  await context.addInitScript(()=>{localStorage.setItem('placement-atlas-marketing-consent-v1',JSON.stringify({choice:'reject',at:Date.now()}));const every=window.setInterval;window.setInterval=(f,ms,...rest)=>every(f,Math.max(1,ms/25),...rest)});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/');
  const button=page.getByRole('button',{name:'Find my matches'}).first();await button.tap();
  ok(await page.evaluate(()=>document.documentElement.classList.contains('atlasQuizWaiting')&&document.getElementById('toast').classList.contains('show')),'an early tap on Find my matches is seen to be waiting');
  await page.waitForTimeout(3500);await shot(page,'waiting for the quiz');arrive();
  await page.waitForSelector('.onboardOverlay');ok(!await page.evaluate(()=>document.documentElement.classList.contains('atlasQuizWaiting')),'and opens the quiz when it can');
  await page.waitForFunction(()=>window.__sectorPinsInstalled&&window.OrielMapStats&&document.getElementById('undoDesk')&&document.querySelector('.atlasStatToolbarPremium')&&document.querySelector('.atlasAdvancedFilters')&&document.getElementById('atlasOfferOverlay'));ok(true,'however late the programmes, the page is finished: map, undo, statistics, filters and offers');
  assert.deepEqual(errors,[]);await context.close();
}
async function journeys(){
  const {page,context,errors}=await open(393,852,{liked:3,quiz:true});
  const ids=await page.evaluate(()=>placements.slice(0,3).map(p=>p.id));
  // From the shortlist panel, half way down the page.
  await page.evaluate(()=>scrollTo({top:2500,behavior:'instant'}));await page.waitForTimeout(200);await page.locator('#uxDrawerLauncher').tap();
  const row=page.locator('.uxDrawerItem',{has:page.getByRole('button',{name:'View programme'})}).first(),id=await row.getAttribute('data-programme-id');await page.waitForTimeout(500);await shot(page,'panel');
  await row.getByRole('button',{name:'View programme'}).tap();await page.waitForTimeout(2200);let top=await topOf(page,id);ok(top!==null&&top>=0&&top<300,'View programme goes to the programme, '+Math.round(top));await shot(page,'after view programme');
  // From For You.
  await go(page,'foryou');const button=page.locator('#reco [data-open]').first(),wanted=await button.getAttribute('data-open');await button.scrollIntoViewIfNeeded();await button.tap();await page.waitForTimeout(2200);top=await topOf(page,wanted);ok(top!==null&&top>=0&&top<300,'so does Open in Explore, '+Math.round(top));
  // Taking one off the panel by its cross.
  const count=()=>page.evaluate(()=>placements.filter(p=>SHORT.has(mark(p).status)).length),kept=await count();
  await page.locator('#uxDrawerLauncher').tap();await page.waitForTimeout(500);const cross=page.locator('.uxDrawerItem .atlasRemoveShortlist').first(),box=await cross.boundingBox();
  ok(box.width>=44&&box.height>=44&&await cross.evaluate(e=>getComputedStyle(e).opacity)==='1','the cross in the shortlist panel can be seen, and is big enough for a thumb');await shot(page,'panel crosses');
  await cross.tap();await page.waitForTimeout(500);ok(await count()===kept-1,'and it takes that programme off the shortlist');
  assert.deepEqual(errors,[]);await context.close();
}
async function details(){
  const {page,context,errors}=await open(393,852);
  const pill=page.locator('#uxDrawerLauncher');ok(await pill.locator('svg').isVisible()&&await pill.evaluate(e=>getComputedStyle(e).opacity)==='1','the shortlist button has its bookmark, and is not see-through');
  const filters=page.locator('#uxFilterSidebar'),refine=page.getByRole('button',{name:'Refine filters'});ok(!await filters.isVisible(),'the filters start closed on a phone');
  await refine.tap();ok(await filters.isVisible()&&await page.locator('#search').isVisible(),'one tap opens them, with the search');
  // Typing draws the list once, not once for each letter.
  await page.evaluate(()=>{window.draws=0;new MutationObserver(()=>window.draws++).observe(document.getElementById('results'),{childList:true})});
  await page.locator('#search').focus();ok(await page.evaluate(()=>!placements.some(p=>p.desc.includes('\\n'))),'no description has \\n written in it');await page.keyboard.type('royal free',{delay:30});await page.waitForTimeout(900);const draws=await page.evaluate(()=>window.draws);ok(draws>=1&&draws<=2,'a search is drawn when the typing stops, '+draws);
  ok(await page.evaluate(()=>[...document.querySelectorAll('#results > .placement')].length>0&&document.getElementById('search').value==='royal free'),'and finds something');
  await page.waitForFunction(sel=>document.querySelector('#results > '+sel),DONE);
  const start=await page.evaluate(()=>[...document.querySelectorAll('#results .atlasCardFactGrid')].map(x=>x.textContent).join(' '));ok(/19 July 2027|\d{1,2} [A-Z][a-z]+ 2027/.test(start)&&!/00:00/.test(start),'dates are written for people');
  // Sign-in, with nothing on the other end.
  await page.evaluate(()=>PlacementAtlasAccount.openSignIn('signup'));await page.waitForFunction(()=>/could not load/i.test(document.getElementById('toast').textContent)&&document.getElementById('toast').classList.contains('show'));ok(true,'a sign-in that cannot start says so');
  const saved=await page.evaluate(()=>{const s=document.querySelector('.uxPagerSize select');s.value='all';return localStorage.getItem('oriel-desk-page-size-v2')});ok(saved!=='all','the page size kept for next time is never All');
  assert.deepEqual(errors,[]);await context.close();
}
(async()=>{
  await new Promise(done=>server.listen(0,'127.0.0.1',done));base='http://127.0.0.1:'+server.address().port;browser=await engine.launch();
  const only=process.env.ONLY,jobs=[...SIZES.map(size=>()=>layout(size)),journeys,details,decisions,compareTable,mapByTouch,slowConnection].filter(job=>!only||only.split(',').includes(job.name)),failed=[];let at=0;
  await Promise.all([0,1,2].map(async()=>{while(at<jobs.length){const job=jobs[at++];try{await job()}catch(error){failed.push(error)}}}));
  await browser.close();server.close();failed.forEach(e=>console.error('FAIL',e.stack.slice(0,900)));
  console.log(`${passed} checks passed, ${failed.length} groups failed`);process.exitCode=failed.length?1:0;
})();
