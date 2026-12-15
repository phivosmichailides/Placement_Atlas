'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const i18n=read('atlas-i18n.js');
const pickerCss=read('atlas-i18n.css');
const mobileCss=read('swipe-mobile-viewport.css');
const swipe=read('tinder-mode.js');
const html=read('index.html');
const sw=read('sw.js');

test('28 ordered language options have country flags and English as default',()=>{
  const choices=[...i18n.matchAll(/^\s*\['([^']+)',\s*'([^']+)'\],?$/gm)]
    .filter(match=>match.index<i18n.indexOf('const DICTIONARIES'));
  const codes=choices.map(m=>m[1]);
  assert.equal(codes.length,28,'the language list should include 28 options');
  assert.deepEqual(codes.slice(0,13),['en','el','fr','es','it','nl','de','zh-CN','yue-HK','ja','ko','hi','ar'],'honour the requested menu order');
  assert.equal(codes[0],'en','English is the default');
  for(const code of ['el','ar','ur','zh-CN','yue-HK','ja','ko','zh-TW','pa','bn','hi','gu','ta','pl','ro','es','fr','pt','it','de','nl','fa','tr','ps','ckb','so','uk']){
    assert.ok(codes.includes(code),'missing language '+code);
  }
  for(const m of choices){
    assert.match(m[2],/^\p{Regional_Indicator}{2} /u,'missing country emoji before '+m[1]);
  }
  assert.match(i18n,/localStorage\.getItem\('placement-atlas-language-v1'\)\|\|'en'/);
  assert.match(i18n,/function applyLanguage\(language\)/);
  assert.match(i18n,/document\.documentElement\.lang = activeLanguage/);
});

test('rounded language menu supports keyboard, selected state, persistent choice',()=>{
  for(const string of [
    'atlasLanguageMenu','atlasLanguageTrigger','aria-haspopup','menuitemradio',
    'aria-checked','ArrowDown','ArrowUp','Escape','Tab','Home','End',
    "localStorage.setItem('placement-atlas-language-v1',code)",
    'header.append(picker)','document.body.append(popup)'
  ])assert.ok(i18n.includes(string),'missing language control behavior: '+string);
  assert.match(pickerCss,/\.atlasLanguageMenu\s*\{[^}]*border-radius:18px/s);
  assert.match(pickerCss,/\.atlasLanguageOption\s*\{[^}]*min-height:44px/s);
  assert.match(pickerCss,/\.atlasLanguageMenu\[hidden\]\{display:none!important\}/);
  assert.match(pickerCss,/@media\(max-width:650px\)/);
  assert.match(i18n,/if\(utility\)utility\.append\(picker\)/,'Language control should share the profile/theme row');
  assert.doesNotMatch(pickerCss,/position:absolute;top:8px/,'The selector must not overlay profile controls');
});

test('official programme names, salary values and map text are not machine translated',()=>{
  for(const selector of [
    "'.placementTop h3'","'.placementTop .employer'","'.tdProgrammeName'",
    "'.tdEmployer'","'.tdLocationText'","'#placementMap'"
  ])assert.ok(i18n.includes(selector),'missing protected selector '+selector);
  assert.match(i18n,/const rtl = \['ar','ur','fa','ps','ckb'\]/);
  assert.match(i18n,/OFFICIAL_TERMS/);
  assert.match(i18n,/OFFICIAL_TERMS\.has\(key\)/);
  assert.match(i18n,/Oriel/);
});

