const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const read=k=>fs.readFileSync(k,'utf8');
test('standalone content policy pins the exact inline program and style',()=>{
  const html=read('LXZoomFennel.html');
  for(const type of ['style','script']){
    const src=html.split('<'+type+'>')[1].split('</'+type+'>')[0];
    const checksum=crypto.createHash('sha256').update(src).digest('base64');
    assert.ok(html.includes(type+"-src 'sha256-"+checksum+"'"));
  }
  assert.ok(!html.includes('unsafe-inline'));
});
test('MIT text follows each standalone delivery',()=>{
  const license=read('LICENSE');
  assert.ok(read('LXZoomFennel.html').includes(license));
  assert.equal(read('extension/LICENSE'),license);
});
