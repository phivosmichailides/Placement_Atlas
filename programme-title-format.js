'use strict';
/* Presentation-only programme names. Never mutate the imported Oriel record,
   identifiers, scoring input, postcodes, ranking or CSV export. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else{
    root.AtlasProgrammeTitles=api;
    // Compatibility for every existing title consumer, including lazy views.
    root.AtlasPrototypeFormatTitleSpacing=api.spacing;
    root.AtlasPrototypeCleanTitle=api.clean;
  }
})(typeof window!=='undefined'?window:globalThis,function(){
  const cache=new WeakMap();
  const brands=new Map([
    'AstraZeneca','GlaxoSmithKline','PillBox','AsvaCare','CareFirst','CuraPharm',
    'iCare','KeyHealth','MyChemist24','PharmaDerma','TrustMed','UniPharm','WellBN',
    'AllCare','BridgeView','HealthHub'
  ].map(name=>[name.toLowerCase(),name]));
  // Reviewed exceptions from the 4,064-record source catalogue. These retain
  // commercial spellings or restore boundaries a camel-case rule cannot infer.
  const corrections=new Map(Object.entries({
    "countessofchesterhospital":"Countess of Chester Hospital",
    "gloucestershirehealthandcarenhsfoundationtrust":"Gloucestershire Health and Care NHS Foundation Trust",
    "warringtonandhaltonhospitalsnhstrust":"Warrington and Halton Hospitals NHS Trust",
    "wrightingtonwiganandleighnhsfoundationtrust":"Wrightington Wigan and Leigh NHS Foundation Trust",
    "weymouthandportland":"Weymouth and Portland",
    "royalshrewsburyhospital":"Royal Shrewsbury Hospital",
    "eastnorthantspcngps":"East Northants PCN GPs",
    "wexhamparkhospital":"Wexham Park Hospital",
    "frimleyparkhospital":"Frimley Park Hospital",
    "hindhead":"Hindhead",
    "uhsussex":"UH Sussex",
    "msenhsft":"MSE NHS FT",
    "nhsft":"NHS FT",
    "nhst":"NHS Trust",
    "shiptonuwychwood":"Shipton U Wychwood"
  }));
  const acronyms=new Set(['NHS','FT','NHSFT','NHST','PCN','GP','GPS','UCLH','UCL','GSTT','GSK','BHRUT','CNWL','HCL','QMC','PRH','QE','NHSBT','SWV','UK','UH','UHFT','MSN','SHS','MSE','MCR','NW','NE','SW','SE','ABP','CE','TA','LPC','NPA','NIHR','ICB','ICS','A&E','BME','LTD','LLP','PLC']);
  const smallWords=new Set(['and','of','the','for','at','in','on','upon','to','with','a','an']);
  const words=/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
  const postcodePattern=String.raw`(?:GIR\s?0AA|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})`;
  const postcode=new RegExp('\\b'+postcodePattern+'\\b','gi');
  const postcodeList=new RegExp('^\\s*'+postcodePattern+'(?:\\s*[+,;]\\s*'+postcodePattern+')*\\s*$','i');
  const normalisePostcode=value=>value.toUpperCase().replace(/\s+/g,'').replace(/(.{3})$/,' $1');
  function capsWord(word,initial){
    const upper=word.toUpperCase();
    if(upper==='LTD')return 'Ltd';
    if(upper==='PLC')return 'plc';
    if(upper==='GPS')return 'GPs';
    if(upper==='ST')return 'St';
    if(upper==='DR')return 'Dr';
    if(word.length>1&&smallWords.has(word.toLowerCase()))return initial?word[0].toUpperCase()+word.slice(1).toLowerCase():word.toLowerCase();
    if(acronyms.has(upper)||/^[A-Z]{1,2}$/.test(word))return upper;
    return word.toLowerCase().replace(/^[\p{N}]*\p{L}/u,c=>c.toUpperCase())
      .replace(/['’]S$/,'’s')
      .replace(/^\w+$/u,c=>!initial&&smallWords.has(c.toLowerCase())?c.toLowerCase():c);
  }
  // Split only reliable boundaries. An all-capital compound has no casing
  // signal, so recognise a conservative tail vocabulary rather than guessing
  // arbitrary syllables inside legitimate organisation or place names.
  function capsCompound(token){
    if(!/^[A-Z]{8,}$/.test(token)||acronyms.has(token))return token;
    const tails=['FOUNDATIONTRUST','MEDICALCENTRE','MEDICALPRACTICE','HEALTHCENTRE','GENERALPRACTICE','PRIMARYCARE','HOSPITALS','HOSPITAL','PHARMACIES','PHARMACY','CHEMISTS','CHEMIST','SURGERY','PRACTICE','CENTRE','FOUNDATION','TRUST','PARK','STREET','ROAD','LANE'];
    const tail=tails.find(s=>token.endsWith(s)&&token.length>s.length+2);
    if(!tail)return token;
    const known=corrections.get(token.toLowerCase());
    if(known)return known;
    const suffix={FOUNDATIONTRUST:'FOUNDATION TRUST',MEDICALCENTRE:'MEDICAL CENTRE',MEDICALPRACTICE:'MEDICAL PRACTICE',HEALTHCENTRE:'HEALTH CENTRE',GENERALPRACTICE:'GENERAL PRACTICE',PRIMARYCARE:'PRIMARY CARE'}[tail]||tail;
    return capsCompound(token.slice(0,-tail.length))+' '+suffix;
  }
  function tokenSpacing(token,allCaps,initial){
    const key=token.toLowerCase();
    if(brands.has(key))return brands.get(key);
    if(corrections.has(key))return corrections.get(key);
    if(/^M(?:c|ac)[A-Z]/.test(token)||/^(?:GPs|MPs|PhD|e.g|i.e)$/.test(token))return token;
    // An apostrophe is part of a word; King'sCollege -> King's College,
    // while a surname such as McDonnell's stays intact.
    const separated=token.replace(/([A-Z])([A-Z][a-z])/g,'$1 $2').replace(/([\p{Ll}])([\p{Lu}])/gu,'$1 $2');
    if(separated!==token)return separated.split(' ').map((part,i)=>{
      const corrected=corrections.get(part.toLowerCase());
      return corrected||part;
    }).join(' ');
    const compound=capsCompound(token);
    if(compound!==token)return compound.split(' ').map((part,i)=>capsWord(part,initial&&i===0)).join(' ');
    if(allCaps&&/[A-Z]/.test(token)&&token===token.toUpperCase())return capsWord(token,initial);
    if(/^(HOSPITALS?|PHARMACY|PRACTICE|SURGERY|MEDICAL|CENTRE|CHEMISTS?|FOUNDATION|TRUST|STREET|ROAD|LANE|PARK|HEALTH|CARE|LTD)$/.test(token))return capsWord(token,initial);
    return token;
  }
  function spacing(title){
    const raw=String(title||'').normalize('NFC').replace(/[\u00a0\u2007\u202f]/g,' ').replace(/\s+/g,' ').trim();
    if(!raw)return '';
    // Keep postcode and trading-as notation intact while adjusting other words.
    const parts=raw.split('/').map(part=>{
      const allCaps=/[A-Z]/.test(part)&&part===part.toUpperCase();
      let cursor=0,output='',first=true;
      postcode.lastIndex=0;
      for(const match of part.matchAll(postcode)){
        const before=part.slice(cursor,match.index);
        output+=before.replace(words,token=>{const result=tokenSpacing(token,allCaps,first);first=false;return result;});
        output+=normalisePostcode(match[0]);cursor=match.index+match[0].length;first=false;
      }
      output+=part.slice(cursor).replace(words,token=>{const result=tokenSpacing(token,allCaps,first);first=false;return result;});
      return output.trim();
    });
    return parts.join(' / ')
      .replace(/\bT\s*\/\s*A\b/gi,'T/A')
      .replace(/\s*&\s*/g,' & ').replace(/\s*\+\s*/g,' + ')
      .replace(/([\p{L}\p{N}])\(/gu,'$1 (').replace(/\)(?=[\p{L}\p{N}])/gu,') ')
      .replace(/\(\s+/g,'(').replace(/\s+\)/g,')')
      .replace(/\bSt\.(?=[A-Za-z])/g,'St. ')
      .replace(/\s+,/g,',').replace(/,(?=\S)/g,', ')
      .replace(/\s*([–—])\s*/g,' $1 ')
      .replace(/\bHosp\.?(?=\s|$|[+&,)/-])/gi,'Hospital')
      .replace(/\bMed\.?(?=\s|$|[+&,)/-])/gi,'Medical')
      .replace(/\bGen\s*Prac\.?(?=\s|$|[+&,)/-])/gi,'General Practice')
      .replace(/\bPrac\.?(?=\s|$|[+&,)/-])/gi,'Practice')
      .replace(/\bSurg\.?(?=\s|$|[+&,)/-])/gi,'Surgery')
      .replace(/\b(?:Pharm\.?|P['’]cy)(?=\s|$|[+&,)/-])/gi,'Pharmacy')
      .replace(/\bGrp\.?(?=\s|$|[+&,)/-])/gi,'Group')
      .replace(/\b(NHS(?: FT| Trust)?|Hospital|Pharmacy|Practice|Surgery|Centre|Trust|Ltd)\s*-\s*(?=[A-Z])/g,'$1 – ')
      .replace(/\s{2,}/g,' ').trim();
  }
  function clean(title,programme={}){
    const raw=spacing(title);let value=raw;
    const parts=value.split(/\s+\/\s+/).map(x=>x.trim()).filter(Boolean);
    if(parts.length>1){
      const last=parts[parts.length-1];
      if(postcodeList.test(last)){
        parts.pop();
        const place=parts[parts.length-1]||'';
        // Do not discard a named training site just because the source uses a
        // slash. Keep the existing concise locality-suffix handling.
        if(parts.length>1&&place.length<60&&!/[+()]/.test(place)&&
          !/\b(?:hospital|hosp|practice|pharmacy|medical|med|surgery|nhs|trust|pcn|clinic|health|gp|road|street|lane|avenue|centre|center|way|drive)\b/i.test(place))parts.pop();
      }else{
        const region=String(programme.region||'').toLowerCase();
        const area=String(programme.area||'').toLowerCase();
        if(last.toLowerCase()===region||last.toLowerCase()===area)parts.pop();
      }
      value=parts.join(' / ');
    }
    value=value.replace(/(?:\s*[,;|–—-]\s*)[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}(?:\s*[+,;]\s*[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})*\s*$/i,'');
    return value.trim().replace(/[+/,\s-]+$/,'')||raw||'Programme';
  }
  function byProgramme(p){
    const raw=String(p?.title||p?.employer||'Programme');
    if(!p||typeof p!=='object')return {raw,full:spacing(raw),display:clean(raw)};
    const key=raw+'\0'+String(p.area||'')+'\0'+String(p.region||'');
    const existing=cache.get(p);
    if(existing?.key===key)return existing;
    const full=spacing(raw),display=clean(raw,p);
    const result={key,raw,full,display,search:raw+' '+full+' '+display};
    cache.set(p,result);return result;
  }
  return Object.freeze({
    spacing,clean,display:p=>byProgramme(p).display,full:p=>byProgramme(p).full,
    search:p=>byProgramme(p).search||byProgramme(p).raw
  });
});