test('mobile Swipe Mode uses viewport-bound card, scrollable details and stable buttons',()=>{
  assert.match(mobileCss,/@media \(max-width: 690px\) and \(pointer: coarse\)/);
  assert.match(mobileCss,/100dvh/);
  assert.match(mobileCss,/env\(safe-area-inset-bottom/);
  assert.match(mobileCss,/\.tdCardSlot > \.tdSwipeCard:not\(\.tdNextCard\)/);
  assert.match(mobileCss,/overflow-y: auto/);
  assert.match(mobileCss,/touch-action: pan-y/);
  assert.match(mobileCss,/\.tdActions\s*\{[^}]*position:sticky/s);
  assert.match(mobileCss,/#tinderMode \.tdSwipeBadge\{display:none\}/);
  assert.match(mobileCss,/\.tdSwipeBadge\.tdSwipeBadgeShow/);
});

test('Like, Like No and Super Like feedback stays anchored above scrollable card',()=>{
  assert.match(swipe,/id="tinderSwipeBadge"/);
  assert.match(swipe,/const feedbackBadge=kind=>/);
  assert.match(swipe,/feedbackBadge\(status\)/);
  assert.match(swipe,/feedbackBadge\(dx< -50\?'no':dx>50\?'yes':''\)/);
  assert.match(swipe,/cardSlot\.replaceChildren\(\);\s*feedbackBadge\(''\)/);
  for(const name of ['tinderUndo','tinderNo','tinderYes','tinderSuper']) {
    assert.ok(swipe.includes('id="'+name+'"'),'missing decision action '+name);
  }
});

test('upward card gestures trigger the full-screen Super Like celebration',()=>{
  assert.match(swipe,/deltaY< -95/);
  assert.ok(swipe.includes("feedbackBadge(dy< -50?'love':'')"));
  assert.match(swipe,/tdDragSuper/);
  assert.match(swipe,/tdSuperCelebration/);
  assert.match(swipe,/const EXIT_MS=640/);
});

test('updated assets load in the website and offline application',()=>{
  for(const asset of [
    "atlas-i18n.js?v=20261210guidance1",
    "atlas-i18n-east-asia.js?v=20261121eastasia1",
    "atlas-i18n-parity.js?v=20261124qa1",
    "atlas-i18n-quiz.js?v=20261121quiz1",
    "atlas-i18n.css?v=20261121el7",
    "swipe-mobile-viewport.css?v=20261121mobile2",
    "swipe-mobile-workspace.css?v=20261214swipeclean1",
    "swipe-mobile-navigation.js?v=20261214swipeclean1",
    "atlas-lazy-swipe.js?v=20261214swipeclean1"
]) {
    assert.ok(html.includes(asset),'homepage is missing '+asset);
    assert.ok(sw.includes(asset),'offline cache is missing '+asset);
  }
});

test('phone Swipe Mode is a full-screen app screen with Undo, Redo and counts under the game',()=>{
  const gameCss=read('swipe-mobile-workspace.css');
  const appJs=read('swipe-mobile-navigation.js');
  for(const selector of ['tdMobileControlRow','tdMobileHistory','tdMobileUndo','tdMobileRedo','tdFloatingDecisions']){
    assert.ok(gameCss.includes(selector)||swipe.includes(selector),'missing mobile control '+selector);
  }
  // The row is mounted after the action legend (under the buttons), never before the board.
  assert.match(swipe,/legend\.after\(controls\)/);
  assert.doesNotMatch(swipe,/board\?\.before\(controls\)/);
  assert.match(swipe,/const redo=\(\)=>/);
  assert.match(swipe,/mountMobileHistory\(\)/);
  // Full-screen: fixed panel, locked page, header and footer hidden, notes in the ⓘ sheet.
  assert.match(gameCss,/html\.tdAppMode,html\.tdAppMode body\{overflow:hidden!important/);
  assert.match(gameCss,/#tinderMode\.active\{\s*position:fixed!important;inset:0!important/);
  assert.match(gameCss,/header\.top\.atlasStickyHeader\{display:none!important\}/);
  assert.match(gameCss,/footer\.atlasFooter\{display:none!important\}/);
  assert.match(gameCss,/#tinderUndo\{display:none!important\}/);
  assert.match(gameCss,/safe-area-inset-bottom/);
  assert.match(appJs,/classList\.toggle\('tdAppMode'/);
  assert.match(appJs,/tdAppMenu/);
  assert.match(appJs,/tdInfoSheet/);
  assert.match(appJs,/desk:after-navigation/);
});


test('every supported language has compact code and both title-toggle states',()=>{
  const vm=require('node:vm');
  const choices=[...i18n.matchAll(/^\s*\['([^']+)',\s*'([^']+)'\],?$/gm)].filter(match=>match.index<i18n.indexOf('const DICTIONARIES')).map(match=>match[1]);
  const codes=vm.runInNewContext('('+i18n.match(/const LANGUAGE_CODES=(\{[^;]+\});/s)[1]+')');
  const labels=vm.runInNewContext('('+i18n.match(/const TITLE_TOGGLE_LABELS=\s*(\{[\s\S]*?\n  \});/)[1]+')');
  for(const code of choices){
    assert.ok(codes[code]&&Array.from(codes[code]).length<=3,'Missing compact abbreviation: '+code);
    if(code!=='en')assert.ok(labels[code]?.length===4&&labels[code].every(label=>label&&label!=='Less'&&label!=='Full name'),'Missing localized title-toggle wording: '+code);
  }
  assert.equal(codes.el,'ελ');assert.equal(codes.ko,'한');assert.equal(codes.ja,'日');assert.equal(codes['zh-CN'],'中');
  assert.match(i18n,/atlasLanguageCurrentCode/);
  assert.doesNotMatch(i18n,/class="atlasLanguageCurrentFlag"/);
});
