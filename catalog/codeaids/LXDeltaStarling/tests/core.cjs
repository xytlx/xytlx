'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs');
const file=__dirname+'/../adapter/core.cjs';
const run=(before,after,syntax='js',locale='en')=>{
  assert.ok(fs.existsSync(file),'comparison engine is required');
  const result=require(file).compare({before,after,syntax,locale});
  assert.equal(result.changes.length===0,before===after);
  for (const ch of result.changes) for(const side of ['before','after']){
    const source=side==='before'?before:after, r=ch[side];
    assert.ok(r.start>=0 && r.end>=r.start && r.end<=source.length);
    assert.equal(source.slice(r.start,r.end),r.text);
    const lines=source.slice(0,r.start).split(/\r\n|[\n\r\u2028\u2029]/);
    assert.equal(r.line,lines.length); assert.equal(r.column,lines.at(-1).length+1);
  }
  return result;
};
test('exact JS strings and protected comments, CRLF and UTF-16',()=>{
  const s='const msg = "🚀 } \\"{"; /*(*/\r\nconst 限额=';
  const r=run(s+'10;',s+'20;');
  assert.equal(r.mode,'structure'); assert.equal(r.changes.length,1);
  assert.equal(r.changes[0].before.text,'10'); assert.equal(r.changes[0].after.text,'20');
  assert.equal(r.changes[0].kind,'edit');
  const c=run('// }]\nx="a b"', '// {]\nx="ab"');
  assert.deepEqual(c.changes.map(x=>x.kind),['comment','edit']);
});
test('whitespace stays separate even with edits',()=>{
  let r=run('f( x, 2 )','f(x, 3)');
  assert.deepEqual(r.changes.map(c=>c.kind),['space','edit','space']);
  assert.equal(run(' \r\n','\t').changes[0].kind,'space');
  assert.ok(run('let x=1;','let  x = 1;').changes.every(c=>c.kind==='space'));
});
test('one unique sibling function moves, real edit remains separate',()=>{
  const a='function a(){return 1;}', b='function b(){return 2;}';
  const r=run(a+'\n'+b+'\nlet x=3;',b+'\n'+a+'\nlet x=4;');
  const moved=r.changes.filter(x=>x.kind==='move');
  assert.equal(moved.length,1); assert.equal(moved[0].before.text,moved[0].after.text);
  assert.ok([a,b].includes(moved[0].before.text));
  assert.equal(r.changes.filter(x=>x.kind==='edit').length,1);
  assert.ok(!run(a,b+'\n'+a).changes.some(c=>c.kind==='move'));
});
test('JSON array and key moves, no comma noise',()=>{
  for(const [a,b] of [['[{"a":1},{"b":2}]','[{"b":2},{"a":1}]'],['{"x":1,"b":[0]}','{"b":[0],"x":1}']]){
    const r=run(a,b,'json');assert.deepEqual(r.changes.map(c=>c.kind),['move']);
  }
  const r=run('{"v":"}"}','{"v":"[ ]"}','json');
  assert.equal(r.changes[0].after.text,'"[ ]"');
});
test('group type, addition and deletion have paired ranges',()=>{
  assert.ok(run('x=[1]','x=(1)').changes.some(c=>c.kind==='structure'));
  assert.equal(run('','x').changes[0].before.text,'');
  assert.equal(run('x','').changes[0].after.text,'');
  run('','');run('[]','[]','json');
});
test('fallback protects unsupported and malformed input',()=>{
  for(const bad of ['f([)]','"xxx','/* }','a{','x=/[}]/g','\u0060a\${x}\u0060','('.repeat(100)]) {
    const r=run('x',bad); assert.equal(r.mode,'text');assert.ok(r.warnings.length);
    assert.equal(r.changes[0].kind,'text');
  }
  assert.equal(run('{"x":2,}','{}','json').mode,'text');
  assert.match(run('(','x','js','zh-CN').warnings[0],/[\u4e00-\u9fff]/);
});
test('no execution and bounded comparisons',()=>{
  const code='globalThis.__lxUnexpected=1;';
  run(code,code+'f();');assert.equal(globalThis.__lxUnexpected,undefined);
  assert.throws(()=>run('x'.repeat(32001),'')); assert.throws(()=>run('a','b','yaml'));
  assert.equal(run('a '.repeat(6000),'b '.repeat(6000)).mode,'text');
});
test('identical repeats and mixed tokens never hide edits',()=>{
  for(const [a,b] of [['x+x','x++'],['+ +','++'],['a()','b()'],['f(a,a)','f(a,b)'],['// x\n1','// x 1'],['a(1);b(2);','a(2);b(1);'],['a','a\n'],['x+=1','x-=1']])run(a,b);
});
test('leading comments are independent of moves and edited siblings',()=>{
  const a='function east(){return 1;}',b='function west(){return 2;}',note='// schedule\n';
  let r=run(note+a+'\n'+b,note+b+'\n'+a);
  assert.deepEqual(r.changes.map(x=>x.kind),['move']);
  r=run(a+'\n'+b,b+'\n'+a.replace('1','9'));
  assert.equal(r.changes.filter(c=>c.kind==='move').length,1);
  assert.deepEqual(r.changes.filter(c=>c.kind==='edit').map(c=>c.after.text),['9']);
  const j=run('{"a":1,"b":[3]}','{"b":[3],"a":5}','json');
  assert.deepEqual(j.changes.map(c=>c.kind).sort(),['edit','move']);
});
test('unique blocks keep internal formatting ranges, duplicates never imply a unique move',()=>{
  const r=run('a();b();','b();a( );');
  assert.deepEqual(r.changes.map(x=>x.kind).sort(),['move','space']);
  assert.equal(run('a();a();b();','a();b();a();').changes.some(x=>x.kind==='move' && x.before.text==='a();'),false);
});
test('all supported bracket groups and ellipses survive structured alignments',()=>{
  for(const left of ['f([1,2], {a:3})','const xs = [...a, 5];','const 您好 = "😺";','/* ] } */ if (a) { return 1; }']){
    const r=run(left,left+'\n');
    assert.equal(r.mode,'structure');assert.ok(r.changes.every(x=>x.kind==='space'));
  }
  assert.equal(run('{"n":1e-2}','{"n":1e-3}','json').changes[0].before.text,'1e-2');
});
