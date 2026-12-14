'use strict';
/* Anonymous-browser regression for the current Placement Atlas experience.
   Runs against the checked-out site locally and the deployed public site. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.TARGET||'https://placementatlas.co.uk/';
const output='/tmp/oriel-map-theme-smoke';
fs.mkdirSync(output,{recursive:true});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:1440,height:960},deviceScaleFactor:1});
 const page=await context.newPage();
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.addInitScript(()=>{
   localStorage.clear();
   localStorage.setItem('phivos-onboarding-v1','1');
   localStorage.setItem('oriel-desk-page-size-v1','all');
  });
  await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>!!document.querySelector('script[src*="workspace-ux.js?v=20261211shortlistMap1"]')&&
   !!document.querySelector('script[src*="premium-card-tabs.js?v=20261211miniAttrib1"]')&&
   /atlas-cohesion\.css\?v=20261211shortlistMap1/.test(document.documentElement.innerHTML)&&!!document.querySelector('link[data-atlas-bundle="finish"]'),null,{timeout:20000});
  const rejectButton=page.locator('#atlasCookieNotice .atlasCookieReject');
  if(await rejectButton.count())await rejectButton.click();
  // The primary navigation must be visibly present immediately, without waiting
  // for dataset or asynchronously built simulation/learning modules.
  assert.equal(await page.locator('html').evaluate(el=>el.classList.contains('atlasNavLoading')),false,
    'Navigation is still gated behind an asynchronous loading state');
  assert(await page.locator('header.top nav.tabs').isVisible(),
    'Primary navigation must be visible from first paint');
  for(const id of ['explore','shortlist','simulator','tinderMode','learn','prefs']){
    assert.equal(await page.locator('header.top nav.tabs > .tab[data-tab="'+id+'"]').count(),1,
      'Missing or duplicate first-paint navigation: '+id);
  }
  await page.waitForFunction(()=>typeof placements!=='undefined'&&placements.length===4064&&
    !!document.getElementById('results')&&!!document.querySelector('#uxExplorePager select'),null,{timeout:90000});

  // Explore remains discoverable through actions rather than repeated headings.
  await page.locator('#atlasExploreSubnav .atlasSubnavChoices button').first().waitFor({state:'visible'});
  assert.equal(await page.locator('#atlasExploreSubnav .atlasSubnavIntro').count(),0,
    'Explore should not repeat its heading and instructions above the statistics');
  assert.equal(await page.locator('#explore .atlasStatToolbarPremium > div').count(),0,
    'Statistics should not repeat another workspace title and instruction');
  assert(await page.locator('#explore .atlasStatTogglePremium').isVisible(),
    'Additional statistics must remain discoverable');
  assert.equal((await page.locator('#explore .map-heading h2').innerText()).trim(),'Programme map',
    'The map needs a short, readable title');
  assert.equal(await page.locator('#explore .map-heading .eyebrow').isVisible(),false,
    'The unfiltered map must not repeat the 4,064 count already in the statistics');

  // Verify the new recommended initial zoom before exercising legacy pixel
  // geometry assertions at an explicit 100%, matching their original baseline.
  assert.equal(await page.locator('#uxPageZoomValue').textContent(),'70%',
    'A fresh 1440px laptop must start with the recommended 70% interface zoom');
  assert.equal(await page.locator('#uxPageZoomDock').evaluate(el=>getComputedStyle(el).visibility),'hidden',
    'Page zoom must be unobtrusive on launch');
  await page.evaluate(()=>window.dispatchEvent(new Event('scroll')));
  await wait(150);
  assert.equal(await page.locator('#uxPageZoomDock').evaluate(el=>getComputedStyle(el).visibility),'hidden',
    'Ordinary scroll must not expose the page zoom dock');
  // Chrome native zoom changes DPR, unlike a plain viewport resize.
  const cdp=await context.newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1.25,mobile:false});
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  await page.waitForFunction(()=>document.getElementById('uxPageZoomDock')?.classList.contains('atlasZoomActive'),null,{timeout:3000});
  for(let level=70;level<100;level+=5)await page.locator('#uxPageZoomIn').click();
  assert.equal(await page.locator('#uxPageZoomValue').textContent(),'100%',
    'Manual zoom must remain adjustable and persist within the test session');
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await page.evaluate(()=>{document.activeElement?.blur();window.dispatchEvent(new Event('resize'))});
  await page.waitForFunction(()=>!document.getElementById('uxPageZoomDock')?.classList.contains('atlasZoomActive'),null,{timeout:6000});
  await cdp.detach();
  assert.equal(await page.locator('#uxProfileApplied').evaluate(el=>el.closest('#uxExploreToolbar')?.id),'uxExploreToolbar',
    'Saved preferences belong with programme results, not inside the filter sidebar');
  assert.equal((await page.locator('nav.tabs .tab[data-tab="learn"]').innerText()).trim(),'Guidance');
  const headerSurfaces=await page.locator('.sectionHero.card').evaluateAll(nodes=>nodes.map(node=>{
    const css=getComputedStyle(node);return {section:node.closest('.panel')?.id,radii:[css.borderTopLeftRadius,css.borderTopRightRadius,css.borderBottomLeftRadius,css.borderBottomRightRadius].map(parseFloat),padding:[css.paddingLeft,css.paddingRight].map(parseFloat),border:parseFloat(css.borderLeftWidth)};
  }));
  assert(headerSurfaces.some(x=>x.section==='foryou'),'For You section heading is missing');
  for(const metric of headerSurfaces)assert(metric.radii.every(x=>x>=12)&&metric.padding.every(x=>x>=12)&&metric.border>=1,'Section heading must have rounded corners and inset text: '+JSON.stringify(metric));
  // The complete saved-profile row should be below both labels, and use the
  // toolbar width rather than a narrow column between them.
  const profileLayout=await page.evaluate(()=>{
    const profile=document.getElementById('uxProfileApplied'),chips=document.getElementById('uxProfileAppliedChips');
    const group=profile.parentElement,shortlist=group.querySelector('[data-ux-open-drawer]');
    const previous=[...chips.childNodes],hidden=profile.hidden;
    try{
      profile.hidden=false;
      chips.replaceChildren(...['Region · London','Setting · Industry / research','Priority · Pay','Priority · Work-life balance','Priority · Independence','Minimum salary · £36,000','Hours · ≤40h','Skilled Worker visa · Preferred'].map(label=>{const chip=document.createElement('span');chip.className='uxProfileChip';chip.textContent='✓ '+label;return chip;}));
      const groupRect=group.getBoundingClientRect(),chipRect=chips.getBoundingClientRect(),shortlistRect=shortlist.getBoundingClientRect(),heading=profile.querySelector('.eyebrow').getBoundingClientRect();
      const firstLine=[...chips.children].filter(el=>Math.abs(el.getBoundingClientRect().top-chips.firstElementChild.getBoundingClientRect().top)<2).length;
      return {groupWidth:groupRect.width,chipWidth:chipRect.width,chipTop:chipRect.top,shortlistBottom:shortlistRect.bottom,headingBottom:heading.bottom,firstLine};
    }finally{chips.replaceChildren(...previous);profile.hidden=hidden}
  });
  assert(profileLayout.chipWidth>=profileLayout.groupWidth-2&&profileLayout.chipTop>=Math.max(profileLayout.shortlistBottom,profileLayout.headingBottom)-1,'Preferences must span the full row below the headings: '+JSON.stringify(profileLayout));
  assert(profileLayout.firstLine>=3,'Desktop should fit at least three preference chips on the first line: '+JSON.stringify(profileLayout));
  assert.equal(await page.locator('.atlasSupportButton').getAttribute('href'),'https://www.buymeacoffee.com/placementatlas');


  // First visit uses the light premium identity, visible filters and a lightweight 36-card results page.
  assert.equal(await page.locator('html').getAttribute('data-palette'),'forest','New visitors should start with the fixed premium identity');
  assert.equal(await page.locator('html').getAttribute('data-theme'),'light','New visitors should start in light mode');
  assert.equal(await page.locator('#explore.uxFiltersCollapsed').count(),0,'Filters must start visible on desktop');
  const pageSize=page.locator('#uxExplorePager select');
  assert.equal(await pageSize.inputValue(),'36','Default programme page size should be 36');
  assert.deepEqual(await pageSize.locator('option').evaluateAll(options=>options.map(option=>option.value)),['36','72','100','200','500','all']);
  await page.waitForFunction(()=>document.querySelectorAll('#results .placement').length===36,null,{timeout:45000});
  await pageSize.selectOption('72');
  await page.waitForFunction(()=>document.querySelectorAll('#results .placement').length===72,null,{timeout:45000});
  await page.locator('#uxExplorePager select').selectOption('100');
  await page.waitForFunction(()=>document.querySelectorAll('#results .placement').length===100,null,{timeout:45000});
  await page.locator('#uxExplorePager select').selectOption('36');
  await page.waitForFunction(()=>document.querySelectorAll('#results .placement').length===36,null,{timeout:45000});

  // Grid regression: every card in a row stretches to the same height, its
  // three decision controls align, and the full-width details control is not clipped.
  await page.locator('#uxExploreToolbar [data-ux-layout="grid"]').click();
  await page.waitForFunction(()=>document.documentElement.dataset.layout==='grid'&&
    document.querySelector('#results .placement.atlasSampleCard'),null,{timeout:15000});
  const gridMetrics=await page.locator('#results > .placement.atlasSampleCard').evaluateAll(cards=>cards.slice(0,3).map(card=>{
    const rect=card.getBoundingClientRect();
    const footer=card.querySelector('.decision-quick.atlasCardFooter');
    const buttons=[...footer.querySelectorAll(':scope > [data-action="prefer"],:scope > [data-action="compare"],:scope > [data-action="exclude"]')];
    const details=footer.querySelector('.atlasSampleExpandButton');
    const detailRect=details.getBoundingClientRect();
    return {cardHeight:rect.height,cardBottom:rect.bottom,footerWidth:footer.getBoundingClientRect().width,
      buttonHeights:buttons.map(button=>button.getBoundingClientRect().height),
      detailsWidth:detailRect.width,detailsBottom:detailRect.bottom,detailsHeight:detailRect.height,zoom:Number(getComputedStyle(document.querySelector('.shell')).zoom)||1};
  }));
  assert.equal(gridMetrics.length,3,'The first grid row should contain three programme cards');
  assert(Math.max(...gridMetrics.map(x=>x.cardHeight))-Math.min(...gridMetrics.map(x=>x.cardHeight))<=1,
    'Programme cards in the same grid row should have equal heights: '+JSON.stringify(gridMetrics));
  for(const metric of gridMetrics){
    assert(metric.buttonHeights.length===3&&Math.max(...metric.buttonHeights)-Math.min(...metric.buttonHeights)<=1,
      'Decision controls should have equal heights: '+JSON.stringify(metric));
    assert(metric.detailsWidth>=metric.footerWidth-40,'Full-details control should span the card footer: '+JSON.stringify(metric));
    assert(metric.detailsBottom<=metric.cardBottom+2,'Full-details control is clipped by its programme card: '+JSON.stringify(metric));
    assert(metric.detailsHeight/metric.zoom>=42,'Full-details control should retain a comfortable logical tap target: '+JSON.stringify(metric));
  }
  // Reproduce the reported overlap with actual rendered card styles even if
  // the first dataset rows do not have multiple postcodes or a saved fit.
  const quickReadGeometry=await page.evaluate(()=>{
    const source=document.querySelector('#results > .placement.atlasSampleCard');
    const fixture=source.cloneNode(true);
    const quick=fixture.querySelector('.atlasCardQuickRead');
    quick.innerHTML='<div class="atlasCardQuickSignals"><span class="atlasCardQuickFact atlasCardQuickFact-caution"><i class="atlasCardSignalDot"></i><b>Travel</b><span>2 listed postcodes</span></span><span class="atlasCardQuickFact atlasCardQuickFact-good"><i class="atlasCardSignalDot"></i><b>Skilled Worker visa</b><span>Offered</span></span></div><div class="atlasCardCompactFit"><span class="atlasCardCompactFitLabel">Personal fit</span><strong class="atlasCardCompactFitValue">87 / 100</strong><small>Strong fit</small></div>';
    fixture.style.setProperty('position','absolute','important');
    fixture.style.setProperty('visibility','hidden','important');
    document.querySelector('#results').append(fixture);
    const button=fixture.querySelector('[data-action="prefer"]');
    const exclude=fixture.querySelector('[data-action="exclude"]');
    const footer=fixture.querySelector('.atlasCardFooter');
    const sizes=[];
    const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
    try{
      for(const width of [220,280,340,420,520]){
        fixture.style.setProperty('width',width+'px','important');
        const texts=[...quick.querySelectorAll('.atlasCardQuickFact > b,.atlasCardQuickFact > span,.atlasCardCompactFit > *')];
        const boxes=texts.flatMap(el=>{const range=document.createRange();range.selectNodeContents(el);return [...range.getClientRects()].map(rect=>({rect,text:el.textContent,el}));});
        const collisions=boxes.flatMap((a,i)=>boxes.slice(i+1).filter(b=>a.el!==b.el&&overlap(a.rect,b.rect)).map(b=>[a.text,b.text]));
        const overflow=boxes.filter(({rect,el})=>{const parent=el.closest('.atlasCardQuickFact,.atlasCardCompactFit').getBoundingClientRect();return rect.left<parent.left-1||rect.right>parent.right+1;}).map(x=>x.text);
        exclude.textContent='Exclude';button.textContent='Shortlist';button.classList.remove('selected');
        const before=footer.getBoundingClientRect().height;
        button.textContent='Remove';button.classList.add('selected');
        const after=footer.getBoundingClientRect().height;
        sizes.push({width,collisions,overflow,before,after});
      }
    }finally{fixture.remove()}
    return sizes;
  });
  for(const metric of quickReadGeometry){
    assert.equal(metric.collisions.length,0,'Overlapping quick-read text: '+JSON.stringify(metric));
    assert.equal(metric.overflow.length,0,'Quick-read text leaves its own column: '+JSON.stringify(metric));
    assert(Math.abs(metric.before-metric.after)<=1,'Shortlist state changes footer height: '+JSON.stringify(metric));
  }
  const compactAction=page.locator('#results > .placement.atlasSampleCard [data-action="prefer"]').first();
  await page.waitForFunction(()=>['Shortlist','Remove'].includes(document.querySelector('#results > .placement.atlasSampleCard [data-action="prefer"]')?.textContent),null,{timeout:10000});
  assert.match(await compactAction.getAttribute('aria-label'),/^(Add to|Remove from) shortlist$/);
  assert.equal((await page.locator('#results > .placement.atlasSampleCard .atlasSampleExpandButton').first().textContent()).trim(),'View all details');
  const specialistIntro=await page.locator('#uxFilterSidebar .uxSpecialistIntro').textContent();
  assert.equal(specialistIntro.trim(),'Hide programmes linked to specialist settings you want to avoid.');
  assert.equal(await page.locator('#uxFilterSidebar .uxSpecialistMethod').evaluate(el=>el.open),false,
    'The longer specialist classification explanation should be collapsed by default');
  const firstGridCard=page.locator('#results > .placement.atlasSampleCard').first();
  await firstGridCard.locator('[data-ux-expand]').click();
  await page.waitForFunction(()=>document.querySelector('#results > .placement.atlasSampleCard')?.classList.contains('uxExpanded'),null,{timeout:10000});
  // An open decision menu must overhang the rounded programme card rather
  // than disappear behind the next card in either list or grid layout.
  await firstGridCard.locator('[data-atlas-card-tab="assessment"]').click();
  const picker=firstGridCard.locator('.decisionPicker').first();
  assert((await picker.locator('summary').innerText()).includes('No Ranking'),
    'Default decision should say No Ranking rather than Unmarked');
  await picker.locator('summary').click();
  assert((await picker.locator('.decisionChoice').first().innerText()).includes('No Ranking'),
    'First visible decision menu choice should be labelled No Ranking');
  const dropdown=await picker.evaluate(element=>{
    const card=element.closest('#results > .placement');
    const menu=element.querySelector('.decisionChoices');
    const r=card.getBoundingClientRect(),m=menu.getBoundingClientRect();
    return {open:element.open,overflow:getComputedStyle(card).overflow,
      zIndex:Number(getComputedStyle(card).zIndex),
      menuZ:Number(getComputedStyle(menu).zIndex),
      cardBottom:r.bottom,menuBottom:m.bottom,
      panelOverflow:getComputedStyle(element.closest('.atlasCardPages')).overflow};
  });
  assert(dropdown.open&&dropdown.overflow==='visible'&&dropdown.panelOverflow==='visible',
    'An open decision menu is still clipped by programme-card overflow: '+JSON.stringify(dropdown));
  assert(dropdown.zIndex>=100&&dropdown.menuZ>dropdown.zIndex,
    'Ranking menu is not layered above neighbouring programme cards: '+JSON.stringify(dropdown));
  await picker.locator('summary').press('Escape');
  await firstGridCard.locator('[data-atlas-card-tab="overview"]').click();
  const fitPanelMetrics=await firstGridCard.locator('.fitBreakdown').evaluate(el=>{
    const boxes=[...el.querySelectorAll(':scope > .fitColumn')].map(node=>{
      const r=node.getBoundingClientRect();return {width:r.width,height:r.height};
    });
    const style=getComputedStyle(el);
    return {display:style.display,columns:style.gridTemplateColumns,boxes};
  });
  assert.equal(fitPanelMetrics.display,'grid','Fit explanations should use a grid layout');
  assert.equal(fitPanelMetrics.boxes.length,2,'Both explanation panels should be present');
  assert(Math.abs(fitPanelMetrics.boxes[0].width-fitPanelMetrics.boxes[1].width)<=2,
    'Programme highlights and potential trade-offs should be equal width: '+JSON.stringify(fitPanelMetrics));
  assert(Math.abs(fitPanelMetrics.boxes[0].height-fitPanelMetrics.boxes[1].height)<=2,
    'Programme highlights and potential trade-offs should be equal height: '+JSON.stringify(fitPanelMetrics));
  const bulletMetrics=await firstGridCard.locator('.fitColumn .fitPoint').evaluateAll(points=>points.map(point=>{
    const style=getComputedStyle(point),marker=getComputedStyle(point,'::before');
    const range=document.createRange();range.selectNodeContents(point);
    const textRects=[...range.getClientRects()].filter(rect=>rect.width>0&&rect.height>0);
    return {
      display:style.display,alignItems:style.alignItems,
      markerContent:marker.content,markerMarginTop:marker.marginTop,
      pointLeft:point.getBoundingClientRect().left,
      textLefts:textRects.map(rect=>rect.left)
    };
  }));
  assert(bulletMetrics.length>0,'Expanded programme details should contain fit bullets');
  for(const metric of bulletMetrics){
    assert.equal(metric.display,'flex','Fit bullet and text must share one horizontal row: '+JSON.stringify(metric));
    assert.equal(metric.alignItems,'baseline','Fit bullet must align with the first text baseline: '+JSON.stringify(metric));
    assert.equal(metric.markerMarginTop,'0px','Fit bullet must not be pushed below its words: '+JSON.stringify(metric));
    assert.notEqual(metric.markerContent,'none','Fit bullet marker is missing: '+JSON.stringify(metric));
    assert(metric.textLefts.length>0,'Fit point text has no measurable line boxes: '+JSON.stringify(metric));
    assert(metric.textLefts[0]>=metric.pointLeft+14,'Fit point text must begin after its bullet column: '+JSON.stringify(metric));
    assert(metric.textLefts.every(left=>Math.abs(left-metric.textLefts[0])<=1),
      'Wrapped fit text must remain aligned beneath its first line: '+JSON.stringify(metric));
  }
  await firstGridCard.locator('[data-ux-expand]').click();
  await page.locator('#uxMapScopeToggle').click();
  assert.equal(await page.locator('#uxMapScopeToggle').getAttribute('aria-pressed'),'true',
    'Map should allow an explicit all-filtered-results view');
  await page.locator('#uxMapScopeToggle').click();
  assert.equal(await page.locator('#uxMapScopeToggle').getAttribute('aria-pressed'),'false',
    'Map should return to the fast current-page view');
  await page.locator('#uxExploreToolbar [data-ux-layout="list"]').click();
  await page.waitForFunction(()=>document.documentElement.dataset.layout==='list',null,{timeout:10000});

  const saveNote=page.locator('#uxFilterSidebar .footerbar .smallnote');
  assert.equal(await saveNote.evaluate(el=>getComputedStyle(el).whiteSpace),'nowrap','Saved locally note should stay on one line');
  const firstTitle=page.locator('#results .placement .placementTop h3').first();
  const titleMetrics=await firstTitle.evaluate(el=>({letterSpacing:getComputedStyle(el).letterSpacing,text:el.innerText}));
  assert(parseFloat(titleMetrics.letterSpacing)>=-.5,'Programme title tracking is still too compressed: '+JSON.stringify(titleMetrics));
  const titleSpacing=await page.evaluate(()=>window.AtlasPrototypeCleanTitle(
    'Chelsea&Westminster Hospital + South Southwark PCN(Elm Lodge Practice)',{}
  ));
  assert.equal(titleSpacing,'Chelsea & Westminster Hospital + South Southwark PCN (Elm Lodge Practice)',
    'Programme title spacing should separate ampersands and parenthesised sites cleanly');
  const enhancedTitle=page.locator('#results .placement .placementTop h3:has(.atlasTitleConcise)').first();
  await enhancedTitle.waitFor({state:'attached',timeout:20000});
  const initialTitleState=await enhancedTitle.evaluate(el=>({
    concise:el.querySelectorAll(':scope > .atlasTitleConcise').length,
    original:el.querySelectorAll(':scope > .atlasTitleOriginal').length,
    controls:el.querySelectorAll(':scope > .atlasTitleExpand').length,
    expanded:el.classList.contains('uxTitleExpanded'),
    conciseDisplay:getComputedStyle(el.querySelector('.atlasTitleConcise')).display,
    originalDisplay:getComputedStyle(el.querySelector('.atlasTitleOriginal')).display,
    buttonText:el.querySelector('.atlasTitleExpand')?.textContent.trim(),
    buttonExpanded:el.querySelector('.atlasTitleExpand')?.getAttribute('aria-expanded')
  }));
  assert.deepEqual([initialTitleState.concise,initialTitleState.original,initialTitleState.controls],[1,1,1],
    'A programme heading must be enhanced once, never wrapped twice: '+JSON.stringify(initialTitleState));
  assert.equal(initialTitleState.expanded,false,'Programme titles should start collapsed');
  assert.notEqual(initialTitleState.conciseDisplay,'none','Concise title should be visible initially');
  assert.equal(initialTitleState.originalDisplay,'none','Full title should be hidden until requested');
  assert.equal(initialTitleState.buttonText,'Full name','Initial title control should offer the full name');
  assert.equal(initialTitleState.buttonExpanded,'false','Initial title control should expose collapsed state');
  await enhancedTitle.evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})));
  const expandedTitleState=await enhancedTitle.evaluate(el=>({
    expanded:el.classList.contains('uxTitleExpanded'),
    conciseDisplay:getComputedStyle(el.querySelector('.atlasTitleConcise')).display,
    originalDisplay:getComputedStyle(el.querySelector('.atlasTitleOriginal')).display,
    buttonText:el.querySelector('.atlasTitleExpand')?.textContent.trim(),
    buttonExpanded:el.querySelector('.atlasTitleExpand')?.getAttribute('aria-expanded')
  }));
  assert.equal(expandedTitleState.expanded,true,'Clicking the heading should expand its full title');
  assert.equal(expandedTitleState.conciseDisplay,'none','Expanded title must not repeat the concise title');
  assert.notEqual(expandedTitleState.originalDisplay,'none','Expanded title should show the original name');
  assert.equal(expandedTitleState.buttonText,'Less','Heading expansion must update the visible title control');
  assert.equal(expandedTitleState.buttonExpanded,'true','Heading expansion must update the control accessibility state');
  await enhancedTitle.locator('.atlasTitleExpand').click();
  const collapsedTitleState=await enhancedTitle.evaluate(el=>({
    expanded:el.classList.contains('uxTitleExpanded'),
    conciseDisplay:getComputedStyle(el.querySelector('.atlasTitleConcise')).display,
    originalDisplay:getComputedStyle(el.querySelector('.atlasTitleOriginal')).display,
    buttonText:el.querySelector('.atlasTitleExpand')?.textContent.trim(),
    buttonExpanded:el.querySelector('.atlasTitleExpand')?.getAttribute('aria-expanded')
  }));
  assert.equal(collapsedTitleState.expanded,false,'Full name control should collapse the title');
  assert.notEqual(collapsedTitleState.conciseDisplay,'none','Collapsed title should show the concise name');
  assert.equal(collapsedTitleState.originalDisplay,'none','Collapsed title should hide the original name');
  assert.equal(collapsedTitleState.buttonText,'Full name','Collapsed title control should offer the full name again');
  assert.equal(collapsedTitleState.buttonExpanded,'false','Collapsed title control should expose its state');
  await page.waitForFunction(()=>typeof window.AtlasFormatShortlistTitle==='function',null,{timeout:10000});
  assert.equal(await page.evaluate(()=>window.AtlasFormatShortlistTitle('South Southwark PCN (Elm Lodge Practice)Chelsea & Westminster Hospital')),
    'South Southwark PCN (Elm Lodge Practice) Chelsea & Westminster Hospital',
    'A closing parenthesis must not run into the next word');

  const navThemeAudit=await page.evaluate(async()=>{
    const root=document.documentElement,nav=document.querySelector('.atlasStickyHeader>nav.tabs');
    const oldTheme=root.dataset.theme,oldPalette=root.dataset.palette,results=[];
    for(const theme of ['light','dark'])for(const palette of ['forest','copper','mauve','amber','cocoa','mono']){
      root.dataset.theme=theme;root.dataset.palette=palette;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const style=getComputedStyle(nav);
      results.push({theme,palette,canvas:getComputedStyle(root).getPropertyValue('--bg').trim(),background:style.backgroundColor,image:style.backgroundImage,
        border:style.borderTopWidth,shadow:style.boxShadow});
    }
    if(oldTheme===undefined)delete root.dataset.theme;else root.dataset.theme=oldTheme;
    if(oldPalette===undefined)delete root.dataset.palette;else root.dataset.palette=oldPalette;
    return results;
  });
  assert.equal(navThemeAudit.length,12,'Legacy palette attributes must not change the new design');
  assert(navThemeAudit.every(item=>item.canvas===(item.theme==='dark'?'#17191b':'#f5f5f2')),'Premium canvas must be fixed in both modes');
  assert(navThemeAudit.every(item=>item.background==='rgba(0, 0, 0, 0)'&&item.image==='none'&&item.border==='0px'&&item.shadow==='none'),
    'The navigation rail must remain transparent in every palette and brightness: '+JSON.stringify(navThemeAudit));

  // Preferences: area search and exclusion controls must stay inside their own
  // card, alongside the priorities card on wide screens and stacked on compact screens.
  await page.locator('header.top nav.tabs [data-tab="prefs"]').click();
  await page.waitForFunction(()=>!!document.querySelector('#prefs .geoLikesPane')&&
    !!document.querySelector('#prefs .geoBlacklistPane'),null,{timeout:20000});
  const widePreferences=await page.evaluate(()=>{
    const grid=document.querySelector('#prefs .settings');
    const cards=[...grid.querySelectorAll(':scope > .settingsCard')];
    const priority=cards.find(card=>card.querySelector(':scope > h2')?.textContent.trim()==='Your priorities');
    const area=cards.find(card=>card.querySelector(':scope > h2')?.textContent.trim()==='Area preferences');
    if(!priority||!area)return {found:false};
    const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}};
    return {
      found:true,priority:rect(priority),area:rect(area),
      likesInside:area.contains(grid.querySelector('.geoLikesPane')),
      exclusionsInside:area.contains(grid.querySelector('.geoBlacklistPane')),
      looseLikes:grid.querySelectorAll(':scope > .geoLikesPane').length,
      looseExclusions:grid.querySelectorAll(':scope > .geoBlacklistPane').length
    };
  });
  assert(widePreferences.found,'Your priorities and Area preferences must each be a real settings card');
  assert(widePreferences.likesInside&&widePreferences.exclusionsInside,
    'Both area controls must remain inside the Area preferences card: '+JSON.stringify(widePreferences));
  assert.equal(widePreferences.looseLikes,0,'Preferred areas must not escape the Area preferences card');
  assert.equal(widePreferences.looseExclusions,0,'Areas to exclude must not escape the Area preferences card');
  assert(Math.abs(widePreferences.priority.top-widePreferences.area.top)<=4,
    'Your priorities and Area preferences should align across the same desktop row: '+JSON.stringify(widePreferences));
  assert(widePreferences.area.left>=widePreferences.priority.right-2,
    'Area preferences should sit beside Your priorities on a wide desktop: '+JSON.stringify(widePreferences));
  await page.setViewportSize({width:1100,height:960});
  await wait(120);
  const compactPreferences=await page.evaluate(()=>{
    const grid=document.querySelector('#prefs .settings');
    const cards=[...grid.querySelectorAll(':scope > .settingsCard')];
    const priority=cards.find(card=>card.querySelector(':scope > h2')?.textContent.trim()==='Your priorities');
    const area=cards.find(card=>card.querySelector(':scope > h2')?.textContent.trim()==='Area preferences');
    const a=area.getBoundingClientRect(),p=priority.getBoundingClientRect();
    return {priorityLeft:p.left,priorityBottom:p.bottom,areaLeft:a.left,areaTop:a.top};
  });
  assert(Math.abs(compactPreferences.areaLeft-compactPreferences.priorityLeft)<=3,
    'Area preferences should align to the same left edge when stacked: '+JSON.stringify(compactPreferences));
  assert(compactPreferences.areaTop>=compactPreferences.priorityBottom-1,
    'Area preferences should stack beneath priorities on compact screens: '+JSON.stringify(compactPreferences));
  await page.setViewportSize({width:1440,height:960});
  await page.locator('header.top nav.tabs [data-tab="explore"]').click();

  // Dynamic navigation must have one readable label, not icon-span duplicates.
  for(const [id,label] of [['simulator','Oriel Simulation'],['tinderMode','Swipe Mode']]){
   const button=page.locator('header.top nav.tabs [data-tab="'+id+'"]');
   assert.equal(await button.getAttribute('aria-label'),label,'Wrong accessible label for '+id);
   assert.equal((await button.locator('.atlasTabLabel').innerText()).trim(),label,'Duplicated or overlapping navigation text for '+id);
  }
  assert.equal(await page.locator('header.top nav.tabs [data-tab=learn]').count(),1,'Learn navigation tab is missing');
  const headerLogo=page.locator('.brand .logo svg.atlasGlobeMark');
  const footerLogo=page.locator('.atlasFooterMark.atlasGlobeMark');
  assert.equal(await headerLogo.count(),1,'Header globe mark is missing');
  assert.equal(await footerLogo.count(),1,'Footer globe mark is missing');
  const headerArtwork=await headerLogo.evaluate(el=>({
    viewBox:el.getAttribute('viewBox'),
    stroke:el.getAttribute('stroke'),
    circles:el.querySelectorAll('circle').length,
    paths:el.querySelectorAll('path').length,
    markup:el.innerHTML
  }));
  const footerArtwork=await footerLogo.evaluate(el=>({
    viewBox:el.getAttribute('viewBox'),
    stroke:el.getAttribute('stroke'),
    circles:el.querySelectorAll('circle').length,
    paths:el.querySelectorAll('path').length,
    markup:el.innerHTML
  }));
  assert.deepEqual(headerArtwork,footerArtwork,'Header and footer must use identical palette-aware globe artwork');
  assert.equal(headerArtwork.viewBox,'0 0 64 64','Globe viewBox has changed unexpectedly');
  assert.equal(headerArtwork.stroke,'currentColor','Globe must follow the active app theme');
  assert.equal(headerArtwork.circles,1,'Globe outline is missing');
  assert.equal(headerArtwork.paths,2,'Globe latitude/longitude lines are missing');
  assert(await headerLogo.isVisible(),'Header globe must remain visible');
  assert(await footerLogo.isVisible(),'Footer globe must remain visible');
  const strayMiniMapCloses=await page.locator('#results .placement').evaluateAll(cards=>cards.reduce((total,card)=>total+[...card.querySelectorAll('button')].filter(button=>{
   const text=button.textContent.trim(),label=((button.getAttribute('aria-label')||'')+' '+(button.className||'')).toLowerCase();
   return ['×','x','✕','✖'].includes(text)||/map[-_ ]close|close[-_ ]map|popup-close-button/.test(label);
  }).length,0));
  assert.equal(strayMiniMapCloses,0,'Stray close buttons should not float over programme mini-maps');

  // The live map must render, retain its credits and use a compact attribution treatment.
  await page.waitForFunction(()=>{
   const map=document.getElementById('placementMap');
   return map&&(map.dataset.basemap||map.querySelector('canvas')||map.querySelector('.leaflet-tile-loaded'));
  },null,{timeout:60000});
  await page.waitForFunction(()=>{
   const host=document.getElementById('placementMap');
   const credit=host?.querySelector('.leaflet-control-attribution, .maplibregl-ctrl-attrib');
   return !!credit&&(credit.innerText||credit.innerHTML||'').includes('OpenStreetMap');
  },null,{timeout:30000});
  const mapInfo=await page.evaluate(()=>{
   const host=document.getElementById('placementMap'),credit=host.querySelector('.leaflet-control-attribution, .maplibregl-ctrl-attrib');
   const layer=typeof placementMap!=='undefined'&&placementMap?placementMap._orielBasemapRecord?.layer:null;
   return {provider:host.dataset.basemap||'',tileCount:host.querySelectorAll('.leaflet-tile-loaded').length,
    canvasCount:host.querySelectorAll('canvas').length,credit:credit?.innerText||'',creditHtml:credit?.innerHTML||'',
    creditFont:credit?getComputedStyle(credit).fontSize:null,
    tileFilter:getComputedStyle(host.querySelector('.leaflet-tile-pane')||host).filter,
    keepBuffer:layer?.options?.keepBuffer,updateWhenZooming:layer?.options?.updateWhenZooming};
  });
  assert(mapInfo.provider||mapInfo.canvasCount||mapInfo.tileCount,'Map renderer did not initialise');
  assert(mapInfo.credit.includes('OpenStreetMap')||mapInfo.creditHtml.includes('openstreetmap.org'),'OpenStreetMap attribution is missing');
  assert(parseFloat(mapInfo.creditFont)<=9,'Map attribution is still visually oversized: '+mapInfo.creditFont);
  if(mapInfo.provider==='raster-fallback')assert(mapInfo.tileFilter!=='none','The actual raster fallback is not receiving the muted editorial colour treatment');
  if(mapInfo.keepBuffer!==undefined)assert(mapInfo.keepBuffer>=6&&mapInfo.updateWhenZooming===false,
    'Main raster fallback should retain tiles during zoom: '+JSON.stringify(mapInfo));
  await page.locator('#placementMap').screenshot({path:output+'/placement-atlas-map.png'});
  await page.screenshot({path:output+'/placement-atlas-desktop.png',fullPage:true});
  if(typeof placementMap!=='undefined'){
   const before=await page.evaluate(()=>placementMap.getZoom());
   await page.evaluate(()=>placementMap.setZoom(placementMap.getZoom()+1));
   await page.waitForFunction(z=>Math.abs(placementMap.getZoom()-z-1)<.1,before,{timeout:12000});
   await wait(350);
   assert(await page.locator('#placementMap').evaluate(el=>el.getBoundingClientRect().width>200&&el.getBoundingClientRect().height>200),
    'Map became blank after zooming');
  }

  // Mini-map credits must not sit over split-site geography. The same live
  // Leaflet attribution remains one tap away, including all provider links.
  const miniCardIndex=await page.evaluate(()=>{
   const locations=typeof geo!=='undefined'&&geo&&Object.keys(geo).length>100?geo:(window.ORIEL_BUNDLED_LOCATIONS||{});
   const normal=pc=>{try{if(typeof pcKey==='function')return pcKey(pc)}catch{}return String(pc||'').replace(/\s/g,'').toUpperCase()};
   const cards=[...document.querySelectorAll('#results .placement')];
   return cards.findIndex(card=>{
    const p=placements.find(item=>String(item.id)===String(card.dataset.id));
    const sites=[...new Set((p?.postcodes||[]).filter(Boolean).map(normal))];
    if(sites.length<2)return false;
    const coord=locations[sites[0]];
    return Array.isArray(coord)&&coord.length>=2&&Number.isFinite(+coord[0])&&Number.isFinite(+coord[1]);
   });
  });
  assert(miniCardIndex>=0,'The current result page needs a split-site programme with a mapped first postcode for the mini-map regression');
  const miniCard=page.locator('#results .placement').nth(miniCardIndex);
  await miniCard.scrollIntoViewIfNeeded();
  await miniCard.locator('[data-ux-expand]').click();
  const locationTab=miniCard.locator('.atlasCardTab').filter({hasText:'Locations & commute'});
  assert.equal(await locationTab.count(),1,'Expanded programme card is missing its Locations & commute tab');
  await locationTab.click();
  const miniMap=miniCard.locator('.uxMiniMap').first();
  await miniMap.waitFor({state:'visible',timeout:12000});
  await miniMap.scrollIntoViewIfNeeded();
  try{
   await page.waitForFunction(()=>{
    const map=document.querySelector('#results .placement.uxExpanded .uxMiniMap');
    const frame=map?.parentElement;
    return !!map?.classList.contains('leaflet-container')&&
     !!frame?.querySelector('.uxMiniMapCreditsToggle')&&
     !!frame?.querySelector('.uxMiniMapCreditsPanel .leaflet-control-attribution');
   },null,{timeout:30000});
  }catch(error){
   const diagnostic=await miniMap.evaluate(el=>{
    const frame=el.parentElement;
    return {className:el.className,text:el.textContent,dataset:{...el.dataset},parentClass:frame?.className,
     hasAttribution:!!frame?.querySelector('.leaflet-control-attribution'),
     hasDisclosure:!!frame?.querySelector('.uxMiniMapCredits'),
     hasToggle:!!frame?.querySelector('.uxMiniMapCreditsToggle'),
     html:frame?.innerHTML.slice(0,1400)};
   });
   console.error('Mini-map attribution diagnostic: '+JSON.stringify(diagnostic));
   throw error;
  }
  const miniToggle=miniCard.locator('.uxMiniMapCreditsToggle');
  const miniCreditsPanel=miniCard.locator('.uxMiniMapCreditsPanel');
  assert(await miniToggle.isVisible(),'Mini-map data-credit button is missing');
  assert.equal(await miniToggle.getAttribute('aria-expanded'),'false','Mini-map credits should start collapsed');
  assert.equal(await miniMap.locator('.leaflet-control-attribution').count(),0,
    'Copyright text is still rendered over the actual mini-map');
  await miniMap.screenshot({path:output+'/programme-mini-map-clear.png'});
  await miniToggle.click();
  assert.equal(await miniToggle.getAttribute('aria-expanded'),'true','Mini-map credits did not open');
  assert(await miniCreditsPanel.isVisible(),'Mini-map attribution disclosure did not open');
  const miniAttribution=await miniCreditsPanel.locator('.leaflet-control-attribution').innerText();
  assert.match(miniAttribution,/OpenStreetMap contributors/,'Mini-map OSM attribution is missing from the disclosure');
  assert.equal(await miniCreditsPanel.locator('a[href*="openstreetmap.org/copyright"]').count(),1,
    'Mini-map OSM copyright link is missing');
  const miniProvider=await miniMap.getAttribute('data-basemap');
  const compactAttribution=miniCard.locator('.uxMiniMapCreditsCompact');
  assert(await compactAttribution.isVisible(),'A concise, visible source credit should remain on every mini-map');
  const compactText=await compactAttribution.innerText();
  assert(compactText.includes('OpenStreetMap'),'Visible mini-map credit must identify OpenStreetMap');
  if(miniProvider!=='osm-fallback')assert(compactText.includes('MapTiler'),'Visible mini-map credit must identify MapTiler');
  const compactGeometry=await compactAttribution.boundingBox();
  const miniFrameGeometry=await miniMap.evaluate(el=>{const r=el.parentElement.getBoundingClientRect();return {left:r.left,right:r.right,bottom:r.bottom};});
  assert(compactGeometry&&compactGeometry.width<miniFrameGeometry.right-miniFrameGeometry.left-30&&compactGeometry.height<=24,
    'Visible attribution should remain a single compact line, not obscure the mini-map: '+JSON.stringify({compactGeometry,miniFrameGeometry}));
  if(miniProvider!=='osm-fallback'){
    assert.match(miniAttribution,/MapTiler/,'Mini-map MapTiler attribution is missing from the disclosure');
    assert.equal(await miniCreditsPanel.locator('a[href*="maptiler.com/copyright"]').count(),1,
      'Mini-map MapTiler copyright link is missing');
  }
  const creditGeometry=await miniCreditsPanel.evaluate(panel=>{
   const r=panel.getBoundingClientRect(),frame=panel.closest('.uxMiniMapFrame').getBoundingClientRect();
   return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,frameLeft:frame.left,frameRight:frame.right,frameTop:frame.top,frameBottom:frame.bottom};
  });
  assert(creditGeometry.left>=creditGeometry.frameLeft-1&&creditGeometry.right<=creditGeometry.frameRight+1&&
   creditGeometry.top>=creditGeometry.frameTop-1&&creditGeometry.bottom<=creditGeometry.frameBottom+1,
   'Expanded map credits should remain contained within the mini-map frame: '+JSON.stringify(creditGeometry));
  await miniToggle.click();
  assert.equal(await miniToggle.getAttribute('aria-expanded'),'false','Mini-map credits did not close');
  assert.equal(await miniCreditsPanel.isHidden(),true,'Collapsed mini-map credits still cover the map');
  const splitArrows=miniCard.locator('.uxSiteArrow');
  assert(await splitArrows.count()>=2,'The mini-map regression fixture should include a split-site programme');
  await splitArrows.last().click();
  await page.waitForFunction(()=>{
   const card=document.querySelector('#results .placement.uxExpanded');
   const panel=card?.querySelector('.uxLocationPanel');
   const map=panel?.querySelector('.uxMiniMap');
   const frame=map?.parentElement;
   const mapped=!!map?.classList.contains('leaflet-container');
   const noPin=(map?.textContent||'').includes('No mapped pin');
   return panel?.dataset.uxSiteIndex==='1'&&(mapped?
    !!frame?.querySelector('.uxMiniMapCreditsToggle')&&
    !!frame?.querySelector('.uxMiniMapCreditsPanel .leaflet-control-attribution'):noPin);
  },null,{timeout:30000});
  const secondSiteHasMap=await miniMap.evaluate(el=>el.classList.contains('leaflet-container'));
  if(secondSiteHasMap){
   assert.equal(await miniCard.locator('.uxMiniMapCredits').count(),1,
    'Changing the split-site map duplicated the compact credits control');
   assert.equal(await miniMap.locator('.leaflet-control-attribution').count(),0,
    'Changing split-site location restored the full attribution over the map');
  }else{
   assert((await miniMap.innerText()).includes('No mapped pin'),
    'An unmapped split site should explain why its preview is unavailable');
   assert.equal(await miniCard.locator('.uxMiniMapCredits').count(),0,
    'Stale credits remained after switching to a site without a mapped pin');
  }
  await miniCard.locator('[data-ux-expand]').click();

  // Shortlist cards use their own location presentation; verify the actual saved card.
  const savedMiniId=await miniCard.getAttribute('data-id');
  const saveMiniAction=miniCard.locator('[data-action="prefer"]');
  const alreadySaved=await saveMiniAction.evaluate(el=>el.classList.contains('selected'));
  if(!alreadySaved)await saveMiniAction.click();
  await page.evaluate(()=>switchTab('shortlist'));
  const savedMiniCard=page.locator('#shortlistList .placement').and(page.locator('[data-id="'+savedMiniId+'"]'));
  await savedMiniCard.waitFor({state:'visible',timeout:12000});
  const savedMap=savedMiniCard.locator('.uxMiniMap');
  if(!(await savedMap.isVisible())){
    await savedMiniCard.locator('[data-ux-expand]').click();
  }
  await savedMap.scrollIntoViewIfNeeded();
  await savedMiniCard.locator('.uxMiniMapCreditsToggle').waitFor({state:'visible',timeout:30000});
  const previousTheme=await page.locator('html').getAttribute('data-theme');
  await page.evaluate(()=>{document.documentElement.dataset.theme='dark'});
  const savedCredit=savedMiniCard.locator('.uxMiniMapCredits');
  const checkShortlistCredit=async()=>{
    assert.equal(await savedMap.locator('.leaflet-control-attribution').count(),0,'Shortlist map has raw credits on its map canvas');
    assert.equal(await savedCredit.count(),1,'Shortlist map needs precisely one credit footer');
    assert.match(await savedCredit.locator('.uxMiniMapCreditsCompact').innerText(),/OpenStreetMap contributors/);
    const bounds=await savedCredit.evaluate(el=>{
      const credit=el.getBoundingClientRect(),map=el.parentElement.querySelector('.uxMiniMap').getBoundingClientRect();
      return {creditTop:credit.top,mapBottom:map.bottom};
    });
    assert(bounds.creditTop>=bounds.mapBottom-1,'Shortlist map credits must sit below the map, not over it: '+JSON.stringify(bounds));
  };
  await checkShortlistCredit();
  await savedCredit.locator('button').click();
  assert(await savedCredit.locator('.uxMiniMapCreditsPanel').isVisible(),'Shortlist full credits must be available');
  await checkShortlistCredit();
  await savedCredit.locator('button').click();
  await savedMap.screenshot({path:output+'/shortlist-mini-map-dark.png'});
  await savedMiniCard.locator('.uxSiteArrow').last().click();
  await page.waitForFunction(id=>{
    const card=[...document.querySelectorAll('#shortlistList .placement')].find(el=>el.dataset.id===id);
    const panel=card?.querySelector('.uxLocationPanel'),map=panel?.querySelector('.uxMiniMap');
    return panel?.dataset.uxSiteIndex==='1'&&((map?.textContent||'').includes('No mapped pin')||!!map?.parentElement?.querySelector('.uxMiniMapCreditsToggle'));
  },savedMiniId,{timeout:30000});
  if(await savedMap.evaluate(el=>el.classList.contains('leaflet-container')))await checkShortlistCredit();
  await page.evaluate(theme=>{document.documentElement.dataset.theme=theme||'light'},previousTheme);
  if(!alreadySaved)await savedMiniCard.locator('[data-action="prefer"]').click();
  await page.evaluate(()=>switchTab('explore'));


  // Oriel Simulation or Explore. Only the active section may be rendered.
  const expectExclusivePage=async tab=>{
    await page.evaluate(id=>switchTab(id),tab);
    await page.waitForFunction(id=>document.getElementById(id)?.classList.contains('active'),tab,{timeout:6000});
    const visible=await page.locator('.shell > section.panel').evaluateAll(nodes=>nodes.filter(node=>{
      const style=getComputedStyle(node),box=node.getBoundingClientRect();
      return style.display!=='none'&&style.visibility!=='hidden'&&box.width>0&&box.height>0;
    }).map(node=>node.id));
    assert.deepEqual(visible,[tab],'Unexpected sections visible while '+tab+' is active: '+JSON.stringify(visible));
    if(tab!=='learn')assert.equal(await page.locator('#atlasLearnHome').isVisible(),false,
      'Learning Hub appeared on '+tab);
    assert.equal(await page.locator('#paOutcomeDetails').isVisible(),false,
      'Old My Outcome dropdown is still visible on '+tab);
  };
  for(const tab of ['explore','shortlist','outcome','simulator','learn','prefs','explore'])await expectExclusivePage(tab);
  // The simulation and other pages must use the same global zoom value.
  assert.equal(await page.locator('#simZoomOut,#simZoomValue,#simZoomIn,#simZoomReset').count(),0,
    'Simulation must not keep a second independent zoom control');
  assert.equal(await page.locator('#atlasOfferSimButton').count(),0,
    'Offer tracker must not appear as an unrelated simulator CTA');
  assert.equal(await page.locator('.simHint').count(),1,'Simulator should have a single short instruction');
  assert.equal(await page.locator('#shortlist .atlasShortlistMore > summary').textContent(),'Export & backup',
    'Shortlist overflow action should disclose its purpose');
  assert(await page.locator('#shortlist .shortlistViewOrder').count()===1 &&
    await page.locator('#shortlist .atlasShortlistMore .shortlistViewOrder').count()===0,
    'Display-order control should not be hidden in an unrelated menu');

  // Keep the public landing-page state as the entry point for the rest of the test.
  // Device-viewport regression: ordinary content must fit without a
  // document-level sideways scroll at the device-recommended zoom.
  assert.equal(await page.locator('#uxPageZoomValue').textContent(),'100%',
    'Original desktop visual assertions use a deliberately selected 100% app zoom');
  assert.equal(await page.locator('#atlasDataTools').evaluate(el=>el.parentElement?.id),'prefs',
    'Backup/restore controls belong exclusively to Preferences');
  for(const width of [320,390,600,768,1024,1280,1536]){
    await page.setViewportSize({width,height:920});
    for(const tab of ['explore','shortlist','prefs','learn','simulator']){
      await page.evaluate(id=>switchTab(id),tab);
      await wait(80);
      const result=await page.evaluate(()=>{
        const panel=document.querySelector('.shell > section.panel.active');
        return {viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,
          bodyWidth:document.body.scrollWidth,panel:panel?.id,
          panelRight:panel?.getBoundingClientRect().right||0,
          footerRight:document.querySelector('.app-footer')?.getBoundingClientRect().right||0};
      });
      assert(result.documentWidth<=width+2,
        'Document-level horizontal overflow at '+width+'px on '+tab+': '+JSON.stringify(result));
      assert(result.panelRight<=width+2,
        'Active panel is clipped at '+width+'px on '+tab+': '+JSON.stringify(result));
    }
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>switchTab('prefs'));
  const ratingSpacing=await page.locator('#weights').evaluate(el=>{
    const styles=getComputedStyle(el);
    return {gap:parseFloat(styles.rowGap||styles.gap),rows:el.querySelectorAll('.weightModern').length};
  });
  assert(ratingSpacing.rows>=5&&ratingSpacing.gap>=14,
    'Importance-rating rows should have adequate breathing room: '+JSON.stringify(ratingSpacing));
  const footer=page.locator('footer.app-footer.atlasFooter');
  await page.evaluate(()=>document.querySelector('footer.app-footer.atlasFooter').scrollIntoView({block:'start',behavior:'instant'}));
  await page.waitForFunction(()=>document.body.classList.contains('atlasFooterInView')&&
    document.getElementById('uxDrawerLauncher')?.hasAttribute('data-atlas-footer-hidden'),null,{timeout:12000});
  const footerMetrics=await footer.evaluate(el=>{
    const f=el.getBoundingClientRect();
    const left=el.querySelector('.atlasFooterIdentity')?.getBoundingClientRect();
    const right=el.querySelector('.atlasFooterBottom p:last-child')?.getBoundingClientRect();
    return {innerWidth,left:left?.left,right:right?.right,footerLeft:f.left,footerRight:f.right};
  });
  assert(footerMetrics.left>=12&&footerMetrics.right<=390-12,
    'Footer text needs consistent left/right breathing room: '+JSON.stringify(footerMetrics));
  for(const id of ['uxPageZoomDock','uxBackTop','uxDrawerLauncher','uxFloatingTools']){
    assert.equal(await page.locator('#'+id).evaluate(el=>getComputedStyle(el).visibility),'hidden',
      'Floating '+id+' should disappear when the footer enters view');
  }
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  await page.waitForFunction(()=>!document.body.classList.contains('atlasFooterInView'),null,{timeout:5000});
  assert.equal(await page.locator('#uxPageZoomDock').evaluate(el=>getComputedStyle(el).visibility),'hidden',
    'Leaving the footer must not expose floating zoom controls without a zoom change');
  await page.setViewportSize({width:1440,height:960});
  await page.evaluate(()=>switchTab('explore'));

  // Profile benefits are concrete and the learning library is a separate destination.
  assert.equal(await page.locator('header.top nav.tabs [data-tab=outcome]').isVisible(),false,'Duplicate Profile navigation should be hidden');
  const headerIdentity=page.locator('header.top .atlasHeaderUtilities .paHeaderIdentity');
  assert.equal(await headerIdentity.locator('.paHeaderLabel').innerText(),'Profile','Guest header shows Profile');
  assert.equal(await headerIdentity.locator('.paHeaderSessionAction').isVisible(),false,'Guest header shows Profile alone, without a Sign in link');
  await headerIdentity.locator('.paHeaderProfile').click();
  await page.waitForFunction(()=>document.getElementById('outcome')?.classList.contains('active'),null,{timeout:12000});
  assert.equal(await page.locator('#paJoinBanner').count(),1,'Existing Profile account banner should remain intact');
  assert((await page.locator('#paJoinBanner').innerText()).includes('Join the pharmacy community'));
  assert.equal((await page.locator('.atlasStickyHeader .brand h1').innerText()).trim(),'Placement Atlas');
  assert((await page.locator('.atlasStickyHeader .brand h1').innerText()).trim()==='Placement Atlas','Header must identify the site clearly');
  // Desktop layout regression: a 1536px window previously collapsed the brand,
  // navigation and account buttons into the same space, while a physical-screen
  // positioning adjustment moved the floating shortlist over the map.
  await page.waitForFunction(()=>!!document.querySelector('.productIntro')&&
    !!document.getElementById('orielDeadline')&&!!document.getElementById('atlasDeadlineRow'),
    null,{timeout:25000});
  for(const dims of [{width:1920,height:1080},{width:1536,height:960},
                      {width:1280,height:900},{width:390,height:844}]){
    await page.setViewportSize(dims);
    await wait(120);
    const layout=await page.evaluate(()=>{
      const bounds=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};
      const header=document.querySelector('header.top.atlasStickyHeader');
      const brand=header.querySelector(':scope > .brand'),nav=header.querySelector(':scope > nav.tabs');
      const utility=header.querySelector(':scope > .atlasHeaderUtilities');
      const icon=brand.querySelector('.logo .atlasGlobeMark'),title=brand.querySelector('h1');
      const intro=document.querySelector('.productIntro'),deadline=document.getElementById('orielDeadline');
      const launcher=document.getElementById('uxDrawerLauncher');
      return {vw:innerWidth,vh:innerHeight,pageWidth:document.documentElement.scrollWidth,
        header:bounds(header),brand:bounds(brand),nav:bounds(nav),utility:bounds(utility),
        icon:icon?bounds(icon):null,
        iconVisible:Boolean(icon&&getComputedStyle(icon).display!=='none'&&icon.getBoundingClientRect().width>0&&icon.getBoundingClientRect().height>0),
        iconArtwork:Boolean(icon&&icon.querySelectorAll('circle').length===1&&icon.querySelectorAll('path').length===2),
        title:bounds(title),deadline:bounds(deadline),intro:bounds(intro),
        deadlineInHeader:header.contains(deadline),deadlineParent:deadline.parentElement?.id,deadlineInsideIntro:intro.contains(deadline),
        launcher:bounds(launcher),launcherPosition:getComputedStyle(launcher).position,
        launcherHidden:getComputedStyle(launcher).visibility==='hidden',
        footerVisible:(()=>{
          const f=document.querySelector('.app-footer').getBoundingClientRect();
          return f.top<innerHeight-12&&f.bottom>12;
        })(),
        navOverflow:nav.scrollWidth-nav.clientWidth};
    });
    const intersects=(a,b)=>a.left<b.right-2&&a.right>b.left+2&&a.top<b.bottom-2&&a.bottom>b.top+2;
    assert(layout.iconVisible&&layout.iconArtwork,'Header globe SVG is missing or incomplete: '+JSON.stringify(layout));
    assert(layout.icon.right<=layout.title.left+2,'Globe mark is not to the left of the title: '+JSON.stringify(layout));
    assert(layout.brand.left<=layout.header.left+40,'Brand is no longer left aligned: '+JSON.stringify(layout));
    assert(!intersects(layout.brand,layout.nav),'Brand and navigation overlap: '+JSON.stringify(layout));
    assert(!intersects(layout.brand,layout.utility),'Brand and utility controls overlap: '+JSON.stringify(layout));
    assert(!intersects(layout.nav,layout.utility),'Navigation and utility controls overlap: '+JSON.stringify(layout));
    assert(layout.pageWidth<=layout.vw+1,'Whole-page horizontal overflow: '+JSON.stringify(layout));
    assert(!layout.deadlineInHeader&&layout.deadlineParent==='atlasDeadlineRow'&&layout.deadlineInsideIntro,
      'Oriel recruitment status must sit within the hero, not in a separate top row or header: '+JSON.stringify(layout));
    assert(layout.launcherPosition==='fixed','Shortlist launcher must be viewport-fixed: '+JSON.stringify(layout));
    if(layout.footerVisible){
      assert(layout.launcherHidden,'Shortlist must not obscure a visible footer: '+JSON.stringify(layout));
    }else{
      assert(layout.vw-layout.launcher.right>=5&&layout.vw-layout.launcher.right<=54,
        'Shortlist is not at the bottom-right edge above footer: '+JSON.stringify(layout));
      assert(layout.vh-layout.launcher.bottom>=5&&layout.vh-layout.launcher.bottom<=54,
        'Shortlist is vertically misplaced above footer: '+JSON.stringify(layout));
    }
    await page.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:'instant'}));
    await page.waitForFunction(()=>document.body.classList.contains('atlasFooterInView'),null,{timeout:5000});
    assert.equal(await page.locator('#uxDrawerLauncher').evaluate(el=>getComputedStyle(el).visibility),'hidden',
      'Shortlist must disappear at the footer instead of covering attribution');
    await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
    await wait(120);
  }
  await page.setViewportSize({width:1440,height:960});
  const gphcAssessment='https://www.pharmacyregulation.org/students-and-trainees/pharmacist-education-and-training/common-registration-assessment/sitting-common-registration-assessment';
  assert.equal(await page.locator('#learn a[href="'+gphcAssessment+'"]').count(),1,
    'Learn must link directly to the current GPhC Common Registration Assessment page');
  const navLabels=await page.locator('header.top nav.tabs > .tab .atlasTabLabel').allInnerTexts();
  assert.equal(navLabels.filter(x=>x==='Oriel Simulation').length,1,'Oriel Simulation should appear once');
  assert.equal(navLabels.filter(x=>x==='Swipe Mode').length,1,'Swipe Mode should appear once');
  assert.equal(navLabels.filter(x=>x==='Tinder Mode').length,0,'Legacy Tinder Mode label must not remain');
  assert.equal(navLabels.at(-1),'Preferences','Preferences must remain the final navigation item');
  await page.setViewportSize({width:1090,height:960});
  const headerMetrics=await page.locator('.atlasStickyHeader').evaluate(el=>{
   const box=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width}};
   const brand=el.querySelector('.brand'),utility=el.querySelector('.atlasHeaderUtilities'),nav=el.querySelector('nav.tabs');
   return {brand:box(brand),utility:box(utility),nav:box(nav),navScrollWidth:nav.scrollWidth,navClientWidth:nav.clientWidth};
  });
  const boxesOverlap=(a,b)=>a.left<b.right-2&&a.right>b.left+2&&a.top<b.bottom-2&&a.bottom>b.top+2;
  assert(!boxesOverlap(headerMetrics.brand,headerMetrics.utility),'Brand and utility controls overlap: '+JSON.stringify(headerMetrics));
  assert(!boxesOverlap(headerMetrics.utility,headerMetrics.nav),'Utility controls and navigation overlap: '+JSON.stringify(headerMetrics));
  assert(!boxesOverlap(headerMetrics.brand,headerMetrics.nav),'Brand and navigation overlap: '+JSON.stringify(headerMetrics));
  assert(headerMetrics.navScrollWidth<=headerMetrics.navClientWidth+2,'Navigation labels do not fit the 1090px desktop banner: '+JSON.stringify(headerMetrics));
  await page.setViewportSize({width:1440,height:960});
  await page.locator('header.top nav.tabs [data-tab=learn]').click();
  await page.waitForFunction(()=>document.getElementById('learn')?.classList.contains('active'),null,{timeout:12000});
  assert(await page.locator('#atlasLearnHome').isVisible(),'Learning Hub home should open first');
  await page.locator('[data-atlas-learn-view="guide"]').last().click();
  assert(await page.locator('#atlasLearnSettings').isVisible(),'Learning Hub guidance view did not open');
  const southWest=page.locator('#atlasLearnRegion option').filter({hasText:'South West'});
  assert.equal(await southWest.count(),1,'Region names should use consistent title case');
  await page.locator('#atlasLearnRegion').selectOption({label:'South West'});
  assert(await page.locator('#atlasLearnRegionLinks a').count()>=3,'Region research links are missing');
  await page.locator('#atlasLearnProgrammeSearch').fill('Royal Free');
  await page.waitForFunction(()=>document.querySelectorAll('.atlasLearnProgrammeResult').length>0,null,{timeout:20000});
  await page.locator('.atlasLearnProgrammeResult').first().click();
  assert(await page.locator('#atlasLearnSelectedProgramme').isVisible(),'Programme public-research panel did not open');
  assert(await page.locator('#atlasLearnSelectedProgramme a').filter({hasText:'Reddit'}).count()===1,'Reddit research link is missing');

  // Oriel Simulation explains the difference between the three decision columns.
  await page.locator('header.top nav.tabs [data-tab=simulator]').click();
  await page.waitForFunction(()=>document.getElementById('simulator')?.classList.contains('active'),null,{timeout:12000});
  assert.equal(await page.locator('#simulator .simColHelp').count(),3,'Simulation column explanations are missing');
  assert.equal((await page.locator('#simulator [data-sim-col="neutral"] .simColHelp').textContent()).trim(),'Can accept',
    'Simulation keeps the category explanation without repeating long visible guidance');

  // Swipe Mode: fresh visitors start across all regions with no filters; chosen filters remain visible.
  await page.locator('header.top nav.tabs [data-tab=tinderMode]').click();
  await page.waitForFunction(()=>document.getElementById('tinderMode')?.classList.contains('active')&&
    !!document.querySelector('#tinderCardSlot .tdSwipeCard'),null,{timeout:30000});
  // Reveal via Chromium's native scale signal, never via ordinary scrolling.
  const revealZoomDock=async()=>{
    const session=await context.newCDPSession(page);
    const {width,height}=page.viewportSize();
    await session.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1.25,mobile:false});
    await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
    await page.waitForFunction(()=>document.getElementById('uxPageZoomDock')?.classList.contains('atlasZoomActive'),null,{timeout:3000});
    await session.send('Emulation.clearDeviceMetricsOverride');
    await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
    await session.detach();
  };
  // Re-enable the recommended laptop zoom before running multi-zoom geometry.
  await revealZoomDock();
  await page.locator('#uxPageZoomReset').click();
  assert.equal(await page.locator('#uxPageZoomValue').textContent(),'70%');
  // Desktop Swipe Mode should stay centred and fully within the viewport at
  // the recommended, intermediate and full-sized in-app zoom settings.
  for(const target of [70,80,100]){
    while(Number((await page.locator('#uxPageZoomValue').textContent()).replace('%',''))<target){
      await revealZoomDock();
      await page.locator('#uxPageZoomIn').click();
    }
    await wait(120);
    const geometry=await page.evaluate(()=>{
      const rect=selector=>{const element=document.querySelector(selector),r=element?.getBoundingClientRect();return r?{left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width}:null;};
      return {vw:innerWidth,vh:innerHeight,scrollWidth:document.documentElement.scrollWidth,
        overflow:[...document.querySelectorAll('body *')].map(el=>({el,r:el.getBoundingClientRect()})).filter(({r})=>r.width>0&&r.right>innerWidth+2).sort((a,b)=>b.r.right-a.r.right).slice(0,8).map(({el,r})=>({id:el.id,cls:String(el.className).slice(0,90),right:Math.round(r.right)})),
        header:rect('.shell > header.top.atlasStickyHeader'),
        board:rect('#tinderMode .tdBoard'),
        card:rect('#tinderCardSlot .tdSwipeCard:not(.tdNextCard)'),
        actions:rect('#tinderMode .tdActions'),
        launcher:rect('#tdFloatingDecisions .tdLauncher')};
    });
    assert(geometry.scrollWidth<=geometry.vw+2,
      'Desktop Swipe Mode has sideways scrolling at '+target+'%: '+JSON.stringify(geometry));
    for(const key of ['header','board','card','actions']){
      assert(geometry[key]&&geometry[key].left>=-2&&geometry[key].right<=geometry.vw+2,
        'Swipe '+key+' leaves screen at '+target+'%: '+JSON.stringify(geometry));
    }
    assert(Math.abs((geometry.card.left+geometry.card.right)/2-geometry.vw/2)<=geometry.vw*.12,
      'Swipe card must remain centred at '+target+'%: '+JSON.stringify(geometry));
    assert(geometry.launcher?.width<=135&&geometry.launcher?.bottom<=geometry.vh+2,
      'Floating decision shortcut is oversized or clipped at '+target+'%: '+JSON.stringify(geometry));
    await page.screenshot({path:output+'/swipe-desktop-'+target+'.png',fullPage:false});
  }
  // Restore the device default after testing explicit zoom choices.
  await revealZoomDock();
  await page.locator('#uxPageZoomReset').click();
  assert.equal(await page.locator('#uxPageZoomValue').textContent(),'70%');
  const refine=page.locator('#tinderFilterToggle');
  assert.equal((await refine.innerText()).trim(),'Refine','Fresh Swipe Mode should not silently select a region or other filters');
  assert.equal(await page.locator('#tdSoundToggle').innerText().then(x=>x.trim()),'Sound off','Optional sound control should default to off');
  await refine.click();
  await page.locator('#tdSetting').selectOption('gp');
  await page.locator('#tdMaxHours').selectOption('35');
  await page.waitForFunction(()=>document.getElementById('tinderFilterToggle')?.innerText.includes('2 selected'),null,{timeout:5000});
  assert((await refine.innerText()).includes('2 selected'),'Collapsed filter label does not disclose active filters');
  await refine.click();
  assert((await refine.innerText()).includes('2 selected'),'Active filter count disappeared when the panel was collapsed');
  await refine.click();
  await page.locator('#tdFiltersReset').click();
  assert.equal((await refine.innerText()).trim(),'Refine','Clearing filters must restore the unfiltered region and setting state');
  await refine.click();

  const detailsButton=page.locator('#tinderCardSlot .tdSwipeCard:not(.tdNextCard) .tdShowDetails');
  assert.equal((await detailsButton.innerText()).trim(),'Show details','Swipe card details disclosure is missing');
  await detailsButton.click();
  assert(await page.locator('#tinderCardSlot .tdSwipeCard:not(.tdNextCard) .tdDetailsPanel').isVisible(),'Swipe programme details did not expand');
  assert.equal(await page.locator('#tinderCardSlot .tdSwipeCard:not(.tdNextCard) .tdResearchLinks a').count(),3,'Swipe details should include public research links');
  await detailsButton.click();
  assert.equal((await detailsButton.innerText()).trim(),'Show details');

  const sound=page.locator('#tdSoundToggle');
  await sound.click();assert.equal((await sound.innerText()).trim(),'Sound on');
  await sound.click();assert.equal((await sound.innerText()).trim(),'Sound off');
  assert((await page.locator('#tinderCardSlot .tdSwipeCard:not(.tdNextCard) .tdStampNo').innerText()).trim().toLowerCase().includes('like no'));
  await page.locator('#tdOpenRejected').click();
  await page.waitForFunction(()=>document.getElementById('tdDecisionDrawer')?.getAttribute('aria-hidden')==='false',null,{timeout:5000});
  assert.equal((await page.locator('#tdDrawerHeading').innerText()).trim(),'Like No','Like No drawer heading should not include "Rejected"');
  await page.locator('#tdDrawerClose').click();

  // Quiz: no substantive answer is preselected; single choices advance,
  // multi-select waits for Continue, and the final appearance previews immediately.
  await page.evaluate(()=>window.openOrielPersonalisation?.());
  await page.waitForSelector('.onboardOverlay',{timeout:10000});
  await page.locator('#obStart').click();
  const assertQuizFits=async label=>{
   const metrics=await page.locator('.onboardCard').evaluate(el=>({scroll:el.scrollHeight,client:el.clientHeight}));
   assert(metrics.scroll<=metrics.client+2,label+' requires scrolling: '+JSON.stringify(metrics));
  };
  await assertQuizFits('Region step');
  assert.equal(await page.locator('.onboardChoice.selected').count(),0,'Region should not be preselected');
  assert.equal(await page.locator('#obNext').count(),0,'Single-choice region step should advance automatically');
  assert.equal(await page.locator('.onboardChoice').filter({hasText:'South West'}).count(),1);
  await page.locator('.onboardChoice').first().click();
  console.log('Quiz after region choice: '+JSON.stringify(await page.locator('.onboardOverlay .onboardStepLabel').allTextContents()));
  await page.waitForFunction(()=>document.querySelector('.onboardOverlay .onboardStepLabel')?.textContent?.includes('2 of 6'),null,{timeout:5000});
  await assertQuizFits('Training setting step');
  assert.equal(await page.locator('.onboardChoice.selected').count(),0,'Training setting should not be preselected');
  await page.locator('.onboardChoice').first().click();
  await page.waitForFunction(()=>document.querySelector('.onboardOverlay .onboardStepLabel')?.textContent?.includes('3 of 6'),null,{timeout:5000});
  await assertQuizFits('Priorities step');
  await page.locator('.onboardChoice').first().click();
  assert((await page.locator('.onboardOverlay .onboardStepLabel').textContent()).includes('3 of 6'),'Multi-select step should wait for Continue');
  assert(await page.locator('#obNext').isVisible(),'Priorities step needs a visible Continue action');
  await page.locator('#obNext').click();
  await page.waitForFunction(()=>document.querySelector('.onboardOverlay .onboardStepLabel')?.textContent?.includes('4 of 6'),null,{timeout:5000});
  await assertQuizFits('Practical details step');
  await page.locator('#obNext').click();
  await page.waitForFunction(()=>document.querySelector('.onboardOverlay .onboardStepLabel')?.textContent?.includes('5 of 6'),null,{timeout:5000});
  await assertQuizFits('Community exposure step');
  await page.locator('.onboardChoice').first().click();
  await page.waitForFunction(()=>document.querySelector('.onboardOverlay .onboardStepLabel')?.textContent?.includes('6 of 6'),null,{timeout:5000});
  await assertQuizFits('Appearance step');
  assert.equal((await page.locator('#obFinish').innerText()).trim(),'Done');
  assert.equal(await page.locator('[data-ob-palette]').count(),0,'The palette picker should be removed');
  assert.equal(await page.locator('html').getAttribute('data-palette'),'forest','Fixed identity should not change during onboarding');
  await page.locator('[data-ob-mode="dark"]').click();
  await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark',null,{timeout:3000});
  assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).getPropertyValue('--bg').trim()),'#17191b');
  await page.locator('[data-ob-mode="light"]').click();
  await page.waitForFunction(()=>document.documentElement.dataset.theme==='light',null,{timeout:3000});
  await page.locator('.onboardClose').click();

  // The quiz should also fit on a narrow phone viewport.
  await page.setViewportSize({width:390,height:844});
  // Responsive styles and the automatic viewport/zoom compensation settle
  // asynchronously after Chromium changes device width. Test the settled
  // layout, not the transient desktop-width frame during the resize.
  await page.waitForFunction(()=>{
    const shell=document.querySelector('.shell');
    return shell && shell.getBoundingClientRect().right<=innerWidth+2
      && document.documentElement.scrollWidth<=innerWidth+1;
  },null,{timeout:6000});
  const horizontal=await page.evaluate(()=>{
    const vw=window.innerWidth;
    const offenders=[...document.body.querySelectorAll('*')].map(node=>{
      const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
      return {node,rect,style};
    }).filter(x=>x.style.display!=='none'&&x.style.visibility!=='hidden'&&x.rect.width>0&&x.rect.right>vw+2&&x.rect.left<vw+2)
      .sort((a,b)=>b.rect.right-a.rect.right).slice(0,18).map(x=>({
        tag:x.node.tagName,id:x.node.id,cls:String(x.node.className).slice(0,95),
        left:Math.round(x.rect.left),right:Math.round(x.rect.right),width:Math.round(x.rect.width),
        position:x.style.position,overflowX:x.style.overflowX,transform:x.style.transform.slice(0,50)
      }));
    return {innerWidth:vw,scrollWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,offenders};
  });
  console.log('Mobile horizontal layout diagnostics: '+JSON.stringify(horizontal));
  const layoutBoxes=await page.evaluate(()=>{
    const selectors=['html','body','.shell','.atlasStickyHeader','.atlasStickyHeader>nav.tabs','.atlasStickyHeader>.brand','.atlasStickyHeader>.atlasHeaderUtilities','#tinderMode','.tdBoard'];
    return selectors.map(sel=>{
      const node=document.querySelector(sel);if(!node)return {selector:sel,missing:true};
      const r=node.getBoundingClientRect(),cs=getComputedStyle(node);
      return {selector:sel,x:Math.round(r.x),right:Math.round(r.right),width:Math.round(r.width),scrollWidth:node.scrollWidth,clientWidth:node.clientWidth,overflowX:cs.overflowX,gridCols:cs.gridTemplateColumns,display:cs.display,maxWidth:cs.maxWidth};
    });
  });
  console.log('Mobile layout box sizes: '+JSON.stringify(layoutBoxes));
  assert(horizontal.scrollWidth<=horizontal.innerWidth+1,'Mobile layout has horizontal overflow');
  await page.evaluate(()=>window.openOrielPersonalisation?.());
  await page.waitForSelector('.onboardOverlay',{timeout:10000});
  await page.locator('#obStart').click();
  await assertQuizFits('Mobile region step');
  await page.screenshot({path:output+'/placement-atlas-mobile-quiz.png',fullPage:true});
  await page.locator('.onboardClose').click();
  await page.evaluate(()=>window.scrollTo(0,0));
  // Member onboarding: fake client tests form validation and the atomic save
  // without creating or editing any actual Supabase account.
  await page.evaluate(()=>{
    window.PlacementAtlasAccount={
      getUser:()=>({id:'ui-test-user',email:'test@example.invalid',user_metadata:{}}),
      getClient:()=>({
        from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:null})})})}),
        rpc:async()=>({data:null,error:null})
      }),
      openSignIn:()=>{}
    };
    window.PlacementAtlasMemberProfile.open();
  });
  assert(await page.locator('.atlasMemberDialog').isVisible(),'Member onboarding dialog did not open');
  await page.locator('.atlasMemberDialog input[name="first"]').fill('Φοίβος');
  await page.locator('.atlasMemberDialog input[name="last"]').fill('Michailides');
  assert.equal(await page.locator('.atlasMemberDialog input[name="username"]').getAttribute('maxlength'),'15','Username field must have a 15-character cap');
  await page.locator('.atlasMemberDialog input[name="username"]').fill('atlasstudent99');
  await page.locator('.atlasMemberDialog select[name="birth_year"]').selectOption('2004');
  await page.locator('.atlasMemberDialog select[name="birth_month"]').selectOption('04');
  await page.locator('.atlasMemberDialog select[name="birth_day"]').selectOption('29');
  await page.locator('#atlasUniversityInput').fill('ucl');
  assert(await page.locator('#atlasUniversityList').isVisible(),'University suggestions should open when typing an alias');
  await page.getByRole('option',{name:'University College London'}).click();
  assert.equal(await page.locator('#atlasUniversityInput').inputValue(),'University College London','University picker should resolve UCL alias to official name');
  assert.equal(await page.locator('.atlasMemberYears label').last().innerText(),'Foundation training year','Foundation training label should not say Pre-Reg!');
  await page.locator('.atlasMemberDialog input[name="study_year"][value="year4"]').check();
  await page.waitForFunction(()=>document.querySelector('#atlasHandleStatus')?.dataset?.tone==='success',null,{timeout:6000});
  await page.locator('#atlasMemberSave').click();
  await page.waitForFunction(()=>!document.querySelector('.atlasMemberDialog'),null,{timeout:6000});
  assert.equal(await page.locator('.atlasStickyHeader .paHeaderLabel').innerText(),'Hi, Φοίβος','Header should greet the saved first name');
  assert.equal(await page.locator('.atlasStickyHeader .paHeaderSessionAction').innerText(),'Log out','Signed-in header needs Log out');
  // Signed-in identity must accommodate translated greetings and long names
  // without encroaching on the theme/language controls, even on a phone.
  for(const width of [1440,430,390,320]){
    await page.setViewportSize({width,height:844});
    await wait(180);
    const identity=await page.evaluate(()=>{
      const label=document.querySelector('.paHeaderIdentity .paHeaderLabel');
      const group=label.closest('.paHeaderIdentity');
      const previous=label.textContent;
      const greeting='Γεια σου, Alexandros-Christoforos';
      try{
        label.textContent=greeting;
        const box=label.getBoundingClientRect(),parent=group.getBoundingClientRect(),header=group.closest('header').getBoundingClientRect(),brand=group.closest('header').querySelector('.brand').getBoundingClientRect();
        const range=document.createRange();range.selectNodeContents(label);
        const lines=[...range.getClientRects()];
        const controls=[...group.parentElement.querySelectorAll('#themeToggle,#atlasLanguageTrigger')].map(el=>el.getBoundingClientRect());
        return {width:innerWidth,labelWidth:box.width,groupWidth:parent.width,lines:lines.length,overflow:lines.some(r=>r.left<box.left-1||r.right>box.right+1||r.bottom>box.bottom+1),left:parent.left,right:parent.right,headerLeft:header.left,headerRight:header.right,brandRight:brand.right,controlOverlap:controls.some(r=>Math.min(parent.right,r.right)-Math.max(parent.left,r.left)>1&&Math.min(parent.bottom,r.bottom)-Math.max(parent.top,r.top)>1),ellipsis:getComputedStyle(label).textOverflow};
      }finally{label.textContent=previous}
    });
    assert(identity.labelWidth>0&&!identity.overflow&&identity.ellipsis!=='ellipsis','Signed-in greeting must not be clipped: '+JSON.stringify(identity));
    assert(!identity.controlOverlap&&identity.left>=identity.headerLeft-1&&identity.right<=identity.headerRight+1,'Identity must fit beside header controls: '+JSON.stringify(identity));
    assert(identity.brandRight<=identity.left+1,'Profile identity overlaps brand: '+JSON.stringify(identity));
  }
  await page.setViewportSize({width:390,height:844});
  await wait(180);
  await page.evaluate(()=>{window.__atlasTestLoggedOut=false;window.PlacementAtlasAccount.signOut=()=>{window.__atlasTestLoggedOut=true}});
  await page.locator('.atlasStickyHeader .paHeaderSessionAction').click();
  assert.equal(await page.evaluate(()=>window.__atlasTestLoggedOut),true,'Log out shortcut must invoke protected account sign-out');
  assert.equal(errors.length,0,'Browser runtime errors: '+errors.join(' | '));
  console.log(JSON.stringify({target:base,programmes:4064,pageSize:100,map:mapInfo.provider,tiles:mapInfo.tileCount,nav:'ok',learn:'ok',swipe:'ok',quiz:'ok',runtimeErrors:errors}));
 }finally{
  await browser.close();
 }
})().catch(error=>{console.error(error);process.exit(1)});
