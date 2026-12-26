'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const C=require('../src/core.js');
const draft=raw=>C.parse(raw,'coast.md');
const all=(d,v)=>d.items.forEach((_,i)=>C.decide(d,i,v));
const checkRaw=d=>assert.equal(d.parts.map(p=>p.raw).join(''),d.raw);

test('all five forms, whitespace, notes, pending baseline and raw fidelity',()=>{
  const d=draft('In{++ fog++}{-- rain--} {~~red~>blue~~}{>>why?<<} {==here==}!');
  assert.deepEqual(d.items.map(p=>p.kind),['add','del','sub','note','mark']);
  checkRaw(d);
  assert.equal(C.preview(d),'In rain red here!');
  assert.throws(()=>C.clean(d));
  all(d,'accept');
  assert.equal(C.clean(d),'In fog blue here!');
  all(d,'reject');
  assert.equal(C.clean(d),'In rain red here!');
  assert.equal(C.record(d).changes[3].raw,'{>>why?<<}');
  assert.equal(C.record(d).changes[3].decision,'reject');
});
test('mixed decisions, undo, redo, branching, no repeated history, isolation',()=>{
  const a=draft('{++1++}{++2++}'), b=draft(a.raw);
  C.decide(a,0,'accept'); C.decide(a,0,'accept'); C.decide(a,1,'reject');
  assert.equal(C.clean(a),'1');
  C.undo(a); assert.equal(a.index,1); assert.equal(C.pending(a),1);
  C.undo(a); assert.equal(C.pending(a),2);
  C.redo(a); assert.equal(C.preview(a),'1');
  C.decide(a,1,'accept'); C.redo(a); assert.equal(C.clean(a),'12');
  assert.equal(C.pending(b),2);
});
test('line locations, multilingual text, BOM, CRLF, bare CR and multiline',()=>{
  const d=draft('\uFEFF🌳\r\n{~~一\r\n二~>三\n四~~}\r{++ ++}\n');
  assert.deepEqual(d.items.map(i=>i.line),[2,5]); all(d,'accept');
  assert.equal(C.clean(d),'\uFEFF🌳\r\n三\n四\r \n');
});
test('uncertain fragments always stay verbatim and are reported',()=>{
  for(const input of ['{~~x~~}','{~~x~>b~>c~~}','{~~x~>~~}','{~~~>y~~}','{++a--}',
    '{++out {--in--} end++}','{--text {++word++}','{>>lost','stray ==}','{++++}',
    '{==half=}', '{++a {~~b~>c++} d~~}', '{++a~>b++}', '{+missing++}', '{++x+}',
    '{++a `tick` b++}','{--bad\n~~~md\n{++skip++}\n~~~\n--}']){
    const d=draft(input); checkRaw(d);
    assert.equal(d.items.length,0,input);
    assert.ok(d.warnings.length,input);
    assert.equal(C.clean(d),input);
    assert.equal(C.record(d).warnings[0].raw,d.warnings[0].raw);
  }
});
test('valid siblings remain actionable around a bounded nested region',()=>{
  const d=draft('a{++b++}{==x{>>y<<}z==}{--c--}');
  assert.equal(d.items.length,2); all(d,'accept');
  assert.equal(C.clean(d),'ab{==x{>>y<<}z==}');
});
test('code examples, literal escapes, and unclosed code',()=>{
  for(const code of ['`{++x++}`','``x`{++x++}``','    {++x++}','\t{++x++}',
    '~~~~ js\n{++x++}\n~~~~','`'.repeat(3)+'md\n{++x++}\n'+'`'.repeat(3),
    '> ~~~\n> {++x++}\n> ~~~','<pre>{++x++}</pre>','<code>{++x++}</code>', '\\{++x++}']){
    const d=draft(code+'\nOK{++!++}'); checkRaw(d); assert.equal(d.items.length,1,code);
    all(d,'accept'); assert.equal(C.clean(d),code+'\nOK!');
  }
  for(const code of ['~~~\n{++x++}', '`unfinished {++x++}','<pre>{--x--}']){
    const d=draft(code); assert.equal(C.clean(d),code);assert.ok(d.warnings.length);
  }
});
test('large malformed run is lossless and nonrecursive',()=>{
  const raw='{++'.repeat(18000)+'x'+'++}'.repeat(18000);
  const d=draft(raw); assert.equal(d.warnings.length,1); assert.equal(C.clean(d),raw);
});
test('BOM does not expose edits inside the first fenced or indented block',()=>{
  for (const code of ['\uFEFF~~~\n{++ignore++}\n~~~','\uFEFF    {++ignore++}']) {
    const d=draft(code+'\n{++review++}');
    assert.deepEqual(d.items.map(p=>p.raw),['{++review++}']);
    all(d,'accept');assert.equal(C.clean(d),code+'\nreview');
  }
});
test('partial delimiters protect the whole uncertain area, not a later sibling',()=>{
  for(const raw of ['{+bad {--x--} +}', '{++bad {+x+} ++}', '{++oops+}', '{~~x~>y~~~}', '{-no-}']){
    const d=draft(raw+' {++review++}');
    assert.deepEqual(d.items.map(p=>p.raw),['{++review++}'],raw);
    assert.equal(d.warnings.length,1);
    all(d,'accept');assert.equal(C.clean(d),raw+' review');
  }
});
test('nothing to review, markup-like HTML and empty source',()=>{
  for(const raw of ['', '<svg onload=alert(1)> & 7 < 12\n','1\n2\n\n\n'])assert.equal(C.clean(draft(raw)),raw);
});
test('grouped export refuses pending, deduplicates names, keeps UTF-8, and records warnings',()=>{
  const a=draft('{++文++}'),b=C.parse('notes {>>oops','../Coast.md');
  assert.throws(()=>C.entries([a,b])); all(a,'accept');
  const files=C.entries([a,b,C.parse('abc','..\\CON.txt'),C.parse('','书.md')]);
  assert.equal(files.length,8);
  assert.equal(new Set(files.map(f=>f.name.toLowerCase())).size,8);
  assert.ok(files.every(f=>!/[\\/:]/.test(f.name)&& !/^con\./i.test(f.name)));
  assert.equal(files[0].text,'文'); assert.equal(files[0].name,'coast.clean.md');
  assert.equal(JSON.parse(files[3].text).warnings.length,1);
  const bytes=Buffer.from(C.zip(files));
  assert.equal(bytes.readUInt32LE(),0x04034b50); assert.equal(bytes.readUInt16LE(bytes.length-12),8);
  assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
});
test('round trip random control syntax with deterministic seed',()=>{
  let x=17;
  const values=['{++','++}','\n','{~~','~>','~~}','@','`',' ','{--','--}','a','\\','中'];
  for(let i=0;i<500;i++){
    let raw='';for(let n=0;n<50;n++)raw+=values[(x=x*48271%2147483647)%values.length];
    const d=draft(raw);checkRaw(d);all(d,'reject');
    assert.equal(C.clean(d),d.parts.map(p=>p.kind?p.before:p.raw).join(''));
  }
});
test('locale keys match and only the two intended languages ship',()=>{
  const m=JSON.parse(fs.readFileSync(require.resolve('../src/messages.json'),'utf8'));
  assert.deepEqual(Object.keys(m),['en','zh-CN']);
  assert.deepEqual(Object.keys(m.en).sort(),Object.keys(m['zh-CN']).sort());
});
test('the shipped page embeds its original icon, source and license',()=>{
  const read=file=>fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8').trimEnd();
  const page=read('LXEditArbor.html');
  for(const file of ['icon.svg','LICENSE','src/app.js','src/core.js','src/style.css','src/messages.json']){
    assert.ok(page.includes(read(file)),file);
  }
  assert.doesNotMatch(page,/@@[A-Z]+@@/);
});
