'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.resolve(__dirname,'..');
const appSource=fs.readFileSync(path.join(root,'app-base.js'),'utf8');
const start=appSource.indexOf('function parseCSV(');
const end=appSource.indexOf('\nfunction normSetting(',start);
assert(start>=0&&end>start,'CSV parser must remain available in app-base.js');
const parseCSV=vm.runInNewContext(appSource.slice(start,end)+'\nparseCSV');
const titles=require('../programme-title-format.js');
const comparable=csv=>JSON.parse(JSON.stringify(parseCSV(csv)));

test('parses commas, multiline descriptions, escaped quotes and a BOM',()=>{
  assert.deepEqual(comparable('\uFEFFEmployer Name,Programme Description\r\n"Example, Trust","First line\nSecond ""quoted"" line"\r\n'),[
    ['Employer Name','Programme Description'],
    ['Example, Trust','First line\nSecond "quoted" line']
  ]);
});
test('ignores empty rows but keeps meaningful blank cells',()=>{
  assert.deepEqual(comparable('\n,,\r\nA,B,C\n1,,3\n'),[['A','B','C'],['1','','3']]);
});
test('rejects truncated quoted fields instead of misreading programmes',()=>{
  assert.throws(()=>parseCSV('Employer,Description\nTrust,"unfinished'),/closing quote/);
});
test('owner-supplied Oriel export contains 4,064 unique programmes across 12 regions',()=>{
  const raw=Array.from({length:5},(_,i)=>fs.readFileSync(path.join(root,'data',`oriel-2026.part-${String(i+1).padStart(2,'0')}.txt`),'utf8')).join('');
  const [header,...rows]=parseCSV(raw);
  const byName=col=>header.indexOf(col);
  for(const name of ['Preference','Employer Name','Programme Title','Region','Current Assigned Rank','Tags']){
    assert.notEqual(byName(name),-1,`missing required column: ${name}`);
  }
  assert.equal(rows.length,4064);
  const ids=rows.map(row=>row[byName('Preference')]);
  assert.equal(new Set(ids).size,4064);
  assert.equal(new Set(rows.map(row=>row[byName('Region')])).size,12);
  assert(rows.every(row=>(row[byName('Current Assigned Rank')]||'0').trim()==='0'));
  assert(rows.every(row=>!String(row[byName('Tags')]||'').trim()));
});

test('shared titles repair joined names without corrupting genuine brands, initials or postcodes',()=>{
  const fixtures=[
    ['WexhamParkHospital/Slough/SL24HL','Wexham Park Hospital'],
    ['WEXHAMPARKHOSPITAL','Wexham Park Hospital'],
    ['PARKHOSPITAL','Park Hospital'],
    ['Wexham PARK HOSPITAL','Wexham Park Hospital'],
    ['HerschelMedicalCentre','Herschel Medical Centre'],
    ["King'sCollegeHospital","King's College Hospital"],
    ['OxfordUniversityHospitalsNHSFT','Oxford University Hospitals NHS FT'],
    ['GloucestershireHealthandCareNHSFoundationTrust','Gloucestershire Health and Care NHS Foundation Trust'],
    ['EastNorthantsPCNGPs','East Northants PCN GPs'],
    ['Chelsea&Westminster Hospital + South Southwark PCN(Elm Lodge Practice)','Chelsea & Westminster Hospital + South Southwark PCN (Elm Lodge Practice)'],
    ['ABBEY PHARMACY+ST.GEORGES HOSPITAL/TOOTING/SW191DQ+SW170QT','Abbey Pharmacy + St. Georges Hospital'],
    ['AstraZeneca + Wythenshawe Hospital','AstraZeneca + Wythenshawe Hospital'],
    ['GlaxoSmithKline + McParland Pharmacy','GlaxoSmithKline + McParland Pharmacy'],
    ['PillBox Chemists Ltd','PillBox Chemists Ltd']
  ];
  for(const [raw,expected] of fixtures){
    const p=Object.freeze({title:raw,id:'example',postcodes:Object.freeze(['SL24HL'])});
    assert.equal(titles.display(p),expected,raw);
    assert.equal(p.title,raw);
    assert.equal(titles.spacing(titles.full(p)),titles.full(p),'formatting must be idempotent');
  }
  const wexham={title:'WexhamParkHospital/Slough/SL24HL',id:'7070'};
  assert.equal(titles.full(wexham),'Wexham Park Hospital / Slough / SL2 4HL');
  assert(titles.search(wexham).includes('WexhamParkHospital'));
  assert(titles.search(wexham).includes('Wexham Park Hospital'));
  assert.equal(titles.clean('Day Lewis / Brixton Road / SW9 6AG'),'Day Lewis / Brixton Road');
});
test('all 4,064 catalogue titles render cleanly while original names stay unchanged',()=>{
  const raw=Array.from({length:5},(_,i)=>fs.readFileSync(path.join(root,'data','oriel-2026.part-0'+(i+1)+'.txt'),'utf8')).join('');
  const [header,...rows]=parseCSV(raw);
  const col=name=>header.indexOf(name);
  const approvedJoinedNames=new Set(['AstraZeneca','GlaxoSmithKline','PillBox','AsvaCare','CareFirst','CuraPharm','iCare','KeyHealth','MyChemist24','PharmaDerma','TrustMed','UniPharm','WellBN','AllCare','BridgeView','HealthHub','McCanns','McDonnell’s','McKeevers','McParland','McQueen’s']);
  let wexham=0;
  for(const row of rows){
    const p=Object.freeze({title:row[col('Programme Title')],employer:row[col('Employer Name')],region:row[col('Region')],area:row[col('Area(Sector)')]});
    const original=p.title,full=titles.full(p),display=titles.display(p);
    assert(display,'empty display title');
    assert.equal(titles.spacing(full),full,'unstable full title: '+original);
    assert.equal(p.title,original);
    if(original.includes('WexhamParkHospital')){
      assert(display.includes('Wexham Park Hospital'));
      wexham++;
    }
    for(const word of display.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)||[]){
      if(/[a-z][A-Z]|[A-Z]{2}[A-Z][a-z]/.test(word))assert(approvedJoinedNames.has(word),'unreviewed joined name: '+word+' / '+original);
    }
  }
  assert.equal(wexham,4);
});
test('all title-bearing workspaces use the shared formatting API',()=>{
  const read=name=>fs.readFileSync(path.join(root,name),'utf8');
  const html=read('index.html'),sw=read('sw.js');
  assert(html.indexOf('programme-title-format.js?v=')<html.indexOf('app.js?v='));
  assert.match(sw,/programme-title-format\.js\?v=/);
  for(const name of ['app-base.js','app-product.js','workspace-ux.js','sector-map.js','theme-outcome.js','location-blacklist.js'])
    assert.match(read(name),/AtlasProgrammeTitles\.display\(/,name);
  for(const name of ['tinder-mode.js','simulator.js','programme-preview.js','learning-library.js'])
    assert.match(read(name),/AtlasPrototypeCleanTitle/,name);
  assert.match(read('shortlist-refinement.js'),/AtlasProgrammeTitles\.spacing/);
});
