'use strict';
/* Readable titles in every programme-card view. Exact source names remain
   available, and raw source data is never overwritten. */
(()=>{
 if(new URLSearchParams(location.search).get('atlasClassic')==='1')return;
 const getProgramme=id=>{
   try{if(typeof placements==='undefined'||!Array.isArray(placements))return null;return placements.find(p=>String(p.id)===String(id))||null}
   catch{return null}
 };
 const formatSpacing=value=>typeof window.AtlasPrototypeFormatTitleSpacing==='function'
   ?window.AtlasPrototypeFormatTitleSpacing(value)
   :String(value||'').trim().replace(/\s*&\s*/g,' & ').replace(/\s*\+\s*/g,' + ')
     .replace(/([A-Za-z0-9])\(/g,'$1 (').replace(/\)(?=[A-Za-z0-9])/g,') ');
 const concise=(title,p)=>typeof window.AtlasPrototypeCleanTitle==='function'
   ?window.AtlasPrototypeCleanTitle(title,p):formatSpacing(title);
 const enhance=(card)=>{
   if(!card)return;
   const id=card.dataset?.id||card.querySelector('[data-open]')?.getAttribute('data-open');
   if(!id)return;
   const programme=getProgramme(id);
   if(!programme)return;
   const title=card.querySelector('.placementTop h3')||card.querySelector('h3');
   if(!title||title.dataset.paReadableTitle==='1')return;
   // Existing Explore cards have their own equivalent "Full name" button.
   if(title.querySelector('.atlasTitleConcise,.atlasWorkspaceTitleConcise')){title.dataset.paReadableTitle='1';return;}
   const full=String(programme.title||programme.employer||title.textContent||'').trim();
   const fullDisplay=formatSpacing(full);
   const display=concise(fullDisplay,programme);
   title.dataset.paReadableTitle='1';title.dataset.atlasFullTitle=full;title.title=full;
   if(!display)return;
   if(display===fullDisplay){
     if(title.textContent!==fullDisplay)title.textContent=fullDisplay;
     return;
   }
   title.dataset.atlasFullTitle=full;
   title.title=full;title.replaceChildren();
   const short=document.createElement('span');short.className='atlasTitleConcise';short.textContent=display;
   const raw=document.createElement('span');raw.className='atlasTitleOriginal';raw.textContent=fullDisplay;raw.title=full;
   const toggle=document.createElement('button');toggle.type='button';toggle.className='atlasTitleExpand';
   toggle.textContent='Full name';toggle.setAttribute('aria-expanded','false');
   toggle.setAttribute('aria-label','Show full programme title');
   toggle.addEventListener('click',event=>{
     event.stopPropagation();event.preventDefault();
     const isOpen=title.classList.toggle('uxTitleExpanded');
     toggle.textContent=isOpen?'Less':'Full name';
     toggle.setAttribute('aria-expanded',String(isOpen));
     toggle.setAttribute('aria-label',isOpen?'Show shortened programme title':'Show full programme title');
   });
   title.append(short,raw,toggle);
   // The real "Full name" button is now the keyboard control, so the heading itself must not claim a button role.
   title.removeAttribute('role');title.removeAttribute('tabindex');title.removeAttribute('aria-expanded');
 };
 const refresh=()=>{
   for(const selector of ['#results .placement','#shortlistList .placement','#mapSelection .placement','#reco .reco']){
     document.querySelectorAll(selector).forEach(enhance);
   }
 };
 for(const id of ['results','shortlistList','mapSelection','reco']){
   const host=document.getElementById(id);
   if(host)new MutationObserver(()=>requestAnimationFrame(refresh)).observe(host,{childList:true,subtree:false});
 }
 document.addEventListener('desk:dataset',refresh);
 document.addEventListener('desk:after-navigation',refresh);
 refresh();
})();
