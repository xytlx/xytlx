'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {History, MAX, validRestore, preference} = require('../src/history');
const {diff} = require('../src/diff');

test('fork, revisit, undo a restore, redo, and resume the old fork', () => {
  const h = new History('A', 1);
  const b = h.record('B', 1);
  assert.equal(h.record('A', 1, 'undo'), 1);
  const c = h.record('C', 1);
  assert.deepEqual(h.nodes.map(n => n.parent), [null,1,1]);
  assert.equal(h.record('B', 1, 'edit', b), b);
  assert.equal(h.record('C', 1, 'undo'), c);
  assert.equal(h.record('B', 1, 'redo'), b);
  assert.equal(h.get(h.record('B2', 1)).parent, b);
  assert.equal(h.get(c).text, 'C');
});
test('grouped undo, matching text on separate branches, and unseen history', () => {
  const h = new History('A', 1);
  h.record('An', 1);
  const first = h.record('Ans', 1);
  h.record('A', 1, 'undo');
  assert.equal(h.record('Ans', 1, 'redo'), first);
  h.record('A', 1, 'undo');
  assert.notEqual(h.record('Ans', 1), first);
  h.record('A', 1, 'undo');
  const old = h.record('before', 1, 'undo');
  assert.equal(h.get(old).text, 'before');
  assert.equal(h.record('A', 1, 'redo'), 1);
});
test('composition updates, CRLF, emoji, multi-line paste, metadata-only event', () => {
  const h = new History('🌊\r\n', 2);
  for (const s of ['n','ni','你','你好','你好\r\n🪶']) h.record('🌊\r\n'+s, 2);
  h.record(h.get(h.head).text, 2);
  assert.equal(h.nodes.length, 6);
  assert.equal(h.get(h.head).text, '🌊\r\n你好\r\n🪶');
  assert.equal(h.record('🌊\r\n', 2, 'undo'), 1);
});
test('memory and navigation stay bounded over long sessions', () => {
  const h = new History('', 1);
  for (let i=1; i<=10000; i++) h.record(String(i), 1);
  for (let i=0; i<800; i++) h.record(String(i%2), 1);
  assert.equal(h.nodes.length, 256);
  assert.ok(h.nodes.every(n => n.parent===null || h.get(n.parent)));
  assert.equal(h.dropped,10801-256);
  assert.ok(h.back.length<=256 && h.forward.length<=256);
  const large = new History('', 1);
  for(let i=0;i<23;i++) large.record('x'.repeat(1000000)+i, 1);
  assert.equal(large.nodes.length,16);
  assert.throws(() => large.record('x'.repeat(MAX+1),1), RangeError);
  assert.equal(large.get(large.head).text.slice(-2),'22');
});
test('restore requires the same live document, version, contents, EOL and visible editor', () => {
  const doc={version:4,eol:1,isClosed:false,getText:()=> 'C'};
  const token={doc,version:4,current:{text:'C',eol:1},target:{text:'B',eol:1}};
  const can=(d=doc,t={})=> validRestore({...token,...t}, {document:d});
  assert.ok(can());
  assert.ok(!can({...doc}));
  assert.ok(!validRestore(token,undefined));
  assert.ok(!can(doc,{version:3}));
  assert.ok(!can(doc,{target:{text:'B',eol:2}}));
  assert.ok(!can(doc,{current:{text:'D',eol:1}}));
  doc.isClosed=true;
  assert.ok(!can());
});
test('only explicit locale persists, unavailable storage remains usable', async () => {
  let value='fr';
  const storage={get:()=>value, update:async(k,v)=>{value=v}};
  const l=preference(storage);
  assert.equal(l.lang,'en');
  await l.set('zh-CN');
  assert.equal(preference(storage).lang,'zh-CN');
  await l.set('en');
  assert.equal(preference(storage).lang,'en');
  const bad=preference({get(){throw Error()},update(){throw Error()}});
  assert.equal(bad.lang,'en');
  assert.equal(await bad.set('zh-CN'),false);
  assert.equal(bad.lang,'zh-CN');
});
test('line changes preserve context, avoid torn surrogate pairs, and show trailing newline', () => {
  const d=diff('one\r\n舟🌊!\r\nend','one\r\n舟🌏!\r\nend\r\n');
  assert.equal(d.add,2); assert.equal(d.del,1);
  assert.deepEqual(d.rows.find(r=>r.kind==='-').parts,['舟','🌊','!']);
  assert.deepEqual(d.rows.find(r=>r.kind==='+').parts,['舟','🌏','!']);
  assert.ok(!d.limited);
  assert.equal(diff('','').rows.length,0);
});
test('million-unit comparison includes the actual change, massive rewrites are bounded', () => {
  const x='a'.repeat(999999);
  const d=diff(x+'b',x+'c');
  assert.ok(d.limited);
  assert.ok(d.rows.some(r=>r.parts?.[1]==='c'));
  const full=diff('a\n'.repeat(500000),'b\n'.repeat(500000));
  assert.ok(full.limited && full.rows.length<=200);
  assert.ok(JSON.stringify(full).length<200000);
});
test('full buffer replacement locates first changed line instead of same header', () => {
  const h = new History('// header\nvalue: 10\nend', 1);
  h.record('// header\nvalue: 15\nend', 1);
  assert.equal(h.get(h.head).preview,'value: 15');
});
test('fast adjacent typing cannot evict a fork in a single burst', () => {
  const h = new History('A',1);
  const b = h.record('B',1);
  h.record('A',1,'undo');
  let value='A';
  for (let i=1;i<=900;i++) {
    value+='x';
    h.input(value,1,'edit',null,[{text:'x',rangeLength:0,rangeOffset:i}],i*15);
  }
  assert.equal(h.nodes.length,3);
  assert.equal(h.get(b).text,'B');
  assert.equal(h.get(h.head).text,value);
  h.input(value+'!',1,'edit',null,[{text:'!',rangeLength:0,rangeOffset:value.length}],15000);
  assert.equal(h.nodes.length,4);
  assert.equal(h.input(value,1,'undo',null,[],15001),3);
  h.input(value+'?',1,'edit',null,[{text:'?',rangeLength:0,rangeOffset:value.length}],15004);
  assert.equal(h.nodes.at(-1).parent,3);
});

test('a growing typing burst can evict the selected base without changing its own id', () => {
  const h = new History('r'.repeat(777215),1);
  for(let i=0;i<7;i++) h.record(String(i).repeat(2000000),1);
  const a='A'.repeat(1000000);
  h.record(a,1);
  const add=(t)=>h.input(a+'x'.repeat(t),1,'edit',null,
    [{text:'x',rangeOffset:a.length+t-1,rangeLength:0}],t);
  const first=add(1);
  assert.equal(h.used,16777216);
  assert.equal(add(2),first);
  assert.equal(h.get(1),undefined);
  assert.deepEqual(h.selection(1,1),{selected:h.head,base:0});
});
