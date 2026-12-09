/* Reveal the app zoom controls only when native browser zoom actually changes.
   Ordinary scroll, navigation and window resizing must not reveal them. */
(()=>{
 'use strict';
 const dock=document.getElementById('uxPageZoomDock');
 if(!dock)return;
 let hideTimer=0;
 const controls=[...dock.querySelectorAll('button')];
 const hide=()=>{
   window.clearTimeout(hideTimer);
   if(dock.querySelector(':focus-visible')){schedule();return;}
   dock.classList.remove('atlasZoomActive');
   controls.forEach(control=>control.tabIndex=-1);
 };
 const schedule=()=>{
   window.clearTimeout(hideTimer);
   hideTimer=window.setTimeout(hide,2700);
 };
 const show=()=>{
   dock.classList.add('atlasZoomActive');
   controls.forEach(control=>control.removeAttribute('tabindex'));
   schedule();
 };
 // Chrome desktop page zoom changes devicePixelRatio. Pinch zoom changes
 // visualViewport.scale. Comparing both avoids showing the dock on normal resize.
 const readScale=()=>[window.devicePixelRatio||1,window.visualViewport?.scale||1];
 let last=readScale(),resolutionQuery;
 const check=()=>{
   const next=readScale();
   if(Math.abs(next[0]-last[0])>.001||Math.abs(next[1]-last[1])>.001){
     last=next;show();
   }
 };
 const watchResolution=()=>{
   resolutionQuery?.removeEventListener('change',onResolutionChange);
   resolutionQuery=window.matchMedia?.(`(resolution: ${window.devicePixelRatio||1}dppx)`);
   resolutionQuery?.addEventListener('change',onResolutionChange);
 };
 const onResolutionChange=()=>{check();watchResolution()};
 watchResolution();
 window.addEventListener('resize',check,{passive:true});
 window.visualViewport?.addEventListener('resize',check,{passive:true});
 dock.addEventListener('click',show);
 dock.addEventListener('focusout',schedule);
 document.addEventListener('desk:after-navigation',hide);
 hide();
})();
