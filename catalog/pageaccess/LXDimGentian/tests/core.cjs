const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const file=n=>path.join(__dirname,'..',n);
const core=fs.existsSync(file('extension/core.js'))?require(file('extension/core.js')):{};
test('brightness is bounded and additive to page filters',()=>{
  assert.equal(core.filter?.('contrast(2)',42),'contrast(2) brightness(42%)');
  assert.equal(core.filter('none',0),'brightness(10%)');
  assert.equal(core.filter('sepia(1)',110),'sepia(1)');
  assert.equal(core.filter('none',100),'none');
});
test('language never follows system and tolerates storage exceptions',async()=>{
  assert.equal(await core.language?.(()=>{throw Error()}),'en');
  assert.equal(await core.language(()=>Promise.reject(Error())),'en');
  for(const code of ['en','fr',null,{},'zh-CN'])assert.equal(await core.language(()=>code),code==='zh-CN'?code:'en');
});
test('export reflects settings, exemptions and language without names',()=>{
  assert.match(String(core.notes?.('zh-CN',32,62,false,false)),/亮度/);
  assert.match(core.notes('en',32,62,false,true),/brightness\(32%\)/);
  assert.doesNotMatch(core.notes('en',32,62,true,true),/brightness\(32%\)/);
  assert.doesNotMatch(core.notes('en',32,62,true,true),/background-blend-mode/);
  assert.match(core.notes('zh-CN',32,62,false,true),/0\.38/);
});
test('MV3 scope and assets',()=>{
  assert.ok(fs.existsSync(file('extension/manifest.json')));
  const m=require(file('extension/manifest.json'));
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting','storage']);
  for(const key of ['host_permissions','content_scripts','optional_permissions','externally_connectable'])assert.equal(m[key],undefined);
  for(const [px,n] of Object.entries(m.icons))assert.equal(fs.readFileSync(file('extension/'+n)).readUInt32BE(16),+px);
});
test('offline product is self-contained',()=>{
  const html=file('LXDimGentian.html');
  assert.ok(fs.existsSync(html));
  const source=fs.readFileSync(html,'utf8');
  assert.match(source,/connect-src 'none'/);
  assert.doesNotMatch(source,/<script[^>]+src=|https?:\/\/(?!www.w3.org)/i);
});
