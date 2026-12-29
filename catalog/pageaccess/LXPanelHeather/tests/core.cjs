const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const api = () => {
  assert.ok(fs.existsSync('extension/core.js'), 'The shared keyboard engine must be present');
  return require('../extension/core.js');
};
const box = {x:120, y:100, left:20, top:40, w:90, h:60};
test('arrows step and clamp without changing the other axis', () => {
  const {move}=api();
  assert.deepEqual(move(box,'ArrowDown'),[20,88]);
  assert.deepEqual(move(box,'ArrowLeft'),[0,40]);
  assert.deepEqual(move({...box,y:0,top:0},'ArrowDown'),[20,0]);
  assert.deepEqual(move({...box,x:0,left:0},'ArrowRight'),[0,40]);
});
test('page and edge keys prefer vertical, horizontal panes use width', () => {
  const {move}=api();
  assert.deepEqual(move(box,'PageDown'),[20,94]);
  assert.deepEqual(move(box,'PageUp'),[20,0]);
  assert.deepEqual(move(box,'End'),[20,100]);
  const line={...box,y:0,top:0};
  assert.deepEqual(move(line,'PageDown'),[101,0]);
  assert.deepEqual(move(line,'End'),[120,0]);
  assert.deepEqual(move(line,'Home'),[0,0]);
});
test('RTL native negative scroll range',()=>{
  const {move}=api(), rtl={...box,rtl:true,left:0,y:0,top:0};
  assert.deepEqual(move(rtl,'ArrowLeft'),[-48,0]);
  assert.deepEqual(move(rtl,'End'),[-120,0]);
  assert.deepEqual(move({...rtl,left:-120},'Home'),[0,0]);
});
test('only opt-in keys, no composition or modifiers',()=>{
  const {command}=api();
  for(const evt of [{isComposing:true},{keyCode:229},{ctrlKey:true},{altKey:true},{metaKey:true},{shiftKey:true}])
    assert.equal(command({key:'ArrowUp',...evt}),null);
  assert.equal(command({key:'a'}),null);
  assert.equal(command({key:'Tab',shiftKey:true}),'previous');
  assert.equal(command({key:'Tab'}),'next');
  assert.equal(command({key:'Escape'}),'exit');
});
test('only real auto and scroll overflow counts',()=>{
  const {range}=api();
  assert.equal(range('auto',60,60),0);
  assert.equal(range('scroll',61,60),1);
  for(const mode of ['visible','clip','hidden']) assert.equal(range(mode,700,10),0);
});
test('language is an allowlist, no implicit default write',()=>{
  const {language}=api();
  for (const val of [null,1,'zh','fr','en',undefined]) assert.equal(language(val),'en');
  assert.equal(language('zh-CN'),'zh-CN');
});
test('MV3 with temporary permissions only',()=>{
  assert.ok(fs.existsSync('extension/manifest.json'),'missing installable extension');
  const m=require('../extension/manifest.json');
  assert.equal(m.manifest_version,3);
  assert.equal(m.version,'0.1.1');
  assert.deepEqual(m.permissions.sort(),['activeTab','scripting']);
  for(const k of ['host_permissions','background','content_scripts','commands','content_security_policy'])
    assert.equal(m[k],undefined);
  for(const [s,file] of Object.entries(m.icons)){
    const bytes=fs.readFileSync('extension/'+file);
    assert.equal(bytes.readUInt32BE(16),+s);
    assert.equal(bytes.readUInt32BE(20),+s);
  }
});
