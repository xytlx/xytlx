'use strict';
const test = require('node:test');
const a = require('node:assert/strict');
const B = require('../adapter/core.cjs');
const csv = '\ufeffref,text,flag\r\n001,"海,\r\n""blue""",=1+1\r\n002,salt,ok\r\n003,a,+4\r\n004,b,c\r\n005,c,d\r\n006,d,e';
const opts = {id:'ref',text:'text',model:'model-test',limit:2};
const build = (extra={}) => B.prepare(B.parse(csv,'csv'),{...opts,...extra});
const lines = items => items.map(x=>JSON.stringify(x)).join('\n')+'\n';
const ok = (id,text='yes')=>({custom_id:id,response:{status_code:200,body:{choices:[{message:{content:text}}]}},error:null});
const err = id=>({custom_id:id,error:{code:'batch_expired',message:'expired'},response:null});
const fails = (code,fn)=>a.throws(fn,e=>e.code===code && B.message(e,'zh-CN')!==B.message(e,'en'));
test('CSV BOM, CRLF, embedded newline and double quote, exact POST wire shape',()=>{
  const b=build();
  a.equal(b.rows[1].line,4);
  a.deepEqual(JSON.parse(b.parts[0].data.split('\n')[0]),{custom_id:'001',method:'POST',url:'/v1/chat/completions',
    body:{model:'model-test',messages:[{role:'user',content:'海,\r\n"blue"'}]}});
  a.deepEqual(b.parts.map(p=>p.count),[2,2,2]);
  a.equal(b.rows[2].part,2);
  a.deepEqual(B.restore(JSON.stringify(b.map)),b);
});
test('JSONL optional IDs, nested data, own fields, Responses input',()=>{
  const raw=B.parse('{"title":"a\\nb","meta":[2],"__proto__":"data"}\n{"title":"乙"}','jsonl');
  const b=B.prepare(raw,{text:'title',model:'m',endpoint:'responses',id:''});
  a.equal(b.rows[0].id,'row-000001');
  a.equal(b.rows[0].source.__proto__,'data');
  a.deepEqual(b.rows[0].request.body,{model:'m',input:'a\nb'});
  a.equal(b.rows[0].request.url,'/v1/responses');
  a.equal(B.prepare(B.parse('{"id":13,"text":"a"}','jsonl'),{id:'id',text:'text',model:'m'}).rows[0].id,'13');
  fails('field',()=>B.prepare(raw,{text:'toString',model:'m'}));
});
test('exact UTF-8 with LF and cap equals, one byte below, excessive and invalid caps',()=>{
  const b=build(), n=Buffer.byteLength(b.parts[0].data);
  a.equal(b.parts[0].bytes,n);
  a.equal(build({limit:6,bytes:n}).parts[0].count,2);
  a.equal(build({bytes:n-1}).parts[0].count,1);
  fails('large',()=>build({bytes:b.rows[0].bytes-1}));
  for(const o of [{limit:0},{limit:1.5},{limit:50001},{bytes:200000001},{bytes:NaN}]) fails('caps',()=>build(o));
});
test('invalid sources and IDs halt instead of silently dropping a row',()=>{
  for(const [s,code] of [['x,x\na,b','header'],['x,b\na','width'],['x\n"abc','quote'],['x\n"a"b','quote'],['x\nx"','quote'],['','empty']]) fails(code,()=>B.parse(s,'csv'));
  for(const s of ['{} \n{','[]','null','{"x":1,"x":2}','{"id":9007199254740993}']) fails('json',()=>B.parse(s,'jsonl'));
  for(const id of ['',' a','a\nb','a\tb',{},false,'x'.repeat(129)]) fails('id',()=>B.prepare(B.parse(lines([{id,text:'ok'}]),'jsonl'),{...opts,id:'id'}));
  fails('duplicate',()=>B.prepare(B.parse('ref,text\nx,a\nx,b','csv'),opts));
  fails('prompt',()=>B.prepare(B.parse('ref,text\nk, ','csv'),opts));
  fails('model',()=>build({model:' a b'}));
  fails('endpoint',()=>build({endpoint:'other'}));
  const b=build(); b.map.rows[0].id='altered';
  fails('map',()=>B.restore(JSON.stringify(b.map)));
  fails('map',()=>B.restore('[]'));
});
test('out of order, multiple files, duplicate quarantine, unknown, bad lines and selective retry',()=>{
  const b=build();
  const m=B.match(b,[lines([ok('002','@output'),ok('001','=cmd'),ok('003'),ok('absent')]),lines([err('003'),err('005'),
    {custom_id:'006',response:{status_code:429,body:{error:{message:'rate'}}}},ok('absent')])+'bad\n{}\n']);
  a.deepEqual(m.rows.map(r=>r.status),['success','success','duplicate','missing','failed','failed']);
  a.equal(m.rows[0].value,'=cmd');
  a.deepEqual(m.unknown.map(x=>x.id),['absent']);
  a.deepEqual(m.duplicates.map(x=>x.id),['003','absent']);
  a.deepEqual(m.invalid.map(x=>[x.file,x.line]),[[2,5],[2,6]]);
  const retry=B.retry(b,m,['006']);
  a.equal(retry.rows.length,1);
  a.deepEqual(retry.rows[0].request,b.rows[5].request);
  a.deepEqual(B.restore(JSON.stringify(retry.map)).rows,retry.rows);
  for(const ids of [['002'],['003'],['004'],['absent'],['006','006'],[]]) fails('selection',()=>B.retry(b,m,ids));
  const report=B.reports(m);
  a.equal(JSON.parse(report['joined.jsonl'].split('\n')[0]).source.flag,'=1+1');
  a.equal(JSON.parse(report['issues.json']).invalid.length,2);
  for(const x of ['=1+1','=cmd','@output','+4']) a.ok(report['joined.csv'].includes('"'+String.fromCharCode(39)+x+'"'));
});
test('standard count cap, generated ID preserved after selected retry',()=>{
  const rows=Array.from({length:50001},(_,i)=>({line:i+1,source:{t:'水🌊'}}));
  const b=B.prepare({fields:['t'],rows},{model:'demo',text:'t'});
  a.deepEqual(b.parts.map(p=>p.count),[50000,1]);
  a.equal(b.parts[0].bytes,Buffer.byteLength(b.parts[0].data));
  const m=B.match(b,[lines([err('row-050001')])]);
  a.equal(B.retry(b,m,['row-050001']).rows[0].id,'row-050001');
});
test('malformed maps and ambiguous failure shapes cannot create a retry',()=>{
  const b=build(),m=structuredClone(b.map);
  const r=B.match(b,[lines([{custom_id:'001',error:{message:{toString:'bad'}}},{custom_id:'002',error:{code:[]}},
    {custom_id:'003',error:{message:'expired'}},{custom_id:'003',response:{}}])]);
  a.equal(r.invalid.length,3);
  a.equal(r.rows[2].status,'duplicate');
  a.equal(r.rows.filter(x=>x.status==='failed').length,0);
  delete m.options.endpoint;fails('map',()=>B.restore(JSON.stringify(m)));
});
test('protect CSV headers and whitespace formula prefixes, no HTML interpretation',()=>{
  const b=B.prepare(B.parse('ref,text,@sum\n-1,  =3+5,"<b>"','csv'),opts);
  const report=B.reports(B.match(b,[lines([ok('-1','\t+2')])]));
  for(const s of ["'-1","'  =3+5","'\t+2",'<b>']) a.ok(report['joined.csv'].includes(s));
});
test('Responses output, malformed envelope, incomplete body and empty output',()=>{
  const b=build({endpoint:'responses'});
  const m=B.match(b,[lines([{custom_id:'001',response:{status_code:200,body:{output:[{content:[{type:'output_text',text:'水'}]}]}}},
    {custom_id:'002',response:{}},{custom_id:'003',response:{status_code:200,body:{status:'failed',error:{message:'bad'}}}},
    {custom_id:'004',response:{status_code:200,body:{status:'incomplete'}}}])]);
  a.equal(m.rows[0].value,'水');a.equal(m.invalid.length,1);
  a.equal(m.rows[2].status,'failed');a.equal(m.rows[3].status,'failed');
  a.equal(B.match(b,['']).rows.filter(x=>x.status==='missing').length,6);
});
