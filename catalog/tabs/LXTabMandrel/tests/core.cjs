'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../extension/core.js');
const rule = (pattern,group='One') => ({pattern,group});
const cases = [
  rule('*.Example.Test.'), rule('*.Lab.example.test','Two'),
  rule('art.lab.example.test','Three'), rule('*.private.example.test',null),
  rule('new.private.example.test','Four'), rule('example.test',null)
];
const match = (name, list=cases) => core.match(core.host(name),core.validate(list));
test('match a whole label, never the base or a lookalike',()=>{
  for(const s of ['notexample.test','example.test.fake','example.test'])
    assert.equal(match(s,cases.slice(0,1)),null);
  assert.equal(match('TEST.EXAMPLE.TEST.').index,0);
  assert.equal(match('a.b.lab.example.test').group,'Two');
  assert.equal(match('art.lab.example.test').group,'Three');
  assert.equal(match('new.private.example.test').group,null);
  assert.equal(match('example.test').index,5);
});
test('IDN normalization preserves the pattern for round trips',()=>{
  const rules = [rule('Bücher。test.','Bücher')];
  assert.equal(match('xn--bcher-kva.test',rules).group,'Bücher');
  assert.deepEqual(core.parse(core.serialize(rules)),rules);
  assert.throws(()=>core.validate([...rules,rule('xn--bcher-kva.TEST','Bücher')]),/duplicate/);
  assert.throws(()=>core.validate([...rules,rule('xn--bcher-kva.test',null)]),/conflict/);
});
test('reject malformed rules, credentials and non-hosts',()=>{
  for(const s of ['','..','*.','*.*.a.b','example..test','a_b.test','example.test..','a.-b.test',
     '127.1','*.127.0.0.1','[::1]','x.test/a','x.test:80','a@b.test','x.test#y','%61.b','https://a.test',
     'x*.example.test','a.test\\abc','a .test','a.\ncom','-a.test','ab?.com','a'.repeat(64)+'.test'])
    assert.throws(()=>core.validate([rule(s)]),/domain/,s);
  for(const group of ['', ' ', '\u202Edemo','long'.repeat(13),42])
    assert.throws(()=>core.validate([rule('a.test',group)]),/group/);
  for(const s of ['{}','[]','bad','{"version":2,"rules":[]}','{"version":1,"rules":[{}]}'])
    assert.throws(()=>core.parse(s));
  assert.throws(()=>core.validate(Array(501).fill(rule('a.test'))),/limit/);
});
test('only host data survives local input, protected tabs, ambiguous and already grouped',()=>{
  const data=['https://a.example.test:91/path?q=q#b','b.example.test','about:blank','chrome://newtab','file:///abc',
    'https://chromewebstore.google.com/detail/x','https://microsoftedge.microsoft.com/addons/detail/x',
    'ftps://example.test','https://a.example.test','https://a.example.test','https://new.private.example.test','https://unknown.test'];
  const tabs=data.map((url,id)=>core.tab({id,url,pinned:id===1,groupId:id===8?9:-1}));
  assert.ok(!JSON.stringify(tabs).includes('path'));
  assert.deepEqual(core.plan(tabs,cases,[{id:9,title:'One'}]).map(t=>t.reason),
    ['move','pin','special','special','special','special','special','special','same','move','except','none']);
  assert.equal(core.plan(tabs,cases,[{id:9,title:'One',shared:true}])[0].reason,'shared');
  assert.equal(core.plan(tabs,cases,[{id:9,title:'One'},{id:10,title:'One'}])[0].reason,'multiple');
  assert.equal(core.tab({url:'https://a.example.test',pendingUrl:'https://b.example.test'}).host,'');
});
test('mode and permissions remain narrow',()=>{
  const m=require('../extension/manifest.json');
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.background,{service_worker:'open.js'});
  assert.deepEqual(m.permissions.sort(),['tabGroups','tabs']);
  for(const k of ['host_permissions','content_scripts','optional_permissions']) assert.ok(!(k in m));
});
