'use strict';
(()=>{
  // The programmes are the same for everyone, so they start downloading before anything about the account is known.
  // app-base.js uses these answers, and asks again itself for any that failed. Someone's own uploaded file replaces them.
  try{
    if(!localStorage.getItem('phivos-desk-csv-v2')){
      window.AtlasCatalogueText={};
      for(let part=1;part<=5;part++){
        const path='data/oriel-2026.part-0'+part+'.txt';
        window.AtlasCatalogueText[path]=fetch('./'+path,{cache:'no-cache'}).then(response=>response.ok?response.text():null).catch(()=>null);
      }
    }
  }catch{}
  const boot=async()=>{
    // Cloud data must be restored before app-base.js reads localStorage.
    try{if(window.OrielCloudReady)await window.OrielCloudReady;}catch(error){console.warn('Oriel cloud bootstrap unavailable; continuing with local storage.',error);}
    try{
      window.__placementDeskWasFresh=!localStorage.getItem('phivos-desk-v2')&&!localStorage.getItem('phivos-onboarding-v1')&&!localStorage.getItem('phivos-desk-csv-v2');
    }catch{window.__placementDeskWasFresh=true;}

    const activateCloud=()=>{try{window.OrielCloud?.activateSync?.()}catch(error){console.warn('Oriel cloud sync could not start.',error)}};
    const loadDeadlineDates=()=>{
      const extra=document.createElement('script');
      extra.src='deadline-dates.js?v=20261122perf1';
      extra.onload=activateCloud;
      extra.onerror=activateCloud;
      document.body.appendChild(extra);
    };
    const loadOnboarding=()=>{
      const onboarding=document.createElement('script');
      onboarding.src='onboarding.js?v=20261225mobile10';
      onboarding.onload=loadDeadlineDates;
      onboarding.onerror=loadDeadlineDates;
      document.body.appendChild(onboarding);
    };
    const loadSectors=()=>{
      const sectors=document.createElement('script');
      sectors.src='sector-map.js?v=20261225mobile10';
      sectors.onload=loadOnboarding;
      sectors.onerror=loadOnboarding;
      document.body.appendChild(sectors);
    };
    const loadGeneric=()=>{
      const generic=document.createElement('script');
      generic.src='generic-public.js?v=20261225mobile10';
      generic.onload=loadSectors;
      generic.onerror=loadSectors;
      document.body.appendChild(generic);
    };
    const product=document.createElement('script');
    product.src='app-product.js?v=20261225mobile10';
    product.onload=loadGeneric;
    product.onerror=()=>{
      const r=document.getElementById('results');
      if(r)r.innerHTML='<div class="errorBox"><b>Could not load Placement Atlas.</b><br>Refresh the page and try again.</div>';
      activateCloud();
    };
    document.body.appendChild(product);
  };
  boot();
})();
