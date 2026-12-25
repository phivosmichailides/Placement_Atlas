'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('a university that is not on the list can be saved, and nonsense cannot',()=>{
  const source=read('member-profile.js').match(/const acceptableOtherUniversity=(value=>\{[\s\S]*?\n \});/);
  assert.ok(source,'the check is still in member-profile.js');
  const accepts=eval(source[1]);
  for(const name of ['University of Malta','Trinity College Dublin','Université de Genève','Εθνικό Πανεπιστήμιο Αθηνών','St. John’s University (NY)'])assert.equal(accepts(name),true,name);
  for(const name of ['','ab','test','www.example.com','a@b.com','aaaaaaaaaa','https://x.org','123 456'])assert.equal(accepts(name),false,name);
});

test('the footer link opens the offer tracker, not a button that no longer exists',()=>{
  assert.match(read('index.html'),/data-atlas-footer-action="offers"/);
  assert.match(read('atlas-navigation.js'),/"offers"[\s\S]{0,200}atlas:open-offer/);
  assert.match(read('offer-journey.js'),/addEventListener\('atlas:open-offer'/);
  assert.doesNotMatch(read('atlas-navigation.js'),/atlasOfferSimButton/);
});
