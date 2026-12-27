const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ext = path.resolve(__dirname,'../extension');
const manifest = JSON.parse(fs.readFileSync(path.join(ext,'manifest.json'),'utf8'));
for (const size of [16,32,48,128]) {
  test('extension and toolbar use a native '+size+' x '+size+' PNG', () => {
    const file = size+'.png';
    assert.equal(manifest.icons[size],file);
    const data = fs.readFileSync(path.join(ext,file));
    assert.equal(data.subarray(0,16).toString('hex'),'89504e470d0a1a0a0000000d49484452');
    assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[size,size],file);
    assert.equal(manifest.action.default_icon?.[size],file);
  });
}
const api = require('node:fs').existsSync('./extension/core.js') ? require('../extension/core.js') : {};
test('reference drops search and hash, including URLs echoed in headings', () => {
  assert.deepEqual(api.ref('https://notes.example/a?a=secret#b','  Sky   Notes '),
    {title:'Sky Notes',host:'notes.example',url:'https://notes.example/a'});
  for (const title of ['https://notes.example/a?id=private','Notes ?id=private','A #private']) {
    assert.doesNotMatch(JSON.stringify(api.ref('https://notes.example/a?id=private',title)), /private/);
  }
});
test('no local schemes, credentials, control characters or missing title', () => {
  for (const s of ['//x','https://user:pass@x.test/','javascript:alert(1)','file:///test','data:text/plain,x','https://x\n.test','https://x.test\\@y']) {
    assert.equal(api.ref(s,'Title'), null);
  }
  assert.equal(api.ref('https://x.example/',' '),null);
});
test('plain, Markdown, TSV and URL-first lines remain in order', () => {
  const data = 'A plain title https://a.example/a?id=hidden#frag\r\n[長河](https://b.example/path)\nhttps://b.example/other | Two\nFinal\tHTTP://c.example\nhttps://d.example';
  const {items,skipped} = api.parse(data);
  assert.deepEqual(items.map(i=>i.title),['A plain title','長河','Two','Final','d.example']);
  assert.equal(skipped,0);
  assert.doesNotMatch(api.draft(items),/hidden|frag/);
  assert.deepEqual(api.parse(api.draft(items)).items,items);
});
test('invalid rows are counted and bounded', () => {
  assert.equal(api.parse('No links\n\nhttps://bad:pass@a.test X\nX https://a.test https://b.test').skipped,3);
  assert.throws(()=>api.parse('x'.repeat(200001)),RangeError);
  assert.throws(()=>api.parse('A https://x.test\n'.repeat(501)),RangeError);
});
test('language is explicit and closed',()=>{
  for(const v of [null,undefined,'zh','fr','en-US','',{}]) assert.equal(api.language(v),'en');
  assert.equal(api.language('zh-CN'),'zh-CN');
});
