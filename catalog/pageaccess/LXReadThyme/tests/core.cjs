const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const file = '../extension/core.js';
const c = fs.existsSync(__dirname+'/'+file) ? require(file) : {};
const item = {id:'a',title:'One',url:'https://example.test/story',group:'Art',han:600,words:400,progress:50};
const pace = {han:300,words:200,budget:3};
const list = {version:1,items:[item],pace};
test('Han, punctuation, numbers and foreign words',()=>{
  assert.equal(typeof c.count,'function');
  assert.deepEqual(c.count("星星Hi天🌙，don't fold-up 42. café"),{han:3,words:5});
  assert.deepEqual(c.count("茶叶中國𠀀"),{han:5,words:0});
  assert.throws(()=>c.count('x'.repeat(1000001)));
});
test('two rates and partial completion',()=>{
  assert.equal(c.minutes(item,pace),2);
  assert.equal(c.minutes({...item,progress:100},pace),0);
  assert.equal(c.minutes({...item,progress:99},pace),1);
  assert.equal(c.minutes(item,{...pace,words:100}),3);
  assert.deepEqual([0,1,99,100].map(c.status),['unread','reading','reading','read']);
});
test('shortest unfinished articles fit a hard budget',()=>{
  const items=[item,{...item,id:'b',progress:100},{...item,id:'c',progress:0},{...item,id:'d',progress:90}];
  assert.deepEqual(c.plan(items,pace).map(x=>x.id),['d','a']);
  assert.deepEqual(c.plan(items,{...pace,budget:1}).map(x=>x.id),['d']);
});
test('canonical URLs and unsupported links',()=>{
  assert.equal(c.address('https://EXAMPLE.test:443/x?q=1#page'),'https://example.test/x?q=1');
  for (const invalid of ['file:///x','javascript:1','https://me@example.test','data:,foo','https://example.test/?access_token=x']) assert.throws(()=>c.address(invalid));
});
test('typed file schema, content minimization, no mutations',()=>{
  assert.deepEqual(c.check(list),list);
  for (const patch of [{id:1},{id:'__proto__'},{progress:101},{progress:0.2},{group:[]},{url:'javascript:alert(1)'},{title:''},{han:-1},{words:1000001},{han:0,words:0},{body:'do not store'}]) {
    assert.throws(()=>c.check({...list,items:[{...item,...patch}]}));
  }
  for(const patch of [{pace:{...pace,han:0}},{version:2},{items:[item,item]},{items:Array(501).fill(item)}]) assert.throws(()=>c.check({...list,...patch}));
  assert.deepEqual(c.merge(list,{...list,items:[{...item,id:'b',progress:0}]}),list);
  assert.equal(c.merge(list,{...list,items:[{...item,id:'c',url:''}]}).items.length,2);
  assert.equal(list.items.length,1);
});
test('explicit progress transfer preserves identity, title and counts',()=>{
  const incoming={...list,items:[{...item,id:'b',title:'Revised',han:900,group:'New',progress:81}],pace:{...pace,budget:25}};
  const updated=c.merge(list,incoming,true);
  assert.deepEqual(updated.items,[{...item,progress:81,group:'New'}]);
  assert.equal(updated.pace.budget,25);
  assert.deepEqual(c.merge(list,incoming),list);
});
test('toolbar action only and no broad permissions',()=>{
  const dir=__dirname+'/../extension/';
  assert.ok(fs.existsSync(dir+'manifest.json'));
  const m=JSON.parse(fs.readFileSync(dir+'manifest.json'));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  for(const k of ['background','host_permissions','content_scripts','content_security_policy','commands']) assert.ok(!(k in m));
  assert.equal(m.action.default_popup,'popup.html');
});
test('standalone document embeds its resources',()=>{
  const path=__dirname+'/../LXReadThyme.html';
  assert.ok(fs.existsSync(path));
  const html=fs.readFileSync(path,'utf8');
  assert.match(html,/<title>LXReadThyme/);
  assert.doesNotMatch(html,/<(?:script|img)\s+src=["'](?!data:)|<link /i);
});
