'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const lib = () => require('../adapter/core.cjs');
const doc = (name, text='山🪸é') => ({name, mimeType:'text/plain', text});
const pack = (...resources) => ({version:1, resources});

test('canonical identifiers, opaque names and byte-preserving snapshot', () => {
  const a = doc("蓝 #?%!'()*");
  const s = lib().create(pack(a, doc('same text')));
  a.text = 'edit';
  const {resources:[meta]} = s.list();
  assert.equal(meta.uri, 'cairn://catalog/%E8%93%9D%20%23%3F%25%21%27%28%29%2A');
  assert.equal(meta.size, 10);
  assert.equal(s.read({uri:meta.uri}).contents[0].text, '山🪸é');
  assert.deepEqual(s.duplicates,[0,1]);
  for (const uri of ['file:///bad', 'https://bad', 'cairn://catalog/%2e%2e',meta.uri.toLowerCase(),meta.uri+'#']) {
    assert.throws(()=>s.read({uri}),/unknown/);
  }
});
test('strict schema, count, bytes, names and UTF-8 text', () => {
  const a=doc('a');
  for(const p of [null, [], {},pack(),{...pack(a), version:'1'},pack({...a,path:'abc'}),
    pack({...a,mimeType:'text/html'}),pack(doc('é'),doc('é')),pack(doc('a'),doc('a')),
    pack(...Array(1025).fill(a)),pack(doc('a','a'.repeat(262145))),
    pack(...Array.from({length:33},(_,i)=>doc(String(i),'a'.repeat(262144))))]) {
    assert.throws(()=>lib().create(p),/schema|count|mime|duplicate|large/);
  }
  for(const name of [' x','', '.', '..','/x','a\\b','a:b','a\nb','\ud800','x'.repeat(121)]) {
    assert.throws(()=>lib().create(pack(doc(name))),/name/);
  }
  for(const text of ['\0','\udfff', 3, '\u0003']) assert.throws(()=>lib().create(pack(doc('x',text))),/text/);
  assert.throws(()=>lib().decode(Uint8Array.of(0xc0,0xff)),/text/);
});
test('bounded code point ranges and strict params', ()=>{
  const s=lib().create(pack(doc('x')));
  const uri=s.list().resources[0].uri;
  assert.equal(s.read({uri,offset:1,limit:1}).contents[0].text,'🪸');
  assert.equal(s.read({uri,offset:4}).contents[0].text,'');
  for(const extra of [{offset:5},{offset:-1},{limit:0},{limit:1.1},{limit:8193},{limit:'3'},{path:'x'}])
    assert.throws(()=>s.read({uri,...extra}),/range|params/);
});
test('stable, session-bound paging',()=>{
  const p=pack(...Array.from({length:70},(_,i)=>doc(String(i))));
  const s=lib().create(p);
  let r=s.list(), names=[];
  assert.equal(r.resources.length,32);
  assert.equal(s.list().nextCursor,r.nextCursor);
  for(const cursor of [null,'','32',r.nextCursor+'!',lib().create(p).list().nextCursor])
    assert.throws(()=>s.list({cursor}),/cursor/);
  while(r){names.push(...r.resources.map(x=>x.name)); r=r.nextCursor?s.list({cursor:r.nextCursor}):null;}
  assert.deepEqual(names,p.resources.map(x=>x.name));
});
