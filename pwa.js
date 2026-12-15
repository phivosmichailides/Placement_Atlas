'use strict';
(()=>{
  const button=document.getElementById('installAppBtn');
  const offlineNotice=document.getElementById('pwaOfflineNotice');
  const toast=message=>{
    const node=document.getElementById('toast');
    if(!node)return;
    node.textContent=message;node.classList.add('show');
    clearTimeout(node._pwaTimer);node._pwaTimer=setTimeout(()=>node.classList.remove('show'),3600);
  };
  const standalone=()=>window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true;
  const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const safariDesktop=/Macintosh/i.test(navigator.userAgent)&&/Apple/i.test(navigator.vendor||'')&&!/Chrome|Chromium|Edg/i.test(navigator.userAgent);
  let deferredPrompt=null;
  if(button){
    if(standalone())button.hidden=true;
    else{button.hidden=false;button.title='Install Placement Atlas on this device';}
    window.addEventListener('beforeinstallprompt',event=>{
      event.preventDefault();deferredPrompt=event;button.hidden=false;
      const label=button.querySelector('span');if(label)label.textContent='Install app';
      button.title='Install Placement Atlas on this device';
    });
    button.addEventListener('click',async()=>{
      if(deferredPrompt){
        const prompt=deferredPrompt;deferredPrompt=null;
        try{
          await prompt.prompt();
          const choice=await prompt.userChoice;
          if(choice?.outcome==='accepted'){button.hidden=true;toast('Placement Atlas is being installed.');}
          else toast('You can install Placement Atlas later from your browser menu.');
        }catch{toast('Open your browser menu and choose Install Placement Atlas.');}
        return;
      }
      if(ios)toast('To install: tap Share in Safari, then choose Add to Home Screen.');
      else if(safariDesktop)toast('In Safari, choose File → Add to Dock to install Placement Atlas.');
      else if(/Firefox/i.test(navigator.userAgent))toast('For app-style installation, open Placement Atlas in Chrome or Edge. On mobile Safari, use Share → Add to Home Screen.');
      else toast('Open your browser menu and choose Install Placement Atlas or Add to Home Screen.');
    });
    window.addEventListener('appinstalled',()=>{button.hidden=true;toast('Placement Atlas has been installed.');});
  }
  const syncConnection=()=>{if(offlineNotice)offlineNotice.hidden=navigator.onLine!==false;};
  window.addEventListener('online',syncConnection);
  window.addEventListener('offline',syncConnection);
  syncConnection();

  if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol)){
    const hadController=!!navigator.serviceWorker.controller;
    let pendingControllerRefresh=false,refreshStarted=false;
    const userIsEditing=()=>{
      const active=document.activeElement;
      return !!active?.matches?.('input:not([type="button"]):not([type="submit"]):not([type="file"]),textarea,select,[contenteditable="true"]')||!!window.OrielMapDrawing?.isInteracting?.();
    };
    // Never refresh more than once in ten minutes. If caches between the visitor and GitHub Pages ever hand out
    // different copies of sw.js, each copy looks like an update; without this limit the page would refresh again and
    // again. Versioned assets keep the current page working after a skipped refresh.
    const REFRESH_KEY='placement-atlas-sw-refresh-at',REFRESH_GAP=10*60*1000;
    const refreshedRecently=()=>{
      try{const at=Number(sessionStorage.getItem(REFRESH_KEY)||localStorage.getItem(REFRESH_KEY));return at>0&&Date.now()-at<REFRESH_GAP;}catch{return false;}
    };
    // Once someone has started tapping, swiping or typing, a reload would throw away what they are doing and feels
    // like the app stalling. Only refresh straight away if the update lands before the first interaction; otherwise
    // wait until they leave the app (switch tabs, lock the phone) and refresh when they come back.
    let interacted=false,hiddenSinceUpdate=false;
    const markInteracted=()=>{interacted=true;};
    for(const type of ['pointerdown','touchstart','keydown','wheel'])
      window.addEventListener(type,markInteracted,{capture:true,passive:true,once:true});
    const refreshAfterControllerChange=()=>{
      if(!pendingControllerRefresh||refreshStarted||document.hidden||userIsEditing())return;
      if(interacted&&!hiddenSinceUpdate)return;
      pendingControllerRefresh=false;
      if(refreshedRecently())return;
      refreshStarted=true;
      try{const now=String(Date.now());sessionStorage.setItem(REFRESH_KEY,now);localStorage.setItem(REFRESH_KEY,now);}catch{}
      if(!hiddenSinceUpdate)toast('Placement Atlas has updated. Refreshing…');
      window.location.reload();
    };
    // skipWaiting() + clients.claim() activates the new shell immediately. Versioned assets keep the current page
    // working until the refresh above happens.
    if(hadController){
      navigator.serviceWorker.addEventListener('controllerchange',()=>{
        if(!navigator.serviceWorker.controller)return;
        pendingControllerRefresh=true;hiddenSinceUpdate=false;
        refreshAfterControllerChange();
      });
      document.addEventListener('visibilitychange',()=>{
        if(document.hidden){if(pendingControllerRefresh)hiddenSinceUpdate=true;return;}
        refreshAfterControllerChange();
      });
    }

    const checkForUpdate=registration=>{
      if(navigator.onLine!==false)registration.update().catch(()=>{});
    };
    const registerWorker=()=>{
      // Plain sw.js, never sw.js?v=…: the CDN keeps ?v= files for a year, so a fixed ?v= on a file that changes every
      // release left different edges serving different old workers, and each one triggered another refresh.
      navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
        .then(registration=>{
          checkForUpdate(registration);
          window.addEventListener('online',()=>checkForUpdate(registration));
          document.addEventListener('visibilitychange',()=>{
            if(!document.hidden)checkForUpdate(registration);
          });
          registration.addEventListener('updatefound',()=>{
            const worker=registration.installing;
            if(worker)worker.addEventListener('statechange',()=>{
              if(worker.state==='installed'&&navigator.serviceWorker.controller)
                toast('A Placement Atlas update is ready.');
            });
          });
        })
        .catch(error=>console.warn('Placement Atlas offline support could not be registered:',error));
    };
    window.addEventListener('load',()=>{
      // A first-time offline install should not compete with the initial catalogue or map.
      if(hadController){registerWorker();return;}
      setTimeout(()=>{if('requestIdleCallback'in window)window.requestIdleCallback(registerWorker,{timeout:4000});else registerWorker()},2500);
    },{once:true});
  }
})();
