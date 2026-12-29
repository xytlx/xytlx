'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const file=(name)=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('language packs have identical keys and substitution fields',()=>{
  const messages=JSON.parse(file('src/messages.json'));
  assert.deepEqual(Object.keys(messages),['en','zh-CN']);
  assert.deepEqual(Object.keys(messages.en).sort(),Object.keys(messages['zh-CN']).sort());
  for(const [key,value] of Object.entries(messages.en)){
    const zh=messages['zh-CN'][key];
    assert.ok(zh.trim() && value.trim());
    assert.deepEqual(zh.match(/\{\w+\}/g)?.sort(),value.match(/\{\w+\}/g)?.sort());
  }
});
test('activation is explicit, view has no network, rich text or persistence sink',()=>{
  const p=JSON.parse(file('package.json'));
  assert.equal(p.contributes.commands.length,1);
  assert.ok(!p.dependencies && !p.activationEvents?.includes('*'));
  const src=file(p.main);
  assert.match(src,/default-src 'none'/);
  assert.match(src,/undoStopBefore: true, undoStopAfter: true/);
  assert.doesNotMatch(src+file('media/panel.js'),/innerHTML|fetch\(|\.setState\(|\.save\(|writeFile|setKeysForSync/);
});
