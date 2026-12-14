/* Swipe Mode's mobile header. Does not alter other tabs or app state.
   The header stays in the page flow (like every other tab). Once someone has scrolled past it, scrolling
   down slides it away to give the card more room and scrolling up brings it back. */
(()=>{
'use strict';
const isMobile=()=>matchMedia('(max-width:690px) and (pointer:coarse)').matches;
const isSwipe=()=>document.body.dataset.atlasView==='tinderMode';
const header=()=>document.querySelector('.shell > header.top');
let lastY=scrollY,lastTouchY=null,lastTouchX=null;
const reveal=()=>document.body.classList.remove('tdMobileHeaderHidden');
// Hide only when the header's own space is already off-screen, so hiding never leaves an empty gap.
// A sticky header reports its stuck position, so measure where the content after it starts instead.
const pastHeader=()=>{
  const h=header(),next=h?.nextElementSibling;
  if(!h||!next)return true;
  return next.getBoundingClientRect().top<0;
};
const hide=()=>{
  if(!isMobile()||!isSwipe()||!pastHeader())return;
  if(document.querySelector('.atlasLanguageMenu:not([hidden])'))return;
  if(document.querySelector('.shell > header.top :focus-visible'))return;
  document.body.classList.add('tdMobileHeaderHidden');
};
const sync=()=>{
  lastY=window.scrollY;
  reveal();
};
const scroll=()=>{
  if(!isMobile()||!isSwipe())return;
  const y=window.scrollY,delta=y-lastY;
  if(!pastHeader())reveal();
  else if(delta < -5)reveal();
  else if(delta > 7)hide();
  lastY=y;
};
const touchStart=event=>{
  if(!isMobile()||!isSwipe()||!event.touches?.length)return;
  lastTouchY=event.touches[0].clientY;
  lastTouchX=event.touches[0].clientX;
};
const touchMove=event=>{
  if(!isMobile()||!isSwipe()||lastTouchY==null||!event.touches?.length)return;
  const y=event.touches[0].clientY;
  const delta=y-lastTouchY;
  // Ignore horizontal card gestures; a clear vertical drag can reveal or hide the menu.
  const dx=event.touches[0].clientX-lastTouchX;
  if(Math.abs(delta)>38 && Math.abs(delta)>Math.abs(dx)*1.4){
    if(delta>0)reveal();
    else hide();
    lastTouchY=y;
    lastTouchX=event.touches[0].clientX;
  }
};
const init=()=>{
  window.addEventListener('scroll',scroll,{passive:true});
  window.addEventListener('resize',sync,{passive:true});
  document.addEventListener('touchstart',touchStart,{passive:true});
  document.addEventListener('touchmove',touchMove,{passive:true});
  document.addEventListener('desk:after-navigation',sync);
  const bodyObserver=new MutationObserver(records=>{
    if(records.some(r=>r.attributeName==='data-atlas-view'))sync();
  });
  bodyObserver.observe(document.body,{attributes:true,attributeFilter:['data-atlas-view']});
  sync();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
else init();
})();
