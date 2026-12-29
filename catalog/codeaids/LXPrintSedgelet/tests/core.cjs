'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = path.resolve(__dirname, '..');
const core = fs.existsSync(path.join(base,'adapter/core.cjs')) ? require('../adapter/core.cjs') : {};
const file = (text, extra) => ({name:'a.js',text,...extra});
const job = (text,opts={}) => core.paginate({files:[file(text)],...opts});
const rows = r => r.pages.flatMap(p => p.rows).filter(x=>x.kind==='code');

test('original numbers, inclusive disjoint ranges, CRLF, blank lines, tabs and offsets',()=>{
  assert.equal(typeof core.paginate,'function');
  const r = job('',{files:[file('a\r\nb\tc\r\n\r\nd\re',{start:10,ranges:'11-12, 14'})]});
  assert.deepEqual(rows(r).map(x=>[x.line,x.raw]),[[11,'b\tc'],[12,''],[14,'e']]);
  assert.equal(rows(r)[0].display,'b   c');
  assert.equal(r.lineCount,3);
  assert.deepEqual(r.index[0].spans.map(x=>[x.from,x.to]),[[11,12],[14,14]]);
  assert.equal(rows(job('a\n')).length,2);
});
test('file boundaries, repeated labels, page budget, distinct duplicate names',()=>{
  const files=[file('x'),file('a\nb')];
  const spread=job('',{files});
  assert.equal(spread.pages.length,2);
  assert.equal(spread.index[1].spans[0].file,1);
  const joined=job('',{files,separate:false,numbers:false});
  assert.equal(joined.pages.length,1);
  assert.equal(joined.pages[0].rows.filter(x=>x.kind==='file').length,2);
  assert.equal(joined.index[0].spans.length,2);
  for(const paper of ['Letter','A4'])for(const size of [9,12,14]){
    const r=job('abc\n'.repeat(260),{paper,size});
    assert.equal(r.pages.length,r.index.length);
    assert.equal(rows(r).length,261);
    assert.ok(r.pages.every(p=>p.rows.length<=r.capacity&&p.rows[0].kind==='file'&&p.rows.length>1));
    assert.equal((core.html(r).match(/<article /g)||[]).length,r.pages.length);
  }
});
test('wrap keeps graphemes, source bytes and long cross-page line index',()=>{
  const text='中👩‍💻e\u0301\t'.repeat(1200);
  const r=job(text,{size:14,paper:'Letter'});
  assert.ok(r.pages.length>=2);
  assert.equal(rows(r).map(x=>x.raw).join(''),text);
  assert.ok(rows(r).every((x,i)=>x.part===i && x.cells<=r.columns && !/^[\u0301\u200d💻]/u.test(x.raw)));
  assert.ok(r.index.every(p=>p.spans[0].from===1&&p.spans[0].to===1));
  assert.throws(()=>job(text,{wrap:false}),/wrap/i);
});
test('untrusted code remains inert, neutral data has no unselected text',()=>{
  const evil='</style><script>alert(1)</script><img src=x onerror=alert(1)>';
  const r=job('',{lang:'zh-CN',files:[file('PRIVATE\n'+evil,{name:evil,ranges:'2'})],header:evil});
  const html=core.html(r);
  assert.doesNotMatch(html,/<script|<img|PRIVATE/i);
  assert.doesNotMatch(JSON.stringify(r),/PRIVATE/);
  assert.match(html,/lang="zh-CN"/); assert.match(html,/&lt;/);
  assert.match(html,/Content-Security-Policy/);
});
test('invalid configurations and resource limits fail explicitly',()=>{
  for(const ranges of ['0','3','2-1','1-2,2','1,','1.2','9'.repeat(18)])assert.throws(()=>job('',{files:[file('a\nb',{ranges})]}),/range/i);
  for(const opts of [{lang:'de'},{size:9.5},{files:[]},{numbers:1},{paper:'Legal'},{wrap:null},{other:7},{files:[file('x',{start:0})]},{files:[file('x',{path:'a'})]},{files:[file('\0')]},{files:Array(21).fill(file('hi'))}])assert.throws(()=>job('x',opts));
  assert.throws(()=>job('x'.repeat(200001)),/200/);
  assert.throws(()=>job('\n'.repeat(18000)),/200/);
  assert.throws(()=>job('a',{lang:'zh-CN',files:[file('a',{ranges:'2'})]}),/行/);
});
test('page boundaries never strand labels, even in a nearly full combined job',()=>{
  for(const paper of ['A4','Letter'])for(let size=9;size<=14;size++){
    const cfg={paper,size,separate:false};
    const {capacity}=job('a',cfg);
    for(const delta of [0,1,2,3]){
      const n=capacity-1-delta;
      const r=job('',{...cfg,files:[file(Array(n).fill('one').join('\n')),file('two\nthree')]});
      assert.equal(r.pages.length,delta>=3?1:2);
      assert.equal(r.lineCount,n+2);
      assert.ok(r.pages.every(p=>p.rows.at(-1).kind==='code'&&p.rows.length<=r.capacity));
      assert.equal(rows(r).at(-1).raw,'three');
    }
  }
});

test('line number remains identifiable on every page of one wrapped line',()=>{
  const r=job('',{files:[file('w'.repeat(10000),{start:482})]});
  assert.ok(r.pages.length>=3);
  for(const page of r.pages)assert.match(core.sheet(r,page),/<span class="gutter">482<\/span>/);
});

test('rebuild is reproducible, locale keys match',()=>{
  const read=()=>fs.readFileSync(path.join(base,'LXPrintSedgelet.html'));
  const original=read();
  require('node:child_process').execFileSync(process.execPath,[path.join(base,'build.cjs')],{cwd:__dirname});
  assert.deepEqual(read(),original);
  const strings=require('../web/messages.json');
  assert.deepEqual(Object.keys(strings.en).sort(),Object.keys(strings['zh-CN']).sort());
});
