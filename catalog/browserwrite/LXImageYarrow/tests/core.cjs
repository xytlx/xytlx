const test = require('node:test');
const assert = require('node:assert/strict');
const api = () => require('../extension/core.js');
const base = 'https://example.org/docs/index';
const scan = (image, url = base) => api().resolveImages({base:url, images:[{alt:null,...image}]});
test('current URL, declared src and candidates remain distinguishable', () => {
  const {rows} = scan({current:base,src:'../image?q=1&n=2',alt:'蓝 / blue',natural:[70,50],
    sets:[{kind:'picture',media:'print',text:'hero.avif 800w, //img.example.org/hi 1600w'},
          {kind:'srcset',text:'a.png, b.png 2x'}]});
  assert.deepEqual(rows.map(r=>r.kind),['currentSrc','src','picture','picture','srcset','srcset']);
  assert.equal(rows[1].url,'https://example.org/image?q=1&n=2');
  assert.equal(rows[2].url,'https://example.org/docs/hero.avif');
  assert.equal(rows[2].media,'print');
  assert.equal(rows[3].url,'https://img.example.org/hi');
  assert.deepEqual(rows[0].natural,[70,50]);
  assert.equal(rows[1].natural,null);
  assert.equal(rows[4].descriptor,'');
  assert.equal(rows[5].alt,'蓝 / blue');
});
test('commas inside URLs, no split of data, skip invalid descriptors', () => {
  const {rows} = scan({sets:[{kind:'srcset',text:
    'data:image/png;base64,a,b 2x, a,b.webp 1.25x, x 1x 2x, xx 0w, invalid bogus, hi.png 640w, last.png'}]});
  assert.deepEqual(rows.map(r=>r.url.split('/').pop()),['a,b.webp','hi.png','last.png']);
});
test('admit HTTP(S) only, excluding embedded credentials, blanks and malformed input', () => {
  for(const src of ['',' ','data:image/svg+xml,x','blob:https://example.org/test','file:///x','javascript:x','https://@a:b@bad.example','https://[']){
    assert.equal(scan({src}).rows.length,0);
  }
  assert.equal(scan({src:'a'},'').missing,1);
  assert.equal(scan({src:base},'').rows[0].alt,null);
});
test('retain duplicate references with independent alt and origin', () => {
  const {rows} = api().resolveImages({base,images:[{src:'a',alt:''},{src:'a',alt:'View 2'}]});
  assert.deepEqual(rows.map(r=>[r.image,r.alt]),[[1,''],[2,'View 2']]);
});
test('bound expansion and reject invalid page URL', () => {
  assert.throws(()=>scan({src:'a'},'javascript:x'),/base/);
  assert.throws(()=>scan({sets:[{kind:'srcset',text:'a 1x, '.repeat(2000)}]}),/limit/);
});
