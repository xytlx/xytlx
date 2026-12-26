'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {snapshot, trace, compare, report, names, fromFiles, decode} = require('../src/core.js');
const file = (path,text='')=>({path,text});
const repo = (...entries)=>snapshot([file('.git'),...entries]);
const base='AGENTS.md', over='AGENTS.override.md';
const opts={root:'auto',cap:32768,fallback:[]};
const run=(s,dir='.',o={})=>trace(s,dir,{...opts,...o});
test('nearest root, parent to leaf only, sibling with same basename excluded',()=>{
  const s=repo(file(base,'main'),file('a/'+base,'aa'),file('a/ui/'+base,'front'),file('b/ui/'+base,'back'),file('b/.git/config'));
  const a=run(s,'a/ui'), b=run(s,'b/ui');
  assert.equal(a.text,'main\n\naa\n\nfront');
  assert.equal(b.text,'back');
  assert.equal(b.root,'b');
  assert.equal(run(s,'a').text,'main\n\naa');
  assert.equal(run(s,'a/ui',{root:'cwd'}).text,'front');
  assert.equal(run(s,'b/ui',{root:'fixed:.'}).text,'main\n\nback');
  assert.throws(()=>run(s,'b/ui',{root:'fixed:a'}),/outside/);
});
test('marker-free is cwd only, explicit root supports empty directories',()=>{
  const s=snapshot([file(base,'base'),file('ch/empty/')]);
  assert.equal(run(s,'ch/empty').text,'');
  assert.equal(run(s,'ch/empty',{root:'fixed:.'}).text,'base');
  assert.throws(()=>run(s,'missing'),/directory/);
});
test('override supersedes in same folder only, ordered fallback, raw whitespace',()=>{
  let s=repo(file(base,'keep'),file('a/'+base,'masked'),file('a/'+over,' override '),file('a/t/FIRST','one'),file('a/t/LAST','two'));
  const r=run(s,'a/t',{fallback:['LAST','FIRST']});
  assert.equal(r.text,'keep\n\n override \n\ntwo');
  assert.deepEqual(r.steps[1].masked,['a/'+base]);
  assert.deepEqual(r.steps[2].masked,['a/t/FIRST']);
  assert.equal(run(s,'a/t').steps.at(-1).status,'missing');
});
test('blank project masks but does not debit. Global tries first nonempty independently',()=>{
  const s=repo(file(over,' \t'),file(base,'hidden'),file('a/'+base,'abc'));
  let r=run(s,'a',{global:{override:'  ',base:'abcd'},cap:3});
  assert.equal(r.text,'abcd\n\nabc');
  assert.equal(r.used,3);
  assert.equal(r.steps[1].status,'empty');
  assert.deepEqual(r.steps[1].masked,[base]);
  assert.equal(run(s,'a',{global:{override:'new',base:'old'},cap:0}).text,'new');
  assert.equal(run(repo(file(over),file(base,'x'))).text,'');
});
test('budget uses input bytes excluding joiners. Precise Chinese and emoji cuts use replacement',()=>{
  let s=repo(file(base,'Z'),file('x/'+base,'甲乙😀'),file('x/y/'+base,'tail'));
  let r=run(s,'x/y',{cap:5});
  assert.equal(r.text,'Z\n\n甲�');
  assert.deepEqual([r.used,r.steps[1].taken,r.steps[1].size,r.steps[1].split,r.steps[2].status],[5,4,10,true,'limit']);
  assert.equal(run(s,'x/y',{cap:7}).text,'Z\n\n甲乙');
  assert.equal(run(s,'x/y',{cap:9}).text,'Z\n\n甲乙�');
  assert.equal(run(s,'x/y',{cap:11}).steps[1].split,false);
  assert.equal(run(s,'x/y',{cap:0}).used,0);
  assert.equal(run(s,'x/y',{cap:1}).steps[1].status,'limit');
  assert.equal(run(repo(file(base,'   a'),file('a/'+base,'xy')),'a',{cap:2}).text,'xy');
});
test('comparison and attributed report use full paths, same text in different places stays distinct',()=>{
  const s=repo(file(base,'common'),file('a/'+base,'X'),file('b/'+base,'X'));
  let a=run(s,'a'), b=run(s,'b');
  assert.deepEqual(compare(a,b),{common:[base],onlyA:['a/'+base],onlyB:['b/'+base]});
  assert.match(report(a,'en'),/a\/AGENTS\.md/);
  assert.ok(report(a,'zh-CN').includes('common\n\nX'));
  assert.ok(!report(a,'en').includes('b/AGENTS.md'));
});
test('reject traversal, absolute paths, duplicates, file/directory collisions, invalid bounds and ambiguous names',()=>{
  for(const p of ['//a','C:\\a','../a','z/./a','a//b','a\nb','/abs','x/..','']) assert.throws(()=>snapshot([file(p)]));
  assert.throws(()=>snapshot([file('x\\y'),file('x/y')]),/duplicate/);
  for(const pair of [['x','x/y'],['x/y','x']])assert.throws(()=>snapshot(pair.map(p=>file(p))));
  for(const cap of [-1,1.5,Infinity])assert.throws(()=>run(repo(),'.',{cap}));
  for(const f of ['a/b','..','x\\a','.git','C:test'])assert.throws(()=>names([f]));
  assert.throws(()=>snapshot([{path:base,text:4}]));
  assert.deepEqual(names(['x',base,'x']),[over,base,'x']);
});
test('folder import only reads declared basenames, skips .git content and records non-rule directories',async()=>{
  let seen=[];
  const files=['p/.git/config','p/note.txt','p/'+base,'p/x/F','p/a/photo.png'].map(path=>({webkitRelativePath:path,size:1,arrayBuffer:async()=>{seen.push(path);return new TextEncoder().encode('X').buffer}}));
  let s=await fromFiles(files,['F']);
  assert.deepEqual(seen.sort(),['p/AGENTS.md','p/x/F']);
  assert.equal(run(s,'x',{fallback:['F']}).text,'X\n\nX');
  assert.ok(s.dirs.has('a'));
  assert.ok(!s.dirs.has('.git'));
  assert.throws(()=>decode(Uint8Array.of(255)));
  assert.equal(decode(Uint8Array.of(239,187,191,97)),'\ufeffa');
});
test('default 32 KiB budget, BOM and CRLF consume bytes, export offsets reflect the rendered replacement',()=>{
  const prefix='\uFEFF\r\n'+'a'.repeat(32762);
  const s=repo(file(base,prefix+'汉'),file('next/'+base,'xyz'));
  const r=trace(s,'next');
  assert.equal(r.used,32768);
  assert.equal(r.text,prefix+'�');
  assert.equal(r.steps[1].status,'limit');
  assert.ok(report(r,'en').includes('merged [0, 32770)'));
  assert.equal(run(s,'next',{cap:32773}).text,prefix+'汉\n\nxyz');
});
test('plain paths keep case and special characters. No project fallback applies to global',()=>{
  const s=repo(file('agents.md','x'),file('x #&/TEAM.md','child'),file('x #&/other/'));
  assert.equal(run(s,'x #&/other',{global:{override:' ',base:''},fallback:['TEAM.md']}).text,'child');
  assert.equal(run(s).text,'');
});
test('folder limits are enforced before reading oversized data',async()=>{
  let touched=false;
  await assert.rejects(fromFiles([{webkitRelativePath:'p/AGENTS.md',size:8388609,arrayBuffer(){touched=true;}}]),/large/);
  assert.equal(touched,false);
  await assert.rejects(fromFiles([{webkitRelativePath:'p/AGENTS.md',size:1,arrayBuffer:async()=>Uint8Array.of(255)}]),/encoding/);
});
