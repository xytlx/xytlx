'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(__dirname, '../extension/core.js');
const core = require(file);
test('minimal MV3 permissions and declared icon sizes',()=>{
  const manifest=require('../extension/manifest.json');
  assert.deepEqual(manifest.permissions.slice().sort(),['activeTab','storage']);
  assert.equal(manifest.incognito,'not_allowed');
  assert.equal(manifest.manifest_version,3);
  for(const key of ['content_scripts','host_permissions','commands','externally_connectable'])
    assert.equal(manifest[key],undefined);
  for(const [size,name] of Object.entries(manifest.icons)){
    const buf=fs.readFileSync(path.join(__dirname,'../extension',name));
    assert.equal(buf.readUInt32BE(16),+size);
    assert.equal(buf.readUInt32BE(20),+size);
  }
});
const rect = {left:-1536,top:32,width:1536,height:920};
const win = {...rect,id:1,type:'normal',state:'normal'};
const tab = {id:2,windowId:1,active:true,url:'https://paper.test/a'};
test('HTTP(S) only, normalized preview matches opened origin',()=>{
  assert.equal(core.link?.(' HTTPS://Paper.test:8040/x?q=a#y ')?.host,'paper.test:8040');
  assert.equal(core.link('http://127.0.0.1:8081/')?.protocol,'http:');
  assert.equal(core.link('https://例子.test/').hostname,'xn--fsqu00a.test');
  for(const bad of [null,{},'//test','https:site','https:///a','file:///a','edge://settings',
    'chrome://history','mailto:a','ftp://foo','data:,','javascript:alert(1)','blob:https://a/',
    'https://a:b@x','https://@x','https://a\\b','https://a\n.test','https://a/ x','https://a/\u202e','http://x/'+'a'.repeat(8300)])
    assert.equal(core.link(bad),null,String(bad).slice(0,60));
});
test('only active non-private standard web windows',()=>{
  assert.equal(core.eligible?.(win,tab),true);
  for(const w of [{state:'fullscreen'},{type:'popup'},{incognito:true}])
    assert.equal(core.eligible({...win,...w},tab),false);
  for(const t of [{url:'chrome://newtab/'},{active:false},{incognito:true},{windowId:3},{url:undefined},{pendingUrl:'https://new.test'}])
    assert.equal(core.eligible(win,{...tab,...t}),false);
});
test('left and right cover available bounds including negative monitor offsets',()=>{
  const pair=core.layout?.(rect,60);
  assert.deepEqual(pair?.left,{...rect,width:922});
  assert.deepEqual(pair.right,{...rect,left:-614,width:614});
  for(const ratio of [40,50,58,60]){
    const {left,right}=core.layout({...rect,width:1033},ratio);
    assert.equal(left.left+left.width,right.left);
    assert.equal(left.width+right.width,1033);
    assert.ok(Math.min(left.width,right.width)>=420);
  }
  for (const ratio of [NaN,null,39,61,50.5]) assert.equal(core.layout(rect,ratio),null);
  assert.equal(core.layout({...rect,width:700},50),null);
});
test('changed geometry, missing tab or detached tab prevents blind restore',()=>{
  const saved={leftId:1,tabId:2,expected:rect};
  assert.equal(core.guard?.(saved,win,tab),'ready');
  for(const changes of [{left:100},{width:900},{state:'maximized'}])
    assert.equal(core.guard(saved,{...win,...changes},tab),'changed');
  for(const t of [null,{...tab,windowId:3},{...tab,id:5}])
    assert.equal(core.guard(saved,win,t),'gone');
  assert.equal(core.guard(saved,null,tab),'gone');
});
test('progress is bounded and stable on short documents',()=>{
  assert.equal(core.progress?.(140,700,420),0.5);
  assert.equal(core.progress(90,200,200),0);
  assert.equal(core.progress(-30,300,200),0);
  assert.equal(core.progress(600,400,200),1);
});
test('language defaults to English even for invalid stored values',()=>{
  for(const v of [null,'zh','zh-cn',{},'fr','en']) assert.equal(core.language?.(v),'en');
  assert.equal(core.language('zh-CN'),'zh-CN');
});
