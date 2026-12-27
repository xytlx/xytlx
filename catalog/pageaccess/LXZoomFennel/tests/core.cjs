const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = () => require('../extension/core.js');
const lens = (w=2000,h=1000) => core().lens(w,h,1000,600);
test('fit uses a single intrinsic scale even for a very tall image', () => {
  const v=lens(60,12000);
  assert.equal(v.s,.05);
  assert.equal(v.width,3);
  assert.equal(v.height,600);
  assert.equal(v.x,498.5);
});
test('fit fills available space for small icons and 100% restores intrinsic size', () => {
  const v=lens(120,100);
  assert.equal(v.s,6);
  v.actual();
  assert.deepEqual([v.width,v.height],[120,100]);
});
test('actual pixels and reset recover the initial view', () => {
  const v=lens();
  v.actual();
  assert.deepEqual([v.width,v.height,v.x,v.y],[2000,1000,-500,-200]);
  v.pan(90,500);
  v.fit();
  assert.deepEqual([v.x,v.y,v.s],[0,50,.5]);
});
test('zoom around the pointer preserves image coordinates away from bounds', () => {
  const v=lens();
  const world = () => [(320-v.x)/v.s,(275-v.y)/v.s];
  const old=world();
  v.zoom(2,320,275);
  assert.deepEqual(world(),old);
});
test('cannot pan the image away or exceed zoom limits', () => {
  const v=lens();
  v.zoom(90); v.pan(1e6,-1e6);
  assert.deepEqual([v.s,v.x,v.y],[16,0,600-v.height]);
  v.zoom(.000001);
  assert.ok(v.s>0 && v.x>=0 && v.y>=0);
});
test('resize maintains center of a magnified image and follows fit when fitted', () => {
  const v=lens();
  v.resize(800,500);
  assert.equal(v.s,.4);
  v.actual(); v.pan(20,20); v.resize(640,480);
  assert.deepEqual([320-v.x,240-v.y],[980,480]);
});
test('reject bad coordinates, dimensions and non-finite scales', () => {
  assert.throws(()=>lens(0,10));
  const v=lens();
  v.zoom(NaN); v.pan(Infinity,NaN);
  assert.deepEqual([v.x,v.y,v.s],[0,50,.5]);
});
test('language is opt-in, English is fallback, translations are paired', () => {
  const {language,messages}=core();
  for(const key of [null,undefined,'zh','ZH-CN','fr','en'])assert.equal(language(key),'en');
  assert.equal(language('zh-CN'),'zh-CN');
  for(const pair of Object.values(messages)){
    assert.equal(pair.length,2);
    assert.ok(pair.every(s=>s.trim()));
  }
});
test('only requested MV3 capabilities and real icons', () => {
  const mv=require('../extension/manifest.json');
  assert.equal(mv.manifest_version,3);
  assert.deepEqual(mv.permissions.sort(),['activeTab','scripting','storage']);
  for(const k of ['content_scripts','host_permissions','background','commands','content_security_policy']) assert.ok(!(k in mv));
  for(const size of [16,32,48,128]){
    const png=fs.readFileSync(path.join(__dirname,'../extension',mv.icons[size]));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[size,size]);
  }
});
