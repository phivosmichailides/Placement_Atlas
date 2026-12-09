'use strict';
/* Pure Node regressions for compact Explore layout and removable filter chips.
   No browser account, external service or saved applicant data is accessed. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

const html=read('index.html'),css=read('explore-efficiency.css'),
  js=read('explore-efficiency.js'),deadline=read('deadline-dates.js'),
  offer=read('offer-journey.js'),nav=read('atlas-navigation.js'),
  sw=read('sw.js'),workspace=read('workspace-ux.js'),app=read('app.js');

test('countdown belongs in the hero and does not leave a full-width spacer',()=>{
  assert.match(deadline,/hero\.append\(statusRow\)/);
  assert.doesNotMatch(deadline,/hero\.insertAdjacentElement\('beforebegin',statusRow\)/);
  assert.match(offer,/const anchor=document\.querySelector\('\.productIntro'\)/);
  assert.match(css,/\.productIntro\.card\{[\s\S]*?display:grid!important/);
  assert.match(css,/#atlasDeadlineRow\{[\s\S]*?grid-column:2/);
  assert.match(css,/@media\(max-width:860px\)/);
});

test('single underlying shortlist and excluded toggles are in the filter sidebar',()=>{
  for(const id of ['uxHideExcludedBtn','uxHideShortlistedBtn']){
    const hits=[...html.matchAll(new RegExp('id="'+id+'"','g'))];
    assert.equal(hits.length,1,'Duplicate button '+id);
    const index=html.indexOf('id="'+id+'"');
    assert.ok(index>html.indexOf('id="uxFilterSidebar"')&&index<html.indexOf('</aside>'));
    assert.ok(index<html.indexOf('id="decision"'),'Toggle should sit immediately after salary/hours');
  }
  assert.match(css,/label\.check:has\(> #hideExcluded\)/);
  assert.match(css,/label\.check:has\(> #hideShortlisted\)/);
  assert.match(workspace,/excludedBtn\.setAttribute\('aria-pressed',String\(!excludedFilter\.checked\)\)/);
  assert.match(workspace,/desk:filters-saved/);
});

test('Undo and Redo stay inside Explore filter sidebar, without repeated reparenting',()=>{
  assert.match(nav,/panel\.id==='explore'\?panel\.querySelector\('#uxFilterSidebar'\)/);
  assert.match(nav,/heading\.nextElementSibling!==history/);
  assert.match(css,/#uxFilterSidebar > \.historyControls/);
});

test('results toolbar has a single authoritative and accessible active filter area',()=>{
  assert.equal([...html.matchAll(/id="atlasActiveFilters"/g)].length,1);
  assert.match(html,/Programme results shown:/);
  assert.match(html,/aria-label="Active filters for programme results and map"/);
  assert.match(css,/#explore:not\(\.uxFiltersCollapsed\) #uxExploreToolbar #uxToolbarFilters/);
  assert.match(css,/#explore\.uxFiltersCollapsed #uxExploreToolbar #uxToolbarFilters/);
  assert.doesNotMatch(js,/localStorage\.setItem/);
});

test('HTML and service worker agree on cache-busted discovery assets',()=>{
  const assets=[
    'premium-discovery-preview.js','explore-efficiency.css',
    'explore-efficiency.js','atlas-navigation.js','workspace-ux.js',
    'offer-journey.js','app.js','desk-enhancements.js'
  ];
  const assetRef=(source,file)=>{
    const escaped=file.replace(/\./g,'\\.');
    return source.match(new RegExp(escaped+'\\?v=[A-Za-z0-9_-]+'))?.[0]||'';
  };
  for(const file of assets){
    const inHtml=assetRef(html,file),inCache=assetRef(sw,file);
    assert.ok(inHtml,'Missing HTML asset: '+file);
    assert.ok(inCache,'Missing service-worker asset: '+file);
    assert.equal(inHtml,inCache,'Mismatched browser-cache version: '+file);
  }
  const deadline=assetRef(app,'deadline-dates.js');
  assert.ok(deadline,'The app must load recruitment countdown logic');
  assert.ok(sw.includes(deadline),'Service worker must cache current countdown script');
});

test('normal map previews stay compact without shrinking the expanded map',()=>{
  assert.ok(css.includes('#explore:not(.uxFiltersCollapsed) #placementMap'));
  assert.ok(css.includes('height:clamp(245px,30vh,330px)!important'));
  assert.ok(css.includes('#explore.uxFiltersCollapsed #placementMap'));
  assert.ok(css.includes('.atlasMapFocusStage #placementMap'));
  assert.ok(css.includes('height:100%!important;min-height:0!important'));
});

test('decision labels and dropdown layering preserve existing ranking state',()=>{
  const product=read('app-product.js'),shortlist=read('shortlist-refinement.js'),
    swipe=read('tinder-mode.js');
  assert.ok(product.includes("['','○','No Ranking']"),
    'Empty saved decision must display No Ranking');
  assert.ok(product.includes("decision-${status||'unmarked'}"),
    'Internal decision state identifiers must remain unchanged');
  assert.ok(shortlist.includes("||'No Ranking'"));
  assert.ok(swipe.includes("||'No Ranking'"));
  assert.ok(css.includes('.atlasSampleCard:has(.decisionPicker[open])'));
  assert.ok(css.includes('overflow:visible!important'));
  assert.ok(css.includes('z-index:1000!important'));
  assert.ok(css.includes('.atlasCardPages'));
  assert.ok(css.includes('.decisionChoices'));
});

test('HTML static IDs are unique and active-filter script parses',()=>{
  const ids=[...html.matchAll(/\bid=["']([^"']+)["']/g)].map(x=>x[1]);
  assert.equal(ids.length,new Set(ids).size,'Duplicate IDs found');
  assert.doesNotThrow(()=>new Function(js));
});

function demo(config={}){
  const values={region:'London',salary:'30000',visa:'yes',hours:'',sector:'',
    decision:'all',search:'',specialistView:'all',...(config.values||{})};
  const flags={hideAvoid:true,hideJustice:true,hideMental:false,
    hideOtherSpecialist:false,hideOuterLondon:false,hideExcluded:false,
    hideShortlisted:true,...(config.flags||{})};
  const calls=[],listeners={},controls={};
  const node=tag=>({
    tagName:tag,children:[],dataset:{},attrs:{},handlers:{},
    append(...items){this.children.push(...items)},
    setAttribute(key,value){this.attrs[key]=value},
    addEventListener(key,fn){this.handlers[key]=fn},
    replaceChildren(...items){this.children=items.flatMap(item=>item.tagName==='fragment'?item.children:[item])}
  });
  const summary=node('div');controls.atlasActiveFilters=summary;
  const setup=(id,fields)=>controls[id]={
    id,...fields,closest:()=>true,dispatchEvent(event){
      calls.push({id,type:event.type});
      for(const listener of listeners[event.type]||[])listener({target:this});
    }
  };
  for(const [id,value] of Object.entries(values))setup(id,{value,checked:false});
  for(const [id,checked] of Object.entries(flags))setup(id,{value:'',checked});
  const quick=new Set(config.quick||[]);
  const quickButtons=[...quick].map(name=>({
    dataset:{q:name},
    isOn:true,
    classList:{contains(v){return v==='on'&&this.owner.isOn},remove(v){if(v==='on')this.owner.isOn=false}},
    click(){this.isOn=!this.isOn;if(this.isOn)quick.add(name);else quick.delete(name)}
  }));
  quickButtons.forEach(b=>b.classList.owner=b);
  const document={
    getElementById:id=>controls[id]||null,
    querySelectorAll:selector=>selector==='#quick .chip[data-q].on'?quickButtons.filter(b=>b.isOn):[],
    querySelector:selector=>{
      const result=selector.match(/#quick \.chip\[data-q="([^"]+)"\]/);
      return result?quickButtons.find(b=>b.dataset.q===result[1])||null:null;
    },
    createDocumentFragment:()=>node('fragment'),
    createElement:node,
    addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn)}
  };
  const window={addEventListener(){}};
  function Event(type){this.type=type}
  new Function('document','window','requestAnimationFrame','Event','quick',js)(
    document,window,fn=>fn(),Event,quick
  );
  const labels=()=>summary.children.filter(x=>x.tagName==='button')
    .map(x=>x.children[0].textContent);
  const remove=key=>{
    const chip=summary.children.find(x=>x.dataset?.filterKey===key);
    assert.ok(chip,'Missing removable '+key);
    chip.handlers.click({preventDefault(){}});
  };
  return {controls,calls,quick,labels,remove};
}

test('filter chips reflect active programme refinements and clear the right controls',()=>{
  const app=demo();
  for(const label of ['London','£30k+','Visa sponsorship only',
    'Avoided areas hidden','Prisons / justice hidden','Shortlisted hidden']){
    assert.ok(app.labels().includes(label),'Missing active filter label: '+label);
  }
  app.remove('salary');
  assert.equal(app.controls.salary.value,'');
  assert.equal(app.calls.at(-1).type,'change');
  assert.ok(!app.labels().includes('£30k+'));
  app.remove('hideJustice');
  assert.equal(app.controls.hideJustice.checked,false);
  assert.ok(!app.labels().includes('Prisons / justice hidden'));
});

test('search removal dispatches input; London removal also clears the quick shortcut',()=>{
  const app=demo({values:{search:'UCLH'},quick:['london']});
  assert.ok(app.labels().includes('Search: UCLH'));
  app.remove('search');
  assert.equal(app.controls.search.value,'');
  assert.ok(app.calls.some(x=>x.id==='search'&&x.type==='input'));
  app.remove('location');
  assert.equal(app.controls.region.value,'');
  assert.equal(app.quick.has('london'),false);
  assert.equal(app.labels().includes('London'),false);
});


test('History closes on outside clicks, taps, Escape and navigation without intercepting Undo/Redo',()=>{
  const source=read('desk-enhancements.js');
  const start=source.indexOf('  function bindHistoryDismissal(');
  const end=source.indexOf('  function install(){',start);
  assert.ok(start>=0&&end>start);
  const listeners={},inside={},outside={},summary={focus(){this.focused=true}};
  const disclosure={open:true,contains:node=>node===inside,querySelector:()=>summary};
  const document={activeElement:inside,addEventListener:(name,fn,capture)=>{listeners[name]={fn,capture}}};
  new Function('document','disclosure',source.slice(start,end)+'\nbindHistoryDismissal(disclosure);')(document,disclosure);
  for(const name of ['pointerdown','click']){
    assert.equal(listeners[name].capture,true);
    disclosure.open=true;
    listeners[name].fn({composedPath:()=>[inside,disclosure]});
    assert.equal(disclosure.open,true,'Pressing Undo or Redo must not dismiss History');
    listeners[name].fn({composedPath:()=>[outside]});
    assert.equal(disclosure.open,false,'Clicking outside should close History');
  }
  disclosure.open=true;listeners.keydown.fn({key:'Escape'});
  assert.equal(disclosure.open,false);assert.equal(summary.focused,true);
  disclosure.open=true;listeners['desk:before-navigation'].fn();
  assert.equal(disclosure.open,false);
  assert.match(source,/bindHistoryDismissal\(controls\.querySelector\('\.atlasHistoryDisclosure'\)\)/);
});

test('closed Explore cards defer location construction and mount when expanded',()=>{
  assert.match(workspace,/const lazy=article\.closest\('#results'\)&&!article\.classList\.contains\('uxExpanded'\)/);
  assert.match(workspace,/if\(placeholder\)placeholder\.replaceWith\(location\)/);
  assert.match(workspace,/if\(expanded\)card\._uxMountLocation\?\.\(\)/);
  assert.match(workspace,/if\(renderedCatalogue!==getData\(\)\)explore\(\)/);
  const start=workspace.indexOf(' function scheduleCommute(');
  const end=workspace.indexOf(' function enableCommute(',start);
  const calls=[];
  const observer=new Function('window','IntersectionObserver','commuteObserver',workspace.slice(start,end)+'\nreturn scheduleCommute;')(
    {IntersectionObserver:true},class{observe(panel){calls.push(panel)}},null);
  const panel={isConnected:true,_uxRunCommute(){throw Error('Should wait for visibility')},getBoundingClientRect(){throw Error('Must not force layout')}};
  observer(panel);
  assert.deepEqual(calls,[panel]);
});

test('rotation memoization retains numeric results and invalidates replaced settings',()=>{
  const source=read('app-base.js'),start=source.indexOf('const ROTATION_WEEKS='),end=source.indexOf('function has(',start);
  const weeks=new Function(source.slice(start,end)+'\nreturn weeks;')();
  const p={settings:[['Hospital',13],['Hospital practice',26],['General Practice',13]]};
  assert.equal(weeks(p,'hospital'),39);
  assert.equal(weeks(p,'general practice'),13);
  assert.equal(weeks(p,'industry'),0);
  p.settings=[['Hospital',52]];
  assert.equal(weeks(p,'hospital'),52);
});

test('startup font, monitoring and bounded offline installation preserve asset versions',()=>{
  const style=read('design-refresh.css'),pwa=read('pwa.js');
  assert.match(html,/<script async\s+src="https:\/\/js-de\.sentry-cdn\.com\//);
  assert.match(html,/PlusJakartaSans-VariableFont_wght\.woff2\?v=1" as="font" type="font\/woff2"/);
  assert.match(style,/PlusJakartaSans-VariableFont_wght\.woff2\?v=1"\) format\("woff2"\)/);
  assert.match(sw,/PlusJakartaSans-VariableFont_wght\.woff2\?v=1/);
  assert.match(sw,/Array\.from\(\{length:4\},async/);
  assert.match(pwa,/requestIdleCallback\(registerWorker,/);
});
