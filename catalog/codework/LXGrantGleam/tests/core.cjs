'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {parse, compare, folds, report, limits, decode} = require('../core.js');
const messages = require('../messages.json');
const head = (tags, body='') => '// ==UserScript==\n' +
  tags.map(t=>'// @'+t+'\n').join('') + '// ==/UserScript==\n' + body;
const doc = text => parse(text,'local.user.js');

test('FR1 UTF-8, BOM, CRLF, invalid, empty, binary and limits',()=>{
  assert.equal(decode(Buffer.from('α')), 'α');
  assert.throws(()=>decode(Uint8Array.from([255])),/encoding/);
  assert.throws(()=>doc('  \n'),/empty/);
  assert.throws(()=>doc('x\0y'),/binary/);
  assert.throws(()=>doc('x'.repeat(limits.width+1)),/wide/);
  assert.throws(()=>doc('a\n'.repeat(limits.lines)),/lines/);
  assert.throws(()=>doc('雪'.repeat(limits.bytes/2)),/large/);
  const a=doc('\uFEFF'+head(['name  A &amp; B','name:zh-CN 测试','noframes'],'ok').replaceAll('\n','\r\n'));
  assert.equal(a.status,'ok');
  assert.deepEqual(a.tags.map(x=>[x.key,x.value,x.line]),[['name','A &amp; B',2],['name:zh-CN','测试',3],['noframes','',4]]);
  assert.equal(a.lines[a.end],'ok');
});
test('FR2 only complete leading markers count, body lookalikes stay in text',()=>{
  for(const prefix of ['const s = "x";\n','/*\n','let s = `\n','// ==UserScript== trailing\nx\n','<pre>\n']){
    const a=doc(prefix+head(['grant false']));
    assert.equal(a.status,'missing');
    assert.equal(a.end,0);
    assert.equal(a.tags.length,0);
  }
  for(const text of ['// ==UserScript==\n// @grant false','// ==UserScript==\nlet x\n// ==/UserScript==','// ==UserScript==\n'+head(['grant a'])]){
    assert.equal(doc(text).status,'broken');
    assert.equal(doc(text).end,0);
  }
  const a=doc('// license\n\n'+head(['grant actual'],head(['grant false'])));
  assert.deepEqual(a.tags.map(x=>x.value),['actual']);
  assert.equal(a.tags[0].line,4);
});
test('FR2 exact key/value matching distinguishes duplicates, reorder and scalar change',()=>{
  const x=doc(head(['name X','version 2','match a','grant g','grant g','require a','require b','include x','exclude z','run-at start','__proto__ x']));
  const y=doc(head(['match a','name X','version 3','grant g','require b','require a','exclude z','connect api','run-at end','__proto__ x']));
  const {fields}=compare(x,y);
  const get=k=>fields.find(f=>f.key===k);
  assert.equal(get('name').kind,'same');
  assert.equal(get('match').kind,'same');
  assert.equal(get('require').kind,'order');
  assert.equal(get('grant').kind,'remove');
  assert.equal(get('grant').removed.length,1);
  assert.equal(get('include').kind,'remove');
  assert.equal(get('connect').kind,'add');
  assert.equal(get('version').kind,'edit');
  assert.equal(get('run-at').kind,'edit');
  assert.equal(get('__proto__').kind,'same');
});
test('FR3 raw alignment preserves both sides, blank lines and source numbers',()=>{
  const a=doc(head(['version 1'],'one\ntwo\n\nthree\nfour\n'));
  const b=doc(head(['version 2','grant a'],'one\nTWO\n\nthree\nINS\nfour'));
  const {rows,body}=compare(a,b);
  for(const [k,obj] of [['a',a],['b',b]]){
    assert.deepEqual(rows.map(r=>r[k]).filter(Boolean),obj.lines.map((s,i)=>i+1));
    assert.deepEqual(body.map(r=>r[k]).filter(Boolean),obj.lines.map((s,i)=>i+1).slice(obj.end));
  }
  assert.ok(body.find(r=>r.a===5 && r.b===6 && r.changed));
  assert.ok(body.find(r=>r.a===7 && r.b===8 && !r.changed));
  assert.equal(compare(a,a).rows.some(r=>r.changed),false);
});
test('FR3 folds cover only unchanged context and can be expanded',()=>{
  const a=doc(Array.from({length:42},(_,i)=>'row '+i).join('\n'));
  const {rows}=compare(a,doc(a.lines.join('\n').replace('row 23','new')));
  const ranges=folds(rows);
  assert.equal(ranges.length,2);
  for(const [from,to] of ranges) assert.ok(rows.slice(from,to).every(r=>!r.changed));
  assert.ok(ranges[0][1]<=21 && ranges[1][0]>=26);
});
test('FR3 bounded fallback preserves changed rows for unrelated inputs',()=>{
  const {rows,coarse}=compare(doc('old\n'.repeat(4000)),doc('new\n'.repeat(4000)));
  assert.equal(coarse,true);
  assert.equal(rows.filter(r=>r.changed).length,4000);
});
test('FR4 report contains actual positions, notes, warnings and literal external text',()=>{
  const a=doc(head(['grant a'],'before'));
  const b=doc(head(['require https://example.invalid/&lt;x&gt;'],'after'));
  const out=report(compare(a,b),messages.en,'note 雪');
  for(const s of ['@grant','example.invalid/&lt;x&gt;','- 4 | before','+ 4 | after','note 雪',messages.en.safety]) assert.ok(out.includes(s),s);
  assert.ok(report(compare(a,doc('test')),messages['zh-CN'],'').includes(messages['zh-CN'].missing));
});
test('FR5 only matching English and Simplified Chinese catalogs',()=>{
  assert.deepEqual(Object.keys(messages).sort(),['en','zh-CN']);
  assert.deepEqual(Object.keys(messages.en).sort(),Object.keys(messages['zh-CN']).sort());
});
test('FR2 inserted declarations cannot offset an edited dependency',()=>{
  const a=doc(head(['grant read','require one','run-at idle']));
  const b=doc(head(['grant read','grant write','require two','connect example','run-at start']));
  const {rows}=compare(a,b);
  assert.deepEqual(rows.map(r=>[r.a,r.b]),[[1,1],[2,2],[null,3],[3,4],[null,5],[4,6],[5,7],[6,8]]);
});
test('FR3 randomized repetitions reconstruct both inputs with optimal shared line count',()=>{
  let seed=2026;
  const rand=()=>((seed=seed*16807%2147483647)%21);
  const array=()=>Array.from({length:rand()+1},()=>String(rand()%4));
  for(let k=0;k<180;k++){
    const a=array(),b=array(),dp=new Uint16Array(b.length+1);
    for(const x of a){
      let prev=0;
      for(let i=1;i<=b.length;i++){
        const n=dp[i];
        dp[i]=x===b[i-1]?prev+1:Math.max(dp[i-1],n);
        prev=n;
      }
    }
    const {rows}=compare(doc(a.join('\n')),doc(b.join('\n')));
    assert.deepEqual(rows.map(r=>r.a).filter(Boolean),a.map((v,i)=>i+1));
    assert.deepEqual(rows.map(r=>r.b).filter(Boolean),b.map((v,i)=>i+1));
    assert.equal(rows.filter(r=>!r.changed).length,dp[b.length]);
  }
});
