/* Swipe Mode on phones, and on tablets held sideways, runs full-screen, like an app (see swipe-mobile-workspace.css).
   This sets html.tdAppMode while Swipe Mode is open on a phone, adds the ☰ menu and ⓘ buttons to the
   Swipe top bar, opens the site menu as an overlay and shows the notes in a sheet.
   Does not alter other tabs, desktop or app state. */
(()=>{
'use strict';
const root=document.documentElement;
// A phone, or any touch screen on its side: there the page layout needs more height than the screen has.
const isMobile=()=>matchMedia('(max-width:690px) and (pointer:coarse), (orientation:landscape) and (pointer:coarse)').matches;
const isSwipe=()=>document.body.dataset.atlasView==='tinderMode';
const ICON={
  menu:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.6" r=".6" fill="currentColor"/></svg>'
};
let lastFocus=null;

const closeNav=()=>{
  if(!root.classList.contains('tdNavOpen'))return;
  root.classList.remove('tdNavOpen');
  document.getElementById('tdAppMenu')?.setAttribute('aria-expanded','false');
};
const openNav=()=>{
  closeInfo();
  root.classList.add('tdNavOpen');
  document.getElementById('tdAppMenu')?.setAttribute('aria-expanded','true');
  document.querySelector('.shell > header.top nav.tabs .tab.active, .shell > header.top nav.tabs .tab')?.focus({preventScroll:true});
};

const infoSheet=()=>{
  let sheet=document.getElementById('tdInfoSheet');
  if(sheet)return sheet;
  const shade=document.createElement('div');
  shade.id='tdInfoShade';shade.className='tdInfoShade';shade.hidden=true;
  shade.addEventListener('click',()=>closeInfo());
  sheet=document.createElement('div');
  sheet.id='tdInfoSheet';sheet.className='tdInfoSheet';sheet.hidden=true;
  sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-labelledby','tdInfoTitle');
  sheet.innerHTML='<h2 id="tdInfoTitle">How Swipe Mode works</h2>'+
    '<ul><li>Swipe left or tap ✕ for Like No.</li><li>Swipe right or tap ♥ to shortlist.</li>'+
    '<li>Swipe up or tap ★ for Love it.</li><li>Undo brings back your last swipe. Your choices are saved to the same Shortlist as Explore.</li></ul>'+
    '<p id="tdInfoNotes"></p><button type="button" id="tdInfoClose">Close</button>';
  document.body.append(shade,sheet);
  sheet.querySelector('#tdInfoClose').addEventListener('click',()=>closeInfo());
  return sheet;
};
const openInfo=()=>{
  closeNav();
  const sheet=infoSheet();
  const notes=document.querySelector('#tinderMode .tdDisclosure');
  sheet.querySelector('#tdInfoNotes').textContent=notes?notes.textContent:'';
  lastFocus=document.activeElement;
  sheet.hidden=false;document.getElementById('tdInfoShade').hidden=false;
  sheet.querySelector('#tdInfoClose').focus({preventScroll:true});
};
function closeInfo(){
  const sheet=document.getElementById('tdInfoSheet');
  if(!sheet||sheet.hidden)return;
  sheet.hidden=true;document.getElementById('tdInfoShade').hidden=true;
  if(lastFocus&&document.contains(lastFocus))lastFocus.focus({preventScroll:true});
  lastFocus=null;
}

const addButtons=()=>{
  const bar=document.querySelector('#tinderMode .tdSettings');
  if(!bar)return false;
  if(!document.getElementById('tdAppMenu')){
    const menu=document.createElement('button');
    menu.type='button';menu.id='tdAppMenu';menu.className='tdAppButton';
    menu.setAttribute('aria-label','Open Placement Atlas menu');menu.setAttribute('aria-expanded','false');
    menu.innerHTML=ICON.menu;
    menu.addEventListener('click',()=>root.classList.contains('tdNavOpen')?closeNav():openNav());
    bar.prepend(menu);
  }
  if(!document.getElementById('tdAppInfo')){
    const info=document.createElement('button');
    info.type='button';info.id='tdAppInfo';info.className='tdAppButton';
    info.setAttribute('aria-label','How Swipe Mode works and data notes');
    info.innerHTML=ICON.info;
    info.addEventListener('click',openInfo);
    const stats=bar.querySelector('.tdRoundStats');
    if(stats)stats.before(info);else bar.append(info);
  }
  return true;
};

const sync=()=>{
  const app=isMobile()&&isSwipe();
  root.classList.toggle('tdAppMode',app);
  if(!app){closeNav();closeInfo();}
};

const init=()=>{
  const shade=document.createElement('div');
  shade.className='tdNavShade';shade.id='tdNavShade';
  shade.addEventListener('click',closeNav);
  document.body.append(shade);
  // Choosing any tab in the overlay menu closes it (leaving Swipe Mode also ends app mode via sync).
  document.querySelector('.shell > header.top')?.addEventListener('click',event=>{
    if(event.target.closest('nav.tabs .tab'))closeNav();
  });
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    if(document.getElementById('tdInfoSheet')?.hidden===false){closeInfo();return;}
    if(root.classList.contains('tdNavOpen')){closeNav();document.getElementById('tdAppMenu')?.focus({preventScroll:true});}
  });
  window.addEventListener('resize',sync,{passive:true});
  document.addEventListener('desk:after-navigation',sync);
  new MutationObserver(records=>{
    if(records.some(r=>r.attributeName==='data-atlas-view'))sync();
  }).observe(document.body,{attributes:true,attributeFilter:['data-atlas-view']});
  // Swipe Mode is built on demand; add the top-bar buttons as soon as its bar exists.
  if(!addButtons()){
    // The Swipe panel is inserted next to #simulator, so watch only that parent, not the whole page.
    const host=document.getElementById('simulator')?.parentElement||document.body;
    const watcher=new MutationObserver(()=>{if(addButtons())watcher.disconnect();});
    watcher.observe(host,{childList:true});
  }
  sync();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
else init();
})();
