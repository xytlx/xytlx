'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { scan, manifest, limits } = require('../adapter/core.cjs');
const { png, image, result, encode } = require('./fixtures.cjs');

test('keep record, physical line, original block and candidate order across JSONL', async () => {
  const input = [JSON.stringify({jsonrpc:'2.0', id:3, result:result({type:'text', text:'x'}, image())}),
    '', '{oops', JSON.stringify(result(image('!!!!'), image()))].join('\r\n');
  const s = await scan(input);
  const m = manifest(s);
  assert.deepEqual(m.images.map(i=>[i.index,i.record,i.line,i.block,i.width,i.height]),
    [[1,1,1,2,3,2],[3,3,4,2,3,2]]);
  assert.deepEqual(m.issues.map(i=>i.code), ['json','base64']);
  assert.equal(m.images[1].file, 'image-003.png');
  assert.deepEqual(Buffer.from(s.images[0].bytes),png());
  assert.ok(!JSON.stringify(m).includes(encode()));
});
test('accept pretty JSON and a list, never follow nested text, params or links', async () => {
  const r=result(image());
  const s=await scan('\ufeff'+JSON.stringify([{params:r},{method:'tools/call',content:r.content},result({type:'text',text:JSON.stringify(r)}),r],null,2));
  assert.equal(s.images.length,1);
  assert.equal(s.images[0].record,4);
  assert.equal(s.images[0].line,null);
  assert.equal((await scan('  ')).issues[0].code,'empty');
});
test('canonical base64, signature, MIME, sizes, integrity and forbidden SVG',async()=>{
  const bad=png(); bad[bad.length-1]^=1;
  const s=await scan(JSON.stringify(result(
    image('YQ== '),image('YR=='),image('abc'),image('data:image/png;base64,'+encode()),
    image(encode(),'image/jpeg'),image(encode(),'image/svg+xml'),image(Buffer.from('<svg/>').toString('base64')),
    image(bad.toString('base64')),image(png(0).toString('base64')),image(png(8193).toString('base64')),
    image(png(5000,5000).toString('base64')),{type:'image',fileName:'secret'},image(png(3,2,true).toString('base64')))));
  assert.equal(s.images.length,0);
  assert.deepEqual(s.issues.map(i=>i.code),['base64','base64','base64','base64','mismatch','type','invalid','invalid','dimensions','dimensions','dimensions','missing','invalid']);
  assert.ok(!JSON.stringify(manifest(s)).includes('secret'));
});
test('budgets reject oversized input, too many records, candidates and bytes',async()=>{
  for (const x of [' '.repeat(limits.input+1), '{}\n'.repeat(limits.records+1), JSON.stringify(result(...Array(limits.blocks+1).fill(image())))])
    await assert.rejects(scan(x),/limit/);
  const big=Buffer.alloc(limits.file+1).toString('base64');
  assert.equal((await scan(JSON.stringify(result(image(big))))).issues[0].code,'size');
});
test('partial failures do not renumber or echo arbitrary data',async()=>{
  const s=await scan(JSON.stringify(result(image('bad'),image(),image('AAAA','text/html'))));
  assert.equal(s.images[0].index,2);
  assert.equal(s.issues.length,2);
  assert.equal(manifest(s).images[0].size,png().length);
});

test('reject malformed RIFF and JPEG containers and preserve the JSONL physical line',async()=>{
  const wrong=Buffer.from('524946460e000000574542505650384c020000002f00','hex');
  const jpeg=Buffer.from('ffd8ffdb0043ffdaff00ffd9','hex');
  const input='\n'.repeat(5000)+JSON.stringify(result(
    image(wrong.toString('base64'),'image/webp'),image(jpeg.toString('base64'),'image/jpeg'),image()));
  const s=await scan(input);
  assert.deepEqual(s.issues.map(x=>x.code),['invalid','invalid']);
  assert.equal(s.images[0].line,5001);
  assert.equal(s.images[0].index,3);
});
test('enforce aggregate decoded pixel budget including valid-header corrupt files',async()=>{
  const block=image(png(4000,4000,true).toString('base64'));
  const s=await scan(JSON.stringify(result(block,block,block,image())));
  assert.deepEqual(s.issues.map(x=>x.code),['invalid','invalid','invalid','pixels']);
});
test('handle one hundred valid images and reject non-image bytes without decoding as text',async()=>{
  const s=await scan(JSON.stringify(result(...Array(100).fill(image()))));
  assert.equal(s.images.length,100);
  assert.equal(manifest(s).images.at(-1).file,'image-100.png');
  const spoof=await scan(JSON.stringify(result(image('PHN2Zy8+','image/webp'))));
  assert.equal(spoof.images.length,0);
});
