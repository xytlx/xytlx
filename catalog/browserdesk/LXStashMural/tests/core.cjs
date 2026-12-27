'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../extension/core.js');
const native = require('../extension/native.js');
const link = (url = 'https://example.org/atlas?key=red#map') => ({title:'Atlas 图集',url});
const group = (tabs=[link()]) => ({title:'Expedition',color:'cyan',collapsed:true,tabs});
const file = (groups=[group()]) => ({format:'LXStashMural',version:1,groups});
const read = a => core.parse(JSON.stringify(a));

test('versioned round trip preserves titles, positions, colors and collapse', () => {
  const input = file([group(),{...group([link('http://example.test/2'),link()]),title:'',color:'grey',collapsed:false}]);
  assert.deepEqual(core.parse(core.stringify(input.groups)),input.groups);
});
test('reject credentials, misleading or non-web URLs', () => {
  for (const url of ['file:///a','javascript:alert(1)','about:blank','data:,x','edge://settings','chrome://history',
    'https://name:pass@example.org','https://%41@example.org','https://@a.test','http:example.test','http:///example.test',
    '//example.org','https://a.test/a b','https://a.test/\n','https://a.test/\u202eabc','https:\\a.test','https://a.test/'+'x'.repeat(4096)]) {
    assert.throws(()=>read(file([group([link(url)])])),/url/);
  }
});
test('strict schema rejects malformed, unknown and repeated fields', () => {
  for (const obj of [null,[],{},file([]),{...file(),version:'1'},{...file(),format:'Other'},file([{...group(),color:'lime'}]),
    file([{...group(),collapsed:1}]),file([{...group(),title:'\u0000'}]),file([group([])]),file([group([null])]),
    file([group([{...link(),extra:true}])]),file([{...group(),title:'a'.repeat(257)}]),file([group([{...link(),title:5}])])])
    assert.throws(()=>read(obj));
  assert.throws(()=>core.parse('not json'));
  assert.throws(()=>core.parse(JSON.stringify(file()).replace('"version":','"versi\\u006fn":2,"version":')));
});
test('limits on bytes, tabs and groups, including exact boundary', () => {
  assert.equal(read(file(Array(20).fill(group(Array(5).fill(link()))))).length,20);
  assert.throws(()=>read(file(Array(21).fill(group()))),/limit/);
  assert.throws(()=>read(file([group(Array(101).fill(link()))])),/limit/);
  assert.throws(()=>core.parse(' '.repeat(1048577)),/limit/);
});
test('query removal preserves fragments and inputs, dedup keeps first in order', () => {
  const input = [group([link(),link('https://example.org/atlas?b#map')]),group([link(),link('https://a.test/#?a')])];
  const clean = core.project(input,true);
  assert.equal(clean[0].tabs[0].url,'https://example.org/atlas#map');
  assert.equal(clean[1].tabs[1].url,'https://a.test/#?a');
  assert.deepEqual(core.unique(clean),[group([link('https://example.org/atlas#map')]),group([link('https://a.test/#?a')])]);
  assert.equal(input[0].tabs[0].url,link().url);
  assert.deepEqual(core.unique([group(),group()]),[group()]);
});
test('native reader scopes to normal non-private windows, sorts and counts exclusions',async()=>{
  const api={windows:{getAll:async()=>[{id:1,type:'normal'},{id:2,type:'normal',incognito:true},{id:3,type:'popup'}]},
    tabGroups:{query:async({windowId})=>{assert.equal(windowId,1);return [5,1].map(id=>({id,title:'G'+id,color:'red',collapsed:false}));}},
    tabs:{query:async({groupId,windowId})=>[{...link('chrome://settings'),index:0},{...link(),index:groupId+1},{...link('https://a.test/'),index:groupId}].map(t=>({...t,groupId,windowId}))}};
  const r=await native.scan(api);
  assert.equal(r.skipped,2);
  assert.deepEqual(r.groups.map(g=>g.title),['G1','G5']);
  assert.equal(r.groups[0].tabs[0].url,'https://a.test/');
});
test('restoration validates before opening, sequentially reports failed tabs and group metadata',async()=>{
  const calls=[];
  const api={windows:{create:async o=>{calls.push(o.url);return {id:47};}},
    tabs:{create:async o=>{calls.push(o.windowId);if(o.url.endsWith('/bad'))throw Error();return {id:calls.length};},
      group:async o=>{assert.deepEqual(o.tabIds,[2]);return 9;}},
    tabGroups:{update:async()=>{throw Error();}}};
  await assert.rejects(native.restore(api,[group([link('file:///a')])]));
  assert.equal(calls.length,0);
  const out=await native.restore(api,[group([link(),link('https://a.test/bad')])]);
  assert.deepEqual(calls,['about:blank',47,47]);
  assert.equal(out.opened,1);
  assert.deepEqual(out.errors,[{group:1,tab:2},{group:1}]);
});
