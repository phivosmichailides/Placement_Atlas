'use strict';
/* Swipe Mode must survive a page reload and open from a #/swipe link.
   Swipe Mode is loaded on demand (atlas-lazy-swipe.js), so it is not on the page when the saved
   view and the address are restored. A reload happens after every release (pwa.js refreshes the
   page once the new version takes over), and phones reload background tabs on their own; both used
   to drop people back on Explore and wipe #/swipe from the address. */
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const http=require('http'),fs=require('fs'),path=require('path');
const root=process.cwd();
const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const relative=(pathname.startsWith('/')?pathname.slice(1):pathname)||'index.html';
  const filename=path.join(root,relative);
  try{
    const ext=path.extname(filename).toLowerCase();
    const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.geojson':'application/geo+json; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
    res.setHeader('Content-Type',types[ext]||'application/octet-stream');
    res.end(fs.readFileSync(filename));
  }catch{res.statusCode=404;res.end();}
});
const view=page=>page.evaluate(()=>({
  tab:document.querySelector('nav.tabs .tab.active')?.dataset.tab||'',
  panel:document.querySelector('.shell > section.panel.active')?.id||'',
  hash:location.hash
}));
// Settle: catalogue loaded, session restore and the first route finished, and nothing moves for 3 s.
async function settled(page){
  await page.waitForFunction(()=>typeof placements!=='undefined'&&placements.length>1000,null,{timeout:30000});
  let last='',stableSince=Date.now();
  while(Date.now()-stableSince<3000){
    await page.waitForTimeout(250);
    const now=JSON.stringify(await view(page));
    if(now!==last){last=now;stableSince=Date.now();}
  }
  return view(page);
}
const expectView=async(page,expected,label)=>{
  const actual=await settled(page);
  for(const [key,value] of Object.entries(expected))assert.equal(actual[key],value,`${label}: ${key} was ${JSON.stringify(actual[key])}, expected ${JSON.stringify(value)} (${JSON.stringify(actual)})`);
};
async function freshPage(browser,cpu=1){
  const context=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
  await context.addInitScript(()=>{
    try{
      localStorage.setItem('phivos-onboarding-v1','1');
      localStorage.setItem('phivos-onboarding-profile-v1',JSON.stringify({region:'',environment:'mixed',priorities:[],salary:'',hours:'',community:'some'}));
    }catch{}
  });
  const page=await context.newPage();
  if(cpu>1){const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});}
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  return {context,page,errors};
}
const tapTab=(page,tab)=>page.locator(`nav.tabs [data-tab="${tab}"]`).first().click({timeout:20000});
// Swipe Mode on a phone scrolls the top tab bar out of view; press the tab the way the app's own menus do.
const pressTab=(page,tab)=>page.evaluate(id=>document.querySelector(`nav.tabs [data-tab="${id}"]`).click(),tab);

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${server.address().port}/`;
  const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-zygote']});
  const failures=[];
  const check=async(name,fn)=>{
    try{await fn();console.log('ok   - '+name);}
    catch(error){failures.push(name);console.log('FAIL - '+name+'\n       '+error.message);}
  };
  try{
    await check('reloading on Swipe Mode reopens Swipe Mode and keeps #/swipe',async()=>{
      const {context,page,errors}=await freshPage(browser);
      await page.goto(base);await settled(page);
      await tapTab(page,'tinderMode');
      await expectView(page,{tab:'tinderMode',panel:'tinderMode',hash:'#/swipe'},'after tapping Swipe Mode');
      await page.reload();
      await expectView(page,{tab:'tinderMode',panel:'tinderMode',hash:'#/swipe'},'after reload');
      assert.deepEqual(errors,[]);
      await context.close();
    });
    await check('a #/swipe link opens Swipe Mode in a new session',async()=>{
      const {context,page,errors}=await freshPage(browser);
      await page.goto(base+'#/swipe');
      await expectView(page,{tab:'tinderMode',panel:'tinderMode',hash:'#/swipe'},'opened from link');
      assert.deepEqual(errors,[]);
      await context.close();
    });
    await check('Back and Forward to Swipe Mode after a reload',async()=>{
      const {context,page}=await freshPage(browser);
      await page.goto(base);await settled(page);
      await tapTab(page,'tinderMode');await settled(page);
      await pressTab(page,'shortlist');await settled(page);
      await page.reload();
      await expectView(page,{tab:'shortlist',hash:'#/shortlist'},'reloaded on Shortlist');
      await page.goBack();
      await expectView(page,{tab:'tinderMode',panel:'tinderMode',hash:'#/swipe'},'Back to Swipe Mode');
      await context.close();
    });
    await check('reloading on Shortlist still returns to Shortlist',async()=>{
      const {context,page}=await freshPage(browser);
      await page.goto(base);await settled(page);
      await tapTab(page,'shortlist');await settled(page);
      await page.reload();
      await expectView(page,{tab:'shortlist',panel:'shortlist',hash:'#/shortlist'},'after reload');
      await context.close();
    });
    await check('a tab tapped while the page is still loading is not overridden by the saved view',async()=>{
      const {context,page}=await freshPage(browser,4);
      await page.goto(base);await settled(page);
      await page.reload({waitUntil:'domcontentloaded'});
      // Tap before the catalogue has loaded and the saved view (Explore) is put back.
      const early=await page.evaluate(()=>typeof placements==='undefined'||!placements.length);
      await tapTab(page,'tinderMode');
      await expectView(page,{tab:'tinderMode',panel:'tinderMode',hash:'#/swipe'},`tapped Swipe Mode during load (tapped early: ${early})`);
      await context.close();
    });
    await check('tapping Swipe Mode during load and then another tab keeps the other tab',async()=>{
      const {context,page}=await freshPage(browser,4);
      await page.goto(base);await settled(page);
      await page.reload({waitUntil:'domcontentloaded'});
      await tapTab(page,'tinderMode');
      await page.waitForTimeout(150);
      await pressTab(page,'shortlist');
      await expectView(page,{tab:'shortlist',panel:'shortlist',hash:'#/shortlist'},'changed mind during load');
      await context.close();
    });
  }finally{
    await browser.close();server.close();
  }
  if(failures.length){console.error(`\n${failures.length} Swipe Mode route check(s) failed.`);process.exit(1);}
  console.log('\nSwipe Mode survives reloads, links and Back/Forward.');
})().catch(error=>{console.error(error);process.exit(1);});
