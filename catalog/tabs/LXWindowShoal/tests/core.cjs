'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { snapshot, find, step, language, verify } = require('../extension/core.js');
const tab = { id: 7, windowId: 42, index: 0, incognito: false, active: false,
  url: 'https://atlas.example/omitted?session=avoid#also', title: 'North Atlas',
  lastAccessed: 64, pinned: true, audible: true, mutedInfo: { muted: true } };
function fixture() {
  return snapshot([tab, {...tab,id:2,index:1,lastAccessed:21,active:true},
    {...tab,id:3,windowId:47,title:'Weather log',pinned:false,lastAccessed:92,mutedInfo:{}},
    {...tab,id:4,index:2,lastAccessed:51,title:'A\u030Angström 海',audible:false,mutedInfo:{}}], 42);
}
test('excludes private windows, unsafe schemes and transient IDs before display', () => {
  const invalid = [{incognito:true},{incognito:undefined},{url:'file:///sample'},{url:'edge://settings'},
    {url:'chrome://newtab'},{url:'about:blank'},{url:'data:text/plain,ignored'},{url:'invalid'},
    {id:-1},{windowId:-1},{id:undefined}];
  assert.deepEqual(snapshot(invalid.map(extra=>({...tab,...extra})),42), []);
});
test('drops URL paths, fallback URL titles and extraneous browser metadata', () => {
  const [row] = snapshot([{...tab,title:tab.url,favIconUrl:'unwanted'}],42);
  assert.equal(row.host,'atlas.example');
  assert.equal(row.title,'atlas.example');
  assert.doesNotMatch(JSON.stringify(row),/unwanted|session|omitted/);
});
test('most recent first, currently focused tab last, other windows eligible', () => {
  const rows = fixture();
  assert.deepEqual(find(rows,{}).map(x=>x.id),[3,7,4,2]);
  assert.deepEqual(find(rows,{order:'window'}).map(x=>x.id),[7,2,4,3]);
  assert.equal(rows.find(x=>x.id===3).number,2);
});
test('filter words across title and host with Unicode normalization and status', () => {
  const ids = opts => find(fixture(),opts).map(x=>x.id);
  assert.deepEqual(ids({query:' ÅNG  海   EXAMPLE '}),[4]);
  assert.deepEqual(ids({query:'north',win:47}),[]);
  assert.deepEqual(ids({win:42,filter:'pinned'}),[7,4,2]);
  assert.deepEqual(ids({filter:'playing'}),[3]);
  assert.deepEqual(ids({filter:'muted'}),[7,2]);
  assert.deepEqual(ids({query:'session'}),[]);
});
test('cycle wraps in either direction and handles empty results', () => {
  assert.equal(step(0,-1,3),2);
  assert.equal(step(2,1,3),0);
  assert.equal(step(0,1,0),-1);
  assert.equal(step(0,-1,1),0);
});
test('recheck refuses moved, private, replaced and navigated targets', () => {
  const [item] = snapshot([tab],42);
  assert.equal(verify(item,tab),true);
  for(const change of [{windowId:44},{incognito:true},{id:8},{url:'https://other.example/'},{url:'chrome://version'},{title:'Different'},{pendingUrl:'https://new.example/'}])
    assert.equal(verify(item,{...tab,...change}),false);
});
test('only explicit supported language survives',()=>{
  assert.equal(language('zh-CN'),'zh-CN');
  for (const value of [undefined,'zh','EN','es',null,'en','constructor']) assert.equal(language(value),'en');
});
