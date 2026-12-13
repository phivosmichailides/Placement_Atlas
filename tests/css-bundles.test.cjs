'use strict';
// Render-blocking CSS ships as a few bundles (see scripts/build_css_bundles.py).
// This fails if a source stylesheet changed without rebuilding the bundles.
const test=require('node:test');const assert=require('node:assert');
const {execFileSync}=require('node:child_process');const path=require('node:path');const fs=require('node:fs');
const root=path.join(__dirname,'..');
test('CSS bundles are rebuilt from their sources',()=>{
  execFileSync('python3',[path.join(root,'scripts/build_css_bundles.py'),'--check'],{stdio:'pipe'});
});
test('index.html has no more than a handful of blocking stylesheets',()=>{
  const head=fs.readFileSync(path.join(root,'index.html'),'utf8').split('</head>')[0];
  const blocking=[...head.matchAll(/<link rel="stylesheet"(?![^>]*media="print")[^>]*>/g)];
  assert.ok(blocking.length<=12,`${blocking.length} blocking stylesheets`);
});
test('app scripts at the end of the page are deferred',()=>{
  const body=fs.readFileSync(path.join(root,'index.html'),'utf8').split('</head>')[1];
  const sync=[...body.matchAll(/<script src="[^"]+"(?![^>]*\b(?:defer|async)\b)[^>]*>/g)].map(m=>m[0]);
  assert.deepStrictEqual(sync,[]);
});
