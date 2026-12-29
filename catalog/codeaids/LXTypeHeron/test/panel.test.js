'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('desktop package disables untrusted or virtual workspaces and has both complete locales', () => {
  const manifest = require('../package.json');
  assert.equal(manifest.capabilities.untrustedWorkspaces.supported, false);
  assert.equal(manifest.capabilities.virtualWorkspaces, false);
  assert.equal(manifest.version, '0.1.0');
  const texts = require('../media/messages.json');
  assert.deepEqual(Object.keys(texts), ['en','zh-CN']);
  assert.deepEqual(Object.keys(texts.en).sort(),Object.keys(texts['zh-CN']).sort());
  const ui = fs.readFileSync(path.join(__dirname,'../media/view.js'),'utf8');
  for (const m of ui.matchAll(/\bt\.([a-zA-Z]+)/g)) {
    for (const lang of Object.values(texts)) assert.ok(lang[m[1]], m[1]);
  }
  assert.doesNotMatch(ui, /innerHTML|insertAdjacentHTML|document\.write/);
});

test('sensitive operations require a complete fresh snapshot and valid local baseline', () => {
  const { usable, isBaseline } = require('../src/baseline');
  assert.equal(usable({ result: {complete:true} }), true);
  for (const state of [{}, {result:{complete:false}}, ...['stale','busy'].map(k => ({[k]:true,result:{complete:true}}))]) {
    assert.equal(usable(state), false);
  }
  for (const bad of [{}, {version:1,at:123,items:[null]}, {version:1,at:3,items:[{id:'x'}]}]) {
    assert.equal(isBaseline(bad), false);
  }
});
