'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = name => path.join(__dirname, '..', name);
const api = fs.existsSync(file('extension/core.js')) ? require(file('extension/core.js')) : {};
function fixture() {
  const tabs = new Map(), writes = [];
  function add(id, muted = false, extensionId, audible = true) {
    tabs.set(id,{id,windowId:id%2,index:id,audible,mutedInfo:{muted,reason:extensionId?'extension':'user',extensionId}});
  }
  add(1); add(2); add(3,true); add(4,true,'them'); add(5,true,'us',false); add(6,false,null,false);
  const get = async id => {if (!tabs.has(id)) throw Error('gone');return structuredClone(tabs.get(id))};
  const port = {get, async update(id,{muted}) {
    writes.push([id,muted]); add(id,muted,'us'); return get(id);
  }};
  return {tabs,port,writes,add,rows:structuredClone([...tabs.values()])};
}
test('only active sound and our recoverable tabs, no silent bystanders',()=>{
  const {rows}=fixture();
  assert.deepEqual(rows.filter(t=>api.visible?.(t,'us')).map(t=>t.id),[1,2,3,4,5]);
});
test('mute rechecks selection and skips closed, pre-muted and silent tabs',async()=>{
  const {rows,tabs,port,writes}=fixture();tabs.delete(2);
  await api.change?.(port,'us',rows,'mute',[1,2,3,4,5,6]);
  assert.deepEqual(writes,[[1,true]]);
});
test('restore ignores external mute, even if changed after snapshot',async()=>{
  const {rows,add,port,writes}=fixture();
  await api.change?.(port,'us',rows,'restore');
  assert.deepEqual(writes,[[5,false]]);
  add(5,true,'other');await api.change(port,'us',rows,'restore');
  assert.equal(writes.length,1);
});
test('solo only touches visible eligible peers and aborts for a missing anchor',async()=>{
  const {rows,tabs,port,writes}=fixture();
  await api.change?.(port,'us',rows,'solo',[1]);
  assert.deepEqual(writes,[[2,true]]);
  tabs.delete(2);await api.change(port,'us',rows,'solo',[2]);assert.equal(writes.length,1);
});
test('failed and stale operations are counted, remaining targets still run', async()=>{
  const {rows,port}=fixture();port.update=async()=>{throw Error('denied')};
  assert.deepEqual(await api.change?.(port,'us',rows,'mute',[1,2]),{changed:0,skipped:2});
});
test('no new tabs, stale replacements, or unauthorized owner restored',async()=>{
  const {rows,port,writes,add,tabs}=fixture(); add(7);tabs.get(1).windowId=7;tabs.get(2).audible=false;
  await api.change?.(port,'us',rows,'mute',[1,2,7]);assert.deepEqual(writes,[]);
  assert.equal(api.ours?.({mutedInfo:{muted:true,reason:'user',extensionId:'us'}},'us'),false);
});
test('unsupported languages and denied storage fall back without changing user data',()=>{
  assert.equal(api.language?.('zh-CN'),'zh-CN');
  for (const value of ['zh','EN',undefined,'de','__proto__']) assert.equal(api.language(value),'en');
});
test('local solo, grouped mute and restore preserve unrelated volume',()=>{
  const rows=[1,2,3].map(id=>({id,volume:id,muted:false}));
  api.mix?.(rows,'mute',[2]); assert.deepEqual(rows.map(t=>t.muted),[false,true,false]);
  api.mix(rows,'solo',[2]); assert.deepEqual(rows.map(t=>t.muted),[true,false,true]);
  api.mix(rows,'restore'); assert.deepEqual(rows.map(t=>t.muted),[false,false,false]);
  assert.deepEqual(rows.map(t=>t.volume),[1,2,3]);
});
test('MV3 without site, history, capture, background content scripts or shortcuts',()=>{
  const f=file('extension/manifest.json'); assert.ok(fs.existsSync(f),'manifest required');
  const m=JSON.parse(fs.readFileSync(f));assert.equal(m.manifest_version,3);
  for (const k of ['permissions','host_permissions','content_scripts','commands','optional_permissions']) assert.ok(!m[k]);
});
