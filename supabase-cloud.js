'use strict';
/* Supabase-backed private applicant accounts.
   The browser only receives a publishable/anon key; row security is enforced in Postgres. */
(()=>{
  const TABLE='oriel_user_workspaces';
  const VERSION=1;
  const KEYS=[
    'phivos-desk-v2',
    'phivos-desk-csv-v2',
    'phivos-onboarding-v1',
    'phivos-onboarding-profile-v1',
    'oriel-desk-home-postcode-v1',
    'oriel-simulator-v1',
    'oriel-simulator-zoom-v1',
    'oriel-tinder-mode-v1',
    'oriel-desk-theme-v1',
    'oriel-desk-palette-v1',
    'oriel-desk-layout-v1',
    'oriel-desk-outcome-v1',
    'oriel-shortlist-view-order-v1',
    'placement-atlas-shortlist-display-order-v1',
    'oriel-desk-page-size-v2',
    'oriel-onboarding-applied-quick-v1',
    'oriel-tinder-swipe-hints-seen-v1',
    'oriel-tinder-sounds-v1',
    'oriel-desk-sidebar-collapsed-v1',
    'oriel-desk-page-zoom-v1',
    'oriel-research-v1'
  ];
  const TRACKED=new Set(KEYS);
  const MARKER='oriel-cloud-user-v1';
  const LAST_SYNC='oriel-cloud-last-sync-v1';
  const LOCAL_CHANGE='oriel-cloud-local-change-v1';
  const $=id=>document.getElementById(id);
  const nativeSet=window.Storage&&Storage.prototype.setItem;
  const nativeRemove=window.Storage&&Storage.prototype.removeItem;
  const cfg=window.ORIEL_SUPABASE_CONFIG||{};
  const configured=typeof cfg.url==='string'&&/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cfg.url.trim())&&typeof cfg.publishableKey==='string'&&cfg.publishableKey.trim().length>10;
  let client=null,currentUser=null,syncActive=false,suppress=false,saving=false,conflictBlocked=false,saveTimer=null;
  let bootUserId='',preparingUserId='';

  const read=(key)=>{try{return localStorage.getItem(key)}catch{return null}};
  const rawSet=(key,value)=>{if(nativeSet)nativeSet.call(localStorage,key,String(value))};
  const rawRemove=(key)=>{if(nativeRemove)nativeRemove.call(localStorage,key)};
  const isoNow=()=>new Date().toISOString();
  const parseTime=value=>{const n=Date.parse(value||'');return Number.isFinite(n)?n:0};
  // Set from the moment someone has signed out until the page is loaded again. An answer that is still on its way from
  // the server must not put their data back.
  let leaving=false;
  const clearAccountCopy=()=>{
    suppress=true;
    try{KEYS.forEach(rawRemove);rawRemove(MARKER);rawRemove(LAST_SYNC);rawRemove(LOCAL_CHANGE);}
    finally{suppress=false;}
  };
  const snapshot=()=>{
    const storage={};
    KEYS.forEach(key=>{const value=read(key);if(value!==null)storage[key]=value});
    return storage;
  };
  // A skipped quiz or a neutral placeholder is not a user's chosen preference.
  const hasChosenProfile=(p)=>!!p&&typeof p==='object'&&(
    ['region','environment','salary','hours','community','homePostcode'].some(k=>String(p[k]||'').trim()!=='')||
    (Array.isArray(p.priorities)&&p.priorities.length>0)||
    ['prefer','require'].includes(p.visaPriority)
  );
  const meaningfulLocalData=()=>{
    try{
      const desk=JSON.parse(read('phivos-desk-v2')||'null');
      if(desk&&((desk.marks&&Object.keys(desk.marks).length)||(Array.isArray(desk.compare)&&desk.compare.length)||(desk.prefs&&hasChosenProfile(desk.prefs.onboarding))||(desk.prefs?.locationLikes?.length)||(desk.prefs?.locationBlacklist?.length)||(desk.prefs?.preferredAreasOnly)))return true;
      if(desk?.filters){const f=desk.filters;if(f.search||f.sector||f.region||f.hours||f.salary||f.visa||f.decision&&f.decision!=='all'||f.sort&&f.sort!=='fit'||f.quick?.length||['hideAvoid','hideOuterLondon','hideExcluded','hideShortlisted','hideJustice','hideMental','hideOtherSpecialist'].some(key=>f[key]===true)||f.specialistView&&f.specialistView!=='all')return true;}
      if(desk&&desk.prefs&&desk.prefs.weights){
        const weights=desk.prefs.weights;
        const defaults=[{money:5,hospital:5,gp:5,lifestyle:4,location:4,progression:5,independence:4,communityPenalty:4},
          {money:3,hospital:3,gp:3,lifestyle:3,location:3,progression:3,independence:3,communityPenalty:2}];
        if(!defaults.some(baseline=>Object.keys(weights).every(key=>Number(weights[key])===baseline[key])))return true;
      }
      if(desk&&desk.prefs){
        if(desk.prefs.likes&&desk.prefs.likes!=='London Bridge, Southwark, Borough, Waterloo, Holborn, Bloomsbury, Clerkenwell, Angel, Islington, Shoreditch, Camden, Fitzrovia, Westminster, Vauxhall, Battersea, Kensington, Chelsea, Hammersmith, Fulham, Ealing, Wembley')return true;
        if(desk.prefs.avoids&&desk.prefs.avoids!=='Croydon, Barnet, Wood Green, Morden, New Addington, Romford, Dagenham, Enfield, Lewisham')return true;
      }
    }catch{}
    try{if(hasChosenProfile(JSON.parse(read('phivos-onboarding-profile-v1')||'null')))return true;}catch{}
    if(['phivos-desk-csv-v2','oriel-desk-home-postcode-v1','oriel-desk-outcome-v1','oriel-research-v1','oriel-desk-theme-v1','oriel-desk-palette-v1','oriel-desk-layout-v1','oriel-shortlist-view-order-v1','oriel-desk-sidebar-collapsed-v1','oriel-desk-page-zoom-v1'].some(key=>read(key)!==null))return true;
    try{
      const sim=JSON.parse(read('oriel-simulator-v1')||'null');
      if(sim&&['preferred','neutral','unwanted'].some(key=>Array.isArray(sim[key])&&sim[key].length))return true;
    }catch{}
    return false;
  };
  const setMarker=(userId,updatedAt)=>{
    rawSet(MARKER,userId);
    rawSet(LAST_SYNC,updatedAt||isoNow());
    rawRemove(LOCAL_CHANGE);
  };
  const applyWorkspace=(workspace,userId,updatedAt)=>{
    if(leaving)return;
    if(!workspace||typeof workspace!=='object'||!workspace.storage||typeof workspace.storage!=='object'||Array.isArray(workspace.storage))throw new Error('The saved cloud workspace has an invalid format.');
    suppress=true;
    try{
      KEYS.forEach(key=>{
        if(Object.prototype.hasOwnProperty.call(workspace.storage,key)&&typeof workspace.storage[key]==='string')rawSet(key,workspace.storage[key]);
        else rawRemove(key);
      });
      setMarker(userId,updatedAt||workspace.updatedAt||isoNow());
      // These attributes were initially set in the HTML head, before cloud hydration.
      // Restore them to the signed-in user's selected appearance.
      const theme=read('oriel-desk-theme-v1');
      const layout=read('oriel-desk-layout-v1');
      if(theme==='light'||theme==='dark'){
        document.documentElement.setAttribute('data-theme',theme);
        const meta=document.querySelector('meta[name="theme-color"]');
        if(meta)meta.content=theme==='dark'?'#17191b':'#f5f5f2';
      }
      document.documentElement.setAttribute('data-palette','forest');
      if(layout==='list'||layout==='grid')document.documentElement.setAttribute('data-layout',layout);
    }finally{suppress=false}
  };
  const status=(message,tone)=>{
    const node=$('orielCloudStatus');
    if(node){node.textContent=message||'';node.dataset.tone=tone||'neutral'}
    // The line above is hidden in the header, so a failure is also said where people can see it, for long enough to read.
    const note=$('toast');
    if(tone==='error'&&message&&note){note.textContent=message;note.classList.add('show');clearTimeout(note._t);note._t=setTimeout(()=>note.classList.remove('show'),7000)}
  };
  const element=(tag,className,label)=>{
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(label!==undefined)node.textContent=label;
    return node;
  };
  const mount=()=>{
    let host=$('orielCloudAccount');
    if(!host){
      host=element('div','cloudAccount');
      host.id='orielCloudAccount';
      const actions=document.querySelector('#atlasHeaderTools .actions')||document.querySelector('.top .actions');
      if(actions)actions.prepend(host);
    }
    return host;
  };
  const renderAccount=()=>{
    const host=mount();
    if(!host)return;
    host.replaceChildren();
    const main=element('div','cloudAccountMain');
    if(!configured){
      const button=element('button','btn cloudAccountButton','Cloud accounts setup');
      button.type='button';button.disabled=true;
      main.append(button,element('span','cloudAccountHint','Cloud sync is being configured'));
    }else if(currentUser){
      const identity=element('span','cloudAccountIdentity',(currentUser.user_metadata&&currentUser.user_metadata.full_name)||currentUser.email||'Your account');
      identity.title=currentUser.email||'Signed-in account';
      const signout=element('button','btn cloudAccountButton','Sign out');
      signout.type='button';
      signout.addEventListener('click',async()=>{
        signout.disabled=true;
        status('Signing out…','pending');
        if(syncActive&&read(LOCAL_CHANGE)){
          const saved=await flush();
          if(saved===false){status('Your latest changes are not backed up yet. Sign-out paused to protect your work.','error');signout.disabled=false;return;}
        }else if(!syncActive&&read(LOCAL_CHANGE)&&!window.confirm('Some changes on this device are not saved to your account yet. Sign out and delete them from this device?')){
          status('','neutral');signout.disabled=false;return;
        }
        const result=await client.auth.signOut();
        if(result.error){status('Could not sign out: '+result.error.message,'error');signout.disabled=false;return;}
        // While the account is still loading nothing listens for the sign-out yet (initClient), so the next person at this
        // computer would see the data. Clear it here as well.
        if(!leaving){leaving=true;syncActive=false;currentUser=null;clearAccountCopy();window.location.reload();}
      });
      main.append(identity,signout);
    }else{
      const button=element('button','btn primary cloudAccountButton','Sign in to save');
      button.type='button';
      button.addEventListener('click',()=>showAuthModal());
      main.append(button);
    }
    const state=element('span','cloudAccountStatus');
    state.id='orielCloudStatus';
    state.setAttribute('role','status');
    state.setAttribute('aria-live','polite');
    main.append(state);
    host.append(main);
    if(!configured)status('Add the Supabase project URL and publishable key to activate accounts.','pending');
    else if(currentUser)status('Checking your saved workspace…','pending');
    else status('','neutral');
  };
  const redirectUrl=()=>/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
    ? window.location.origin+window.location.pathname
    : 'https://placementatlas.co.uk/';
  const showAuthModal=(mode='signin')=>{
    if(!configured)return;
    if(!client){
      // Visitors who have never signed in do not download the sign-in library at page load; fetch it on first use.
      status('Opening sign-in…','pending');
      ensureClient().then(ready=>{if(ready){status('','neutral');showAuthModal(mode);}})
        .catch(error=>status('Sign-in could not load. Check your connection and try again. '+(error&&error.message||''),'error'));
      return;
    }
    if(!window.PlacementAtlasPasswordAuth){
      status('Account sign-in is loading. Refresh the page and try again.','error');
      return;
    }
    return window.PlacementAtlasPasswordAuth.open({
      client,
      googleClientId:cfg.googleClientId,
      redirectUrl,
      initialMode:mode,
      initialEmail:currentUser?.email||''
    });
  };
  const chooseFirstImport=()=>new Promise(resolve=>{
    const overlay=element('div','cloudOverlay');
    overlay.innerHTML='<section class="cloudDialog" role="dialog" aria-modal="true" aria-labelledby="cloudFirstTitle"><div class="cloudEyebrow">FIRST SIGN-IN</div><h2 id="cloudFirstTitle">Import this browser’s saved choices?</h2><p class="cloudLead">We found existing Placement Desk preferences and decisions on this browser. Choose whether to save them to your new account or start with an empty personal workspace.</p><div class="cloudConflictChoices"><button type="button" class="btn primary" id="cloudStartEmpty">Start with an empty workspace</button><button type="button" class="btn" id="cloudImportLocal">Import my browser choices</button></div><p class="cloudPrivacy">Nothing will be taken from another signed-in account.</p></section>';
    document.body.append(overlay);
    overlay.querySelector('#cloudImportLocal').addEventListener('click',()=>{overlay.remove();resolve('local')});
    overlay.querySelector('#cloudStartEmpty').addEventListener('click',()=>{overlay.remove();resolve('empty')});
  });
  const chooseWorkspace=()=>{
    return new Promise(resolve=>{
      const overlay=element('div','cloudOverlay');
      overlay.innerHTML='<section class="cloudDialog" role="dialog" aria-modal="true" aria-labelledby="cloudConflictTitle"><div class="cloudEyebrow">WORKSPACE CHOICE</div><h2 id="cloudConflictTitle">Which saved version should we keep?</h2><p class="cloudLead">This browser already has applicant data, and this account also has a saved workspace. Choose one source. The other copy will be replaced, so export a backup first if you want to keep both.</p><div class="cloudConflictChoices"><button type="button" class="btn primary" id="cloudUseRemote">Use my cloud workspace</button><button type="button" class="btn" id="cloudUseLocal">Keep this browser’s workspace</button></div><p class="cloudPrivacy">Your workspace remains private to your account.</p></section>';
      document.body.append(overlay);
      overlay.querySelector('#cloudUseRemote').addEventListener('click',()=>{overlay.remove();resolve('cloud')});
      overlay.querySelector('#cloudUseLocal').addEventListener('click',()=>{overlay.remove();resolve('local')});
    });
  };
  const fetchWorkspace=async(userId)=>{
    const result=await client.from(TABLE).select('workspace,updated_at').eq('user_id',userId).maybeSingle();
    if(result.error)throw result.error;
    return result.data||null;
  };
  const writeWorkspace=async(user,reason)=>{
    if(leaving)throw new Error('Signed out.');
    const updatedAt=isoNow();
    const workspace={version:VERSION,updatedAt:updatedAt,storage:snapshot()};
    const result=await client.from(TABLE).upsert({user_id:user.id,workspace:workspace,updated_at:updatedAt},{onConflict:'user_id'}).select('updated_at').single();
    if(result.error)throw result.error;
    const confirmed=result.data&&result.data.updated_at?result.data.updated_at:updatedAt;
    setMarker(user.id,confirmed);
    status(reason||'Saved securely to your account.','success');
    return confirmed;
  };
  const prepareUser=async(user)=>{
    if(!user||!user.id||!client||user.id===bootUserId||user.id===preparingUserId)return;
    preparingUserId=user.id;
    currentUser=user;
    try{
    renderAccount();
    status('Checking your saved workspace…','pending');
    const row=await fetchWorkspace(user.id);
    if(leaving)return;
    if(!row){
      const owner=read(MARKER);
      if(owner&&owner!==user.id){
        // Never migrate another applicant's cached choices into a new account.
        applyWorkspace({version:VERSION,storage:{}},user.id,isoNow());
      }else if(meaningfulLocalData()){
        // Importing guest choices is opt-in: the primary action starts empty.
        const choice=await chooseFirstImport();
        if(choice==='empty')applyWorkspace({version:VERSION,storage:{}},user.id,isoNow());
      }else{
        // Remove neutral boot placeholders so every new account is truly empty.
        applyWorkspace({version:VERSION,storage:{}},user.id,isoNow());
      }
      await writeWorkspace(user,'Your new private workspace is ready.');
      bootUserId=user.id;
      document.dispatchEvent(new CustomEvent('placement:auth-changed'));
      // A sign-in may happen after Explore and Shortlist have already rendered.
      // The disk workspace alone cannot clear their old in-memory choices.
      if(syncActive){window.location.reload();return;}
      return;
    }
    const remoteWorkspace=row.workspace||{};
    const remoteAt=row.updated_at||remoteWorkspace.updatedAt||isoNow();
    const previousUser=read(MARKER)||'';
    const lastSync=parseTime(read(LAST_SYNC));
    const localChange=Number(read(LOCAL_CHANGE)||0);
    const remoteTime=parseTime(remoteAt);
    const localExists=meaningfulLocalData();
    let choice='cloud';
    if(previousUser===user.id){
      if(localChange>lastSync&&remoteTime>lastSync)choice=await chooseWorkspace();
      else if(localChange>lastSync)choice='local';
      else if(remoteTime>lastSync||!localExists)choice='cloud';
      else if(JSON.stringify(snapshot())!==JSON.stringify(remoteWorkspace.storage||{}))choice='local';
    }else if(previousUser&&previousUser!==user.id){
      // Do not offer to import another authenticated user's saved data.
      choice='cloud';
    }else if(localExists){
      choice=await chooseWorkspace();
    }
    if(choice==='cloud'){
      applyWorkspace(remoteWorkspace,user.id,remoteAt);
      status('Your cloud workspace is ready on this device.','success');
    }else{
      await writeWorkspace(user,'This browser’s workspace is now saved to your account.');
    }
    bootUserId=user.id;
    document.dispatchEvent(new CustomEvent('placement:auth-changed'));
    // An auth change can happen after the current app has already loaded its
    // old in-memory state. Reload only then, after hydration, to prevent a
    // stale shortlist or simulator from being written over the new account.
    if(syncActive){window.location.reload();return;}
    }catch(error){currentUser=null;syncActive=false;renderAccount();throw error;}
    finally{if(preparingUserId===user.id)preparingUserId='';}
  };
  const flush=async()=>{
    if(!syncActive||!currentUser||!client||conflictBlocked)return false;
    if(saving)return false;
    saving=true;
    status('Saving changes…','pending');
    try{
      const latest=await fetchWorkspace(currentUser.id);
      const lastSync=parseTime(read(LAST_SYNC));
      const localChange=Number(read(LOCAL_CHANGE)||0);
      const remoteTime=parseTime(latest&&latest.updated_at);
      if(latest&&localChange>lastSync&&remoteTime>lastSync){
        conflictBlocked=true;
        const choice=await chooseWorkspace();
        conflictBlocked=false;
        if(choice==='cloud'){
          applyWorkspace(latest.workspace,currentUser.id,latest.updated_at);
          status('The newer cloud workspace has been restored.','success');
          return true;
        }
      }
      await writeWorkspace(currentUser,'All changes saved to your account.');
      return true;
    }catch(error){
      status('Cloud save failed. Your browser copy is safe. '+(error.message||''),'error');
      return false;
    }finally{saving=false}
  };
  const scheduleSave=()=>{
    if(!syncActive||!currentUser||suppress)return;
    rawSet(LOCAL_CHANGE,String(Date.now()));
    if(saveTimer)clearTimeout(saveTimer);
    saveTimer=setTimeout(()=>{saveTimer=null;flush()},1100);
    status('Changes waiting to sync…','pending');
  };
  const activateSync=()=>{
    if(syncActive)return;
    syncActive=true;
    if(currentUser)flush();
  };

  if(nativeSet&&nativeRemove){
    Storage.prototype.setItem=function(key,value){
      const result=nativeSet.call(this,key,value);
      if(this===window.localStorage&&TRACKED.has(String(key))&&!suppress)scheduleSave();
      return result;
    };
    Storage.prototype.removeItem=function(key){
      const result=nativeRemove.call(this,key);
      if(this===window.localStorage&&TRACKED.has(String(key))&&!suppress)scheduleSave();
      return result;
    };
  }
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&syncActive&&currentUser){if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}flush();}});
  window.addEventListener('online',()=>{if(syncActive&&currentUser)flush()});

  // Explicit flush for operations that must survive an immediate page reload,
  // such as clearing the quiz. A normal debounced save can be cancelled by reload.
  const saveNow=async()=>{
    if(!currentUser)return true; // Visitors using only local storage.
    if(!client||conflictBlocked)return false;
    if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}
    syncActive=true;
    const until=Date.now()+12000;
    while(saving&&Date.now()<until){
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    if(saving)return false;
    return await flush();
  };
  window.OrielCloud={activateSync:activateSync,signIn:showAuthModal,getClient:()=>client,saveNow};
  // The Supabase library (~47 KB) is only needed at page load when this browser already has a session, holds a signed-in
  // workspace that must be checked, or is returning from a sign-in, magic-link, OAuth or password-recovery link.
  // Everyone else gets it on first click of "Sign in". Nothing about accounts changes once it is loaded.
  const SUPABASE_LIBRARY='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0';
  const projectRef=()=>{try{return new URL(cfg.url).hostname.split('.')[0]}catch{return ''}};
  const needsCloudAtLoad=()=>{
    if(read(MARKER))return true;
    try{
      const ref=projectRef();
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i)||'';
        if(/^sb-.+-auth-token/.test(key)&&(!ref||key.includes(ref)))return true;
      }
    }catch{return true;}
    const query=new URLSearchParams(window.location.search);
    if(['code','atlas_auth','error','error_code','error_description','token_hash'].some(name=>query.has(name)))return true;
    return /(^|[#&])(access_token|refresh_token|error|error_description|type)=/.test(window.location.hash);
  };
  let libraryPromise=null;
  const loadLibrary=()=>{
    if(window.supabase&&typeof window.supabase.createClient==='function')return Promise.resolve(true);
    if(!libraryPromise){
      libraryPromise=new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=SUPABASE_LIBRARY;script.crossOrigin='anonymous';script.async=true;
        script.onload=()=>resolve(true);
        script.onerror=()=>{libraryPromise=null;script.remove();reject(new Error('The cloud sign-in library could not load.'));};
        document.head.appendChild(script);
      });
    }
    return libraryPromise;
  };
  let clientPromise=null;
  const ensureClient=()=>{
    if(client)return Promise.resolve(true);
    if(!clientPromise)clientPromise=initClient().then(()=>true).catch(error=>{clientPromise=null;throw error;});
    return clientPromise;
  };
  const initClient=async()=>{
    await loadLibrary();
    if(!window.supabase||typeof window.supabase.createClient!=='function')throw new Error('The cloud sign-in library could not load.');
    client=window.supabase.createClient(cfg.url.trim().replace(/\/$/,''),cfg.publishableKey.trim(),{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'pkce'}});
    const result=await client.auth.getSession();
    if(result.error)throw result.error;
    if(result.data&&result.data.session){
      await prepareUser(result.data.session.user);
      // Recovery redirects may initialise a session before the auth listener
      // subscribes. The query flag preserves the password-update prompt.
      if(new URLSearchParams(window.location.search).get('atlas_auth')==='recovery'){
        setTimeout(()=>showAuthModal('recovery'),0);
      }
    }else{
      // If a session expired outside the normal sign-out path, never expose its
      // cached shortlist to the next unauthenticated visitor on this device.
      if(read(MARKER))clearAccountCopy();
      currentUser=null;renderAccount();
      status('','neutral');
    }
    // Subscribe only after the initial session has finished hydrating, so the
    // app never starts with a duplicate, still-pending cloud restore.
    client.auth.onAuthStateChange((event,session)=>{
      if(event==='PASSWORD_RECOVERY'){
        // Do not await Supabase calls inside its authentication callback.
        setTimeout(()=>{
          if(session?.user&&session.user.id!==bootUserId&&session.user.id!==preparingUserId){
            prepareUser(session.user).catch(error=>status('Could not load your saved workspace. '+(error.message||''),'error'));
          }
          showAuthModal('recovery');
        },0);
      }else if(event==='SIGNED_OUT'){
        const wasAuthenticated=!!currentUser;
        currentUser=null;syncActive=false;conflictBlocked=false;bootUserId='';
        if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}
        if(wasAuthenticated||read(MARKER)){
          // Clear visible account data on sign-out, to avoid exposing it to the
          // next applicant who uses this browser. The cloud copy is retained.
          leaving=true;clearAccountCopy();
          window.location.reload();
          return;
        }
        renderAccount();status('Signed out. Your private cloud workspace remains saved.','neutral');
      }else if(event==='USER_UPDATED'&&session?.user&&session.user.id===bootUserId){
        currentUser=session.user;renderAccount();document.dispatchEvent(new CustomEvent('placement:auth-changed'));
      }else if((event==='SIGNED_IN'||event==='USER_UPDATED')&&session&&session.user&&session.user.id!==bootUserId&&session.user.id!==preparingUserId){
        setTimeout(()=>prepareUser(session.user).then(()=>{if(syncActive)flush()}).catch(error=>status('Could not load your cloud workspace. '+(error.message||''),'error')),0);
      }
    });
    return result.data&&result.data.session||null;
  };
  window.OrielCloudReady=(async()=>{
    renderAccount();
    if(!configured){bootstrappingDone();return null;}
    if(!needsCloudAtLoad()){
      // Signed-out visitor: start immediately with the local workspace, exactly as after a signed-out getSession().
      currentUser=null;renderAccount();status('','neutral');
      bootstrappingDone();return null;
    }
    let session=null;
    try{
      await loadLibrary();
    }catch{
      status('The cloud sign-in library could not load. Refresh to retry.','error');
      bootstrappingDone();return null;
    }
    clientPromise=initClient();
    session=await clientPromise;
    bootstrappingDone();
    return session;
  })().catch(error=>{
    clientPromise=null;
    renderAccount();
    status('Cloud accounts could not initialise. Your local workspace is still available. '+(error.message||''),'error');
    bootstrappingDone();
    return null;
  });
  function bootstrappingDone(){window.__orielCloudBootstrapped=true;}
  // Minimal shared account bridge for the Profile view. The original
  // sign-out button remains responsible for verifying pending cloud changes.
  window.PlacementAtlasAccount={
    getUser:()=>currentUser,
    getClient:()=>client,
    openSignIn:(mode='signin')=>{if(configured)showAuthModal(mode);},
    signOut:()=>{
      const button=[...document.querySelectorAll('#orielCloudAccount button')].find(b=>b.textContent.trim()==='Sign out');
      if(button)button.click();
    }
  };
})();
