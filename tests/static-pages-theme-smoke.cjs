'use strict';
/* Validate the separate reading pages inherit the same appearance and header. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
let browser=null;
(async()=>{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote']});
 const base=(process.env.TARGET||'http://127.0.0.1:8000/').replace(/\/$/,'')+'/';
 const page=await browser.newPage({viewport:{width:1365,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'privacy.html',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{localStorage.setItem('oriel-desk-theme-v1','dark');localStorage.setItem('oriel-desk-palette-v1','copper')});
 const paths=['privacy.html','terms.html','support.html','about.html','guide.html','programme-snapshot.html','industry-foundation-training.html','press.html'];
 let expectedWidth=null;
 for(const path of paths){
  console.log('Checking static article: '+path);
  await page.goto(base+path,{waitUntil:'domcontentloaded',timeout:30000});
  await page.locator('.paDocHeader .paDocBrand').waitFor({state:'visible',timeout:10000});
  const state=await page.evaluate(()=>{
   const header=document.querySelector('.paDocHeader');
   return {
    theme:document.documentElement.dataset.theme,
    palette:document.documentElement.dataset.palette,
    bg:getComputedStyle(document.body).backgroundColor,
    width:header.getBoundingClientRect().width,
    nav:!!header.querySelector('nav[aria-label="Site navigation"]'),
    toggle:!!header.querySelector('#paDocTheme'),
    content:!!document.querySelector('main')
   };
  });
  assert.equal(state.theme,'dark',path+' should use the saved dark appearance');
  assert.equal(state.palette,'forest',path+' should ignore retired palette choices');
  assert.equal(state.bg,'rgb(23, 25, 27)',path+' should have the dark page background');
  assert(state.nav&&state.toggle&&state.content,path+' should keep navigation and article content');
  if(expectedWidth===null)expectedWidth=state.width;
  assert(Math.abs(state.width-expectedWidth)<3,path+' header should match other reading pages: '+JSON.stringify(state));
 }
 // Press-only viewport checks: verify text inside the capsule is centred, no clip,
 // two-line headline, loaded portrait, and a genuinely coloured dark comparison.
 for(const width of [320,390,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  await page.waitForFunction(()=>document.fonts.status==='loaded');
  const review=await page.evaluate(()=>{
   const pill=document.querySelector('.press-pill'),head=document.querySelector('.press-hero h1');
   const range=document.createRange();range.selectNodeContents(pill);
   const bounds=pill.getBoundingClientRect();
   const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0);
   const walker=document.createTreeWalker(head,NodeFilter.SHOW_TEXT);
   const lineTops=[];let node;
   while((node=walker.nextNode())){const r=document.createRange();r.selectNodeContents(node);for(const box of r.getClientRects())if(box.width>0&&!lineTops.some(y=>Math.abs(y-box.top)<3))lineTops.push(box.top)}
   return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,
    pillFits:rects.every(r=>r.left>=bounds.left+5&&r.right<=bounds.right-5&&r.top>=bounds.top&&r.bottom<=bounds.bottom),
    pillCentred:rects.every(r=>Math.abs((r.left+r.right-bounds.left-bounds.right)/2)<3),
    headlineLines:lineTops.length,
    columnColor:getComputedStyle(document.querySelector('.press-comparison-head span:last-child')).backgroundColor,
    fitColors:['.press-fit-score','.press-fit-positive','.press-fit-tradeoffs'].map(x=>getComputedStyle(document.querySelector(x)).backgroundColor)};
  });
  assert(review.pillFits&&review.pillCentred,'Press badge is clipped or off centre: '+JSON.stringify(review));
  assert(review.scrollWidth<=width+2,'Press page has horizontal overflow: '+JSON.stringify(review));
  assert.equal(review.headlineLines,2,'Press headline must remain two lines at '+width);
  assert.equal(review.columnColor,'rgb(59, 114, 95)','Dark comparison header should retain a green accent');
  assert.equal(new Set(review.fitColors).size,3,'Fit score, reasons and trade-offs must remain visually distinct');

 }
 await page.locator('.press-lead-portrait').scrollIntoViewIfNeeded();
 await page.locator('.press-lead-portrait').evaluate(img=>img.decode());
 assert(await page.locator('.press-lead-portrait').evaluate(img=>img.naturalWidth===980),'Project lead portrait failed to load');
 fs.mkdirSync('/tmp/oriel-map-theme-smoke',{recursive:true});
 await page.setViewportSize({width:1365,height:900});
 await page.screenshot({path:'/tmp/oriel-map-theme-smoke/press-dark-desktop.png',fullPage:true});
 await page.locator('#paDocTheme').click();
 assert.equal(await page.locator('html').getAttribute('data-theme'),'light','Theme toggle should switch to light');
 const lightFit=await page.locator('.press-fit-score').evaluate(el=>getComputedStyle(el).backgroundColor);
 assert.equal(lightFit,'rgb(220, 236, 225)','Light strong-fit example should be sage green');
 await page.screenshot({path:'/tmp/oriel-map-theme-smoke/press-light-desktop.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'/tmp/oriel-map-theme-smoke/press-light-mobile.png',fullPage:true});

 await page.goto(base+'privacy.html',{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('html').getAttribute('data-theme'),'light','Reading pages should remember the chosen theme');
 assert(!errors.length,'Reading pages must not throw: '+errors.join(' | '));
 // A direct link must reach its heading even when the web font arrives late and moves the text.
 const linked=await browser.newPage({viewport:{width:390,height:844}});
 await linked.route('**/*.ttf*',async route=>{await new Promise(done=>setTimeout(done,600));await route.continue();});
 await linked.goto(base+'privacy.html#delete-account',{waitUntil:'load'});
 await linked.waitForTimeout(2500);
 const [heading,bar]=await linked.evaluate(()=>[document.getElementById('delete-account').getBoundingClientRect().top,document.querySelector('.paDocHeader').getBoundingClientRect().bottom]);
 assert(heading>=bar&&heading<bar+60,'The account deletion link should stop at its heading, below the page header: '+heading);
 await browser.close();
 console.log('Static reading pages share an accessible header and persistent light/dark mode.');
})().catch(async error=>{console.error(error);try{await browser?.close()}catch{}process.exitCode=1});