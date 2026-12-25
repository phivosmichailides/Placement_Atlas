/* Load Swipe Mode's large interaction bundle only when requested.
   The first-paint tab stays clickable; the selected page opens after mount. */
(()=>{
 'use strict';
 const src='tinder-mode.js?v=20261225mobile10';
 const tab=()=>document.querySelector('nav.tabs [data-tab="tinderMode"]');
 let loading=false,loaded=false,pendingOpen=false,waitCount=0;
 const showWhenReady=()=>{
   if(!pendingOpen)return;
   const page=document.getElementById('tinderMode');
   const button=tab();
   if(page&&button&&!button.disabled){
     pendingOpen=false;waitCount=0;
     button.click();
   }else if(!window.__atlasCatalogueAnswered||++waitCount<150){
     setTimeout(showWhenReady,100);
   }else{
     pendingOpen=false;
     const button=tab();
     if(button)button.title='Swipe Mode is unavailable. Select again to retry.';
   }
 };
 const load=()=>{
   if(loading||loaded)return;
   loading=true;
   const script=document.createElement('script');
   script.src=src;
   script.async=true;
   script.dataset.atlasLazySwipe='1';
   script.onload=()=>{
     loaded=true;loading=false;
     if(pendingOpen)showWhenReady();
   };
   script.onerror=()=>{
     loading=false;pendingOpen=false;
     const button=tab();
     if(button)button.title='Could not load Swipe Mode. Select again to retry.';
     script.remove();
   };
   document.body.append(script);
 };
 // Open Swipe Mode as soon as its module has mounted. Used by the startup restore, #/swipe links and
 // Back/Forward, which all run before the module exists. Returns false when Swipe Mode is already mounted.
 const request=()=>{
   if(document.getElementById('tinderMode'))return false;
   pendingOpen=true;waitCount=0;
   load();
   if(loaded)showWhenReady();
   return true;
 };
 window.AtlasLazySwipe={request,isPending:()=>pendingOpen};
 const open=event=>{
   if(document.getElementById('tinderMode'))return;
   // The first-paint tab exists before the Swipe Mode module is loaded.
   // Intercept only this provisional click, then replay after mounting.
   event.preventDefault();
   event.stopImmediatePropagation();
   pendingOpen=true;waitCount=0;
   load();
   if(loaded)showWhenReady();
 };
 const setup=()=>{
   const button=tab();
   if(!button)return;
   button.disabled=false;
   button.removeAttribute('title');
   button.addEventListener('click',open,true);
   if(button.classList.contains('active')){pendingOpen=true;load();}
 };
 // Someone who goes to another tab while Swipe Mode is still loading has changed their mind.
 document.addEventListener('desk:before-navigation',event=>{
   const to=event.detail?.to;
   if(pendingOpen&&to&&to!=='tinderMode')pendingOpen=false;
 });
 document.addEventListener('desk:after-navigation',event=>{
   if(event.detail?.to==='tinderMode'&&!document.getElementById('tinderMode')){
     pendingOpen=true;load();
   }
 });
 // Preload on hover only where there is a real mouse. On phones a tap sends a synthetic mouseover first, and
 // iOS Safari cancels the tap's click when that mouseover changes the page, so Swipe Mode would load without opening.
 const realHover=window.matchMedia?.('(hover:hover) and (pointer:fine)');
 document.addEventListener('mouseover',event=>{
   if(realHover?.matches&&event.target.closest('[data-tab="tinderMode"]'))load();
 },{passive:true});
 document.addEventListener('focusin',event=>{
   if(event.target.closest('[data-tab="tinderMode"]'))load();
 });
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});
 else setup();
})();