const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname,'../extension/core.js');
const core = fs.existsSync(file) ? require(file) : {};
const {parse, compare, save, undo, toggle, clean} = core;
const pair = () => [parse('1 | one\n2 | old\n4 | four'), parse('[{"id":2,"text":"new"},{"id":"1","text":"one "},{"id":"3","text":"3 | yes"}]')];

test('TXT and JSON match stable IDs across reorder, not positions or timestamps', () => {
  assert.equal(typeof parse, 'function');
  const [a,b]=pair();
  assert.deepEqual(compare(a,b).map(x=>x.kind),['edited','same','new','absent']);
  assert.equal(compare(a,b)[0].old.text,'old');
  assert.equal(b[2].text,'3 | yes');
  assert.equal(compare(parse('a | A  B'),parse('[{"id":"a","text":"A B","time":"2026-04-01"}]'))[0].kind,'same');
});
test('either duplicate, missing ID, or incomplete marker is uncertain, never a deletion',()=>{
  const a=parse('a|old\na|older\nb|ok\n|bad');
  const b=parse('a|one\nb|two\nb|three\n|bad');
  assert.ok(compare(a,b).every(x=>x.kind==='uncertain'));
  assert.equal(compare([{id:'v',mark:null}],[{id:'v',mark:'x'}])[0].kind,'uncertain');
  assert.equal(compare(parse('a|old'),[])[0].kind,'absent');
  assert.equal(compare([],parse('__proto__ | ok'))[0].kind,'new');
});
test('invalid and oversized inputs fail explicitly, markup stays data',()=>{
  for (const s of ['','[','{}','no separator','x | ','[null]','[{"id":{},"text":1}]','[{"id":9007199254740992,"text":"t"}]','x|'+ 'x'.repeat(8193),'a|b\n'.repeat(501),'x'.repeat(1048577)]) assert.throws(()=>parse(s));
  assert.equal(parse('x|<b>safe</b>')[0].text,'<b>safe</b>');
  assert.equal(parse('[]').length,0);
});
test('only opaque fields retained, duplicate ambiguity survives saving',()=>{
  const rows=[{id:'hash1',mark:'revision',text:'secret',label:'username',time:'raw'}, {id:'',mark:'ignore'}];
  assert.deepEqual(clean(rows),[{id:'hash1',mark:'revision'}]);
  assert.equal(clean([...rows,rows[0]])[0].mark,null);
  assert.equal(clean([...rows,rows[0]]).length,1);
});
test('read state tracks the exact revision, undo restores it, no deep history',()=>{
  const [a,b]=pair();
  const orig=save(null,a,1);
  const diff=compare(orig.items,b);
  const marked=toggle(orig,diff[0]);
  assert.ok(compare(marked.items,b,marked.seen)[0].seen);
  assert.ok(!compare(marked.items,parse('2|newer'),marked.seen)[0].seen);
  assert.ok(!toggle(marked,diff[0]).seen.length);
  const second=save(marked,b,2);
  assert.deepEqual(undo(second),marked);
  assert.equal(undo(orig),null);
  assert.equal(save(second,a,3).previous.previous,undefined);
  assert.equal(second.seen.length,0);
});
test('English fallback, only exact manual Simplified Chinese',()=>{
  for(const bad of ['zh','ZH-cn','xx',null,undefined]) assert.equal(core.language(bad),'en');
  assert.equal(core.language('zh-CN'),'zh-CN');
});
