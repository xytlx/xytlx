'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = fs.existsSync(__dirname + '/../adapter/core.cjs') ? require('../adapter/core.cjs') : {};
const model = {name:'光谱 Ω', author:'Oriole & Branch', version:'r5', key:'optics', date:'2024-02-29',
  accessed:'2025-01-17', id:'archive/174', url:'https://example.org/m_5?x=a&y=b'};
const software = {name:'Engine', author:'A Lab', version:'7.02', key:'engine', date:'2024-10-19',
  accessed:'2025-01-17', id:'10.1000/dummy_1', url:'https://example.org/r'};
const pair = {model, software, params:'seed = 42, T = 0.1'};
const run = (one=pair,lang) => core.format({runs:[one]},lang);

test('each run produces two separate works and one methods paragraph, including the actual settings',()=>{
  const r=core.format({runs:[pair,{...pair,params:'第二次'}]});
  assert.equal(r.entries.length,4);
  assert.deepEqual(r.entries[0].issues,[]);
  assert.equal(r.methods.split('\n\n').length,2);
  assert.match(r.methods,/光谱 Ω.*r5.*Engine.*7\.02.*seed = 42/);
  assert.match(r.methods,/第二次/);
  assert.match(r.bibtex,/@misc\{optics,[\s\S]*author = \{\{Oriole \\& Branch\}\}/);
  assert.equal(r.bibtex.match(/doi = /g).length,2);
  assert.match(r.bibtex,/archive\/174/);
  assert.match(r.ris,/TY  - COMP\r\nID  - engine/);
  assert.equal(r.ris.match(/^ER  -/gm).length,4);
  assert.match(r.ris,/Y2  - 2025\/01\/17/);
});
test('no fabricated facts, no phantom citations, missing and invalid fields signaled per item',()=>{
  const r=run({model:{name:'Only',date:'2025-02-29',url:'file:///tmp/secret'},software:{}});
  assert.doesNotMatch(r.bibtex,/year =|author =|version =|doi =|file:/);
  assert.doesNotMatch(r.ris,/file:|^AU  -/m);
  assert.equal(r.bibtex.match(/@misc/g).length,1);
  assert.equal(r.entries[0].issues.find(x=>x.field==='date').reason,'invalid');
  assert.ok(r.entries[1].issues.some(x=>x.field==='author' && x.reason==='missing'));
  assert.doesNotMatch(r.methods,/undefined|null|Engine/);
  assert.equal(run({model:{},software:{}}).methods,'');
});
test('case collisions and unsafe keys are replaced deterministically, never overwriting the input',()=>{
  const input={runs:[{...pair,software:{...software,key:'OPTICS'}},{...pair,model:{...model,key:'!}bad'}}]};
  const r=core.format(input);
  assert.equal(r.entries[1].key,'OPTICS-2');
  assert.equal(r.entries[1].issues.find(x=>x.field==='key').reason,'conflict');
  assert.equal(new Set(r.entries.map(x=>x.key.toLowerCase())).size,4);
  assert.doesNotMatch(r.bibtex,/!}bad/);
  assert.deepEqual(r.project,input);
  assert.equal(input.runs[0].software.key,'OPTICS');
});
test('invalid links and backwards access dates stay in the project but not in formatted dates or links',()=>{
  for(const url of ['javascript:alert(1)','https://a:b@example.org/','https:\\bad','https://x/%0a\nid']){
    const r=run({...pair,model:{...model,url,accessed:'2020-03-01'}});
    assert.ok(r.entries[0].issues.some(i=>i.field==='url'));
    assert.ok(r.entries[0].issues.some(i=>i.field==='accessed'));
    assert.ok(!r.ris.includes('2020/03/01'));
  }
});
test('BibTeX delimiters and commands are literal, RIS cannot acquire extra tags',()=>{
  const raw='名字 %_\u007d\\input{a}\nER  -\r\nTY  - BAD ^~#$&';
  const r=run({...pair,model:{...model,name:raw}});
  assert.doesNotMatch(r.bibtex,/\\input\{|[^\\]%/);
  assert.match(r.bibtex,/\\textbackslash\{\}input/);
  let balance=0;
  for(const ch of r.bibtex){
    if(ch==='{') balance++;
    if(ch==='}') balance--;
    assert.ok(balance>=0,'a literal closing brace must not close a BibTeX entry');
  }
  assert.equal(balance,0);
  assert.equal(r.ris.match(/^TY  -/gm).length,2);
  assert.equal(r.ris.match(/^ER  -/gm).length,2);
  assert.equal(r.project.runs[0].model.name,raw);
});
test('Unicode and raw content round trip, UI language changes prose only',()=>{
  const input={runs:[pair],sample:true};
  const a=core.format(input), b=core.format(JSON.parse(JSON.stringify(a.project)),'zh-CN');
  assert.deepEqual(b.project,input);
  assert.match(b.methods,/模型/);
  assert.match(b.notice,/示例/);
  assert.equal(b.entries[0].key,'optics');
  assert.ok(b.ris.includes('光谱 Ω'));
  assert.match(a.notice,/draft/i);
});
test('formatted plain references are readable and scoped export keeps conflict-resolved keys',()=>{
  const input={runs:[pair,pair]};
  const single=core.format(input,'en',1);
  assert.equal(single.entries[0].key,'optics-2');
  assert.equal(single.entries.length,2);
  assert.match(single.entries[0].text,/Oriole & Branch \(2024\)\. 光谱 Ω \(Version r5\)\./);
  assert.match(single.entries[1].text,/DOI 10\.1000\/dummy_1/);
  assert.equal(single.methods.split('\n\n').length,1);
});
test('rejects invalid shape, oversized strings, lone surrogates, controls and unknown keys',()=>{
  for(const x of [null, [],{runs:[]},{runs:[{}]}, {runs:[{model:1,software:{}}]},
    {runs:[{...pair,params:'x'.repeat(2001)}]}, {runs:Array(21).fill(pair)},
    ...[{a:1},{author:'\0'},{id:'\ud800'},{key:42},JSON.parse('{"__proto__":{}}')].map(model=>({runs:[{...pair,model}]}))]){
    assert.throws(()=>core.format(x),/Invalid|limit/i);
  }
});
