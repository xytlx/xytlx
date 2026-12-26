'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const api = path.resolve(__dirname,'../core.js');
const lib = fs.existsSync(api) ? require(api) : {};
const book = (...cells) => JSON.stringify({nbformat:4, cells, metadata:{note:'META_OMIT'}});
const code = (...outputs) => ({cell_type:'code',source:['SOURCE_','OMIT'],execution_count:876543,outputs});
const out = data => ({output_type:'display_data',data});
const stream = text => ({output_type:'stream',name:'stdout',text});
const text = source => ({cell_type:'markdown',source});
const parse = s => lib.read(s);
const render = cells => lib.report(cells,'zh-CN','').html;

test('serialized report omits disabled fields, metadata and executable payloads',async()=>{
  assert.equal(typeof lib.read,'function','nbformat reader required');
  const cells = await parse(book(text(['# 结果\n','甲']),code(stream(['中','文']),out({
    'text/plain':'后文','text/html':'<script>IGNORE_HTML</script>','image/svg+xml':'IGNORE_SVG'
  })),text('乙')));
  let s = render(cells);
  assert.doesNotMatch(s,/OMIT|876543|IGNORE|<script|<svg|href=/i);
  assert.match(s,/lang="zh-CN"/);
  assert.match(s,/甲[\s\S]*中文[\s\S]*后文[\s\S]*乙/);
  cells[1].show.code = true;
  cells[1].show.output = false;
  s = render(cells);
  assert.match(s,/SOURCE_OMIT/);
  assert.doesNotMatch(s,/876543|中文|后文/);
  cells[1].show.run = true;
  cells[1].show.code = false;
  cells[0].show.output = false;
  s = render(cells);
  assert.match(s,/876543/);
  assert.doesNotMatch(s,/甲|SOURCE_OMIT/);
});
test('hostile text stays inert and non-static bundles are skipped',async()=>{
  const cells = await parse(book(text('# </h1><a href="//invalid">'),code(
    stream('</pre><img src=x onerror=alert(1)>'),
    out({'text/html':'OMIT_HTML','application/javascript':'OMIT_JS','application/json':'OMIT_JSON'}),
    out({'image/png':btoa('<svg/>'),'text/plain':'fallback'}))));
  const s = render(cells);
  assert.doesNotMatch(s,/<a |<img|<svg|<script|OMIT_/i);
  assert.match(s,/&lt;img/);
  assert.match(s,/fallback/);
  assert.equal(cells[1].skipped,2);
});
test('errors start private, empty cells and filters do not change the selection',async()=>{
  const cells = await parse(book(code({output_type:'error',ename:'Oops',evalue:'BAD',traceback:['\x1b[31mTRACE\x1b[0m']}),text('   '),code(),text('Keep')));
  const first = render(cells);
  assert.doesNotMatch(first,/TRACE|BAD/);
  assert.deepEqual(lib.filter(cells,'errors'),[cells[0]]);
  assert.deepEqual(lib.filter(cells,'blank'),[cells[1]]);
  assert.equal(render(cells),first);
  cells[0].show.output = true;
  assert.match(render(cells),/TRACE/);
  assert.doesNotMatch(render(cells),/\x1b/);
  assert.equal(lib.report([], 'en', '').count,0);
});
test('reject malformed or oversized inputs without truncation', async()=>{
  for (const raw of ['{}','{', '{"nbformat":3,"cells":[]}',book(text([{}])),book({cell_type:'code',source:'a',outputs:{}}),book(text('x'.repeat(16*1024*1024))),book(...Array(1001).fill(text('x'))),book(code(...Array(3001).fill(stream('x'))))]) {
    await assert.rejects(parse(raw),/format|size|limit|json/);
  }
  assert.equal((await parse(book(...Array(1000).fill(text('x'))))).length,1000);
  assert.throws(()=>render([{...code(),show:{code:true},kind:'code',source:'&'.repeat(5100000)}]),/limit/);
});
test('exact file and output boundaries, including UTF-8 bytes',async()=>{
  const empty=book();
  const padded=empty.padEnd(lib.maxFile);
  assert.equal((await parse(padded)).length,0);
  await assert.rejects(parse(padded+' '),/size/);
  const row=code(stream('中文'));
  const cells=await parse(book(row));
  const data=lib.report(cells,'zh-CN','');
  assert.equal(Buffer.byteLength(data.html),data.bytes);
  const fill='x'.repeat(24*1048576-data.bytes);
  assert.equal(lib.report(cells,'zh-CN',fill).bytes,24*1048576);
  assert.throws(()=>lib.report(cells,'zh-CN',fill+'a'),/limit/);
});
test('plain fallback, stderr isolation, attachments and unknown MIME never become resources',async()=>{
  const cells=await parse(book(
    {...text('## 本文'),attachments:{'a.png':{'image/png':'DROP_ATT'}}},
    code({output_type:'stream',name:'stderr',text:'DROP_ERR'},stream('DROP_ASSOCIATED')),
    code(out({'text/html':'DROP_HTML','text/plain':['value','123']})),
    code(out({'application/vnd.other+json':{id:'DROP_UNKNOWN'}})),
    {cell_type:'raw',source:'<video src="test"></video>'}));
  assert.doesNotMatch(render(cells),/DROP_|<video/i);
  assert.match(render(cells),/value123/);
  assert.equal(lib.filter(cells,'errors').length,1);
  assert.equal(lib.filter(cells,'blank').length,0);
});
test('fake images and forged dimensions rejected before browser decode',async()=>{
  const large = Buffer.from('89504e470d0a1a0a0000000d494844520000200000002000080200000000000000','hex');
  const largeHeader=Buffer.concat([large,Buffer.from('0000000049444154000000000000000049454e4400000000','hex')]);
  let calls=0;
  const cells = await lib.read(book(code(...[largeHeader.toString('base64'),'!!!',btoa('<svg onload=1/>'),'A'.repeat(4200000)].map(data=>out({'image/png':data})))),async()=>{calls++});
  assert.equal(calls,0);
  assert.equal(cells[0].skipped,4);
  assert.equal(lib.report(cells,'en','').count,0);
});
