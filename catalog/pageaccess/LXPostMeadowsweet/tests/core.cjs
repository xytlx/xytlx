const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, '../extension/core.js');
const core = fs.existsSync(file) && require(file);
const source = [
  '@Reed | 2024-02-29 | A white sail left shore. [image]',
  'Reed | 2024-03-01 | White sail near dock [图片]',
  'Reed | 2024-03-01 | White bright sail near dock [image]',
  'Reed | 2024-03-01 | White sail returned',
  'Reed | 2024-03-02 | White sail returned [image]',
  'Bea | 2024-03-01 | White sail [image]'
].join('\n');
const run = q => core.search(core.parse(source), q).map(r => r.index);
test('dates are inclusive, author ignores @ and excludes near names, phrase stays contiguous', () => {
  assert.ok(core.search, 'Need a working post search');
  const q = {author:'@REED',from:'2024-02-29',to:'2024-03-01',phrase:'white sail',images:true};
  assert.deepEqual(run(q),[0,1]);
  assert.deepEqual(run({...q,exclude:'LEFt, storm'}),[1]);
  assert.deepEqual(run({author:'Re'}),[]);
});
test('all words and each exclusion apply independently', () => {
  assert.deepEqual(run({words:'DOCK white',exclude:'night bright'}),[1]);
  assert.deepEqual(run({words:'white "bright sail" -storm'}),[2]);
  assert.deepEqual(run({words:'"white sail" -shore -returned'}),[1,5]);
});
test('plain blocks retain whitespace, order, duplicates and inert markup', () => {
  const raw = '  <b>A</b> ?.*\nsecond';
  const posts = core.parse(raw+'\n\n'+raw);
  assert.equal(posts.length,2);
  assert.equal(posts[1].raw,raw);
  assert.equal(core.search(posts,{words:'?.*'})[1].index,1);
  assert.equal(core.search(posts,{from:'1999-12-31'}).length,0);
});
test('image marker, Chinese text and pipes inside body', () => {
  const [r]=core.parse('海风 | 2026-05-09 | 海岸线 | 蓝色 [图片]');
  assert.equal(r.image,true);
  assert.equal(r.text,'海岸线 | 蓝色 [图片]');
  assert.equal(core.search([r],{author:'海风',phrase:'海岸线',images:true}).length,1);
});
test('invalid calendar, inverted bounds, blank and excessive input fail explicitly', () => {
  for (const date of ['2025-02-29','2026-13-04','0000-01-01','2026-3-1']) {
    assert.throws(()=>core.parse('A | '+date+' | hello'), /date/);
    assert.throws(()=>run({from:date}), /date/);
  }
  assert.throws(()=>run({to:'2024-01-01',from:'2024-01-02'}),/range/);
  assert.throws(()=>core.parse(' \r\n '),/empty/);
  assert.throws(()=>core.parse('A'.repeat(1000001)),/limit/);
  assert.throws(()=>core.parse('A\n\n'.repeat(1001)),/limit/);
});
test('query projection never serializes incidental data', () => {
  assert.deepEqual(core.query({author:'A',raw:'secret',url:'https://example.invalid/',text:'body'}),
    {words:'',author:'A',from:'',to:'',phrase:'',exclude:'',images:false});
});
