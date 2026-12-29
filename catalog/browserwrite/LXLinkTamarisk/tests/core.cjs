'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname,'../extension/core.js');
const api = fs.existsSync(file) ? require(file) : {};
const events = [
  {level:1,text:'A'}, {level:3,text:'Field'},
  {href:'../intro',text:'Index',regions:[1]},
  {level:2,text:'Field'}, {href:'/intro',text:'Again',regions:[2],selected:true},
  {href:'/intro#s',text:'Part'}, {href:'javascript:alert(0)',text:'not included'},
  {href:'https://docs.example/other',text:'Elsewhere'}
];
const model = () => api.catalog({events,base:'https://atlas.example/maps/a'});
test('only absolute or resolvable HTTP(S) destinations without credentials',()=>{
  assert.equal(typeof api.safe,'function');
  for(const x of ['file:///tmp/a','blob:https://a.example','data:,q','mailto:a','jAvAsCrIpT:foo','https://me:pw@a.example','x','www.example.org','//relative.example',''])
    assert.equal(api.safe(x),'');
  assert.equal(api.safe('//a.example','https://b.example/x'),'https://a.example/');
  assert.equal(api.safe('#p','https://A.example:443/b?q=x'),'https://a.example/b?q=x#p');
});
test('skipped levels and equal labels preserve distinct paths and positions',()=>{
  const m=model();
  assert.deepEqual(m.rows.map(x=>x.path.map(i=>i.id)),[[1,2],[1,3],[1,3],[1,3]]);
  assert.deepEqual(m.rows.map(x=>x.no),[1,2,3,5]);
  assert.equal(m.skipped,1);
  assert.equal(m.rows[0].url,'https://atlas.example/intro');
});
test('filter occurrences before combining, never transfer filtered anchors',()=>{
  const m=model(), pick=f=>api.pick(m.rows,{merge:true,...f});
  const all=pick({});
  assert.equal(all.length,3);
  assert.deepEqual(all[0].map(x=>x.text),['Index','Again']);
  assert.equal(pick({merge:false}).length,4);
  assert.equal(pick({section:3})[0][0].no,2);
  assert.equal(pick({section:1,region:1})[0].length,1);
  assert.equal(pick({region:-1})[0][0].no,2);
  assert.equal(pick({host:'docs.example'})[0][0].no,5);
  assert.deepEqual(pick({query:'aGAin'}).flat().map(x=>x.no),[2]);
  assert.equal(pick({query:'Field'}).length,3);
});
test('query, path case and fragments are significant',()=>{
  const m=api.catalog({events:['/X','/x','/x?q=1','/x?q=2','/x#p','/x#q'].map(href=>({href})),base:'https://a.example'});
  assert.equal(api.pick(m.rows,{merge:true}).length,6);
});
test('explicit processing ceilings reject incomplete input',()=>{
  assert.throws(()=>api.catalog({events:Array(5001).fill({href:'https://a.example'})}),/limit/);
});
