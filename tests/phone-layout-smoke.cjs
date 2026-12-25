'use strict';
/* The pharmacy planner on phone and iPad screens, by touch.
 *   node tests/phone-layout-smoke.cjs             Chromium
 *   ENGINE=webkit node tests/phone-layout-smoke.cjs   Safari's engine, which finds faults that Chromium does not
 * It starts its own server, and nothing outside this computer is asked for. SHOTS=folder keeps pictures. */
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
const go=(page,tab)=>page.evaluate(tab=>switchTab(tab),tab).then(()=>page.waitForTimeout(400));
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
  await go(page,'explore');await page.evaluate(()=>scrollTo(0,1500));await page.waitForTimeout(300);
  const kept=await page.evaluate(()=>Math.max(0,document.querySelector('.atlasStickyHeader').getBoundingClientRect().bottom));
  ok(kept<=(width<=760||width>=1100||height<500?112:152),name+': the header leaves room to read, '+Math.round(kept)+'px');await shot(page,name+' scrolled');
  // The biggest button on the page has to do something.
  await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(200);await page.getByRole('button',{name:'Explore programmes'}).first().tap();await page.waitForTimeout(1500);
  const landed=await page.evaluate(()=>({top:document.querySelector('#results > .placement').getBoundingClientRect().top,header:document.querySelector('.atlasStickyHeader').getBoundingClientRect().bottom,h:innerHeight}));
  ok(landed.top>=landed.header-1&&landed.top<landed.h*.75,name+': Explore programmes goes to the programmes, '+Math.round(landed.top)+' under a header that ends at '+Math.round(landed.header));await shot(page,name+' explore');
  assert.deepEqual(errors,[]);await context.close();
}
async function journeys(){
  const {page,context,errors}=await open(393,852,{liked:3,quiz:true});
  const ids=await page.evaluate(()=>placements.slice(0,3).map(p=>p.id));
  // From the shortlist panel, half way down the page.
  await page.evaluate(()=>scrollTo(0,2500));await page.waitForTimeout(200);await page.locator('#uxDrawerLauncher').tap();
  const row=page.locator('.uxDrawerItem',{has:page.getByRole('button',{name:'View programme'})}).first(),id=await row.getAttribute('data-programme-id');await page.waitForTimeout(500);await shot(page,'panel');
  await row.getByRole('button',{name:'View programme'}).tap();await page.waitForTimeout(2200);let top=await topOf(page,id);ok(top!==null&&top>=0&&top<300,'View programme goes to the programme, '+Math.round(top));await shot(page,'after view programme');
  // From For You.
  await go(page,'foryou');const button=page.locator('#reco [data-open]').first(),wanted=await button.getAttribute('data-open');await button.scrollIntoViewIfNeeded();await button.tap();await page.waitForTimeout(2200);top=await topOf(page,wanted);ok(top!==null&&top>=0&&top<300,'so does Open in Explore, '+Math.round(top));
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
  const jobs=[...SIZES.map(size=>()=>layout(size)),journeys,details],failed=[];let at=0;
  await Promise.all([0,1].map(async()=>{while(at<jobs.length){const job=jobs[at++];try{await job()}catch(error){failed.push(error)}}}));
  await browser.close();server.close();failed.forEach(e=>console.error('FAIL',e.stack.slice(0,900)));
  console.log(`${passed} checks passed, ${failed.length} groups failed`);process.exitCode=failed.length?1:0;
})();
