'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=fs.existsSync('extension/core.js') ? require('../extension/core.js') : {};
test('every target is on one page with unambiguous, single-letter keys',()=>{
  for (const n of [0,1,12,13,47,100]) {
    const ids=Array.from({length:n},(_,i)=>i);
    const groups=core.pages?.(ids,12) || [];
    assert.deepEqual(groups.flatMap(g=>g.map(t=>t.item)),ids);
    for(const g of groups) {
      assert.ok(g.length<=12);
      assert.equal(new Set(g.map(t=>t.key)).size,g.length);
      for(const {key} of g) assert.match(key,/^[A-Z]$/);
    }
  }
});
test('keys ignore editing, modifiers, composition, repeats and unrelated commands',()=>{
  assert.equal(core.command?.({key:'a'}),'A');
  for (const flag of ['metaKey','ctrlKey','shiftKey','altKey','isComposing','repeat','defaultPrevented'])
    assert.equal(core.command({key:'a',[flag]:true}),null);
  for(const key of ['Tab','Enter',' ','1','Process','中'])assert.equal(core.command({key}),null);
  assert.equal(core.command({key:'a',keyCode:229}),null);
  assert.equal(core.command({key:'a'},true),null);
  assert.equal(core.command({key:'Escape'}),'Escape');
});
test('manual English and Chinese only, invalid and absent choices fall back',()=>{
  for(const v of ['zh','ZH-CN','en',undefined,true,'fr']) assert.equal(core.language?.(v),'en');
  assert.equal(core.language('zh-CN'),'zh-CN');
});
test('imports inert pairs with line errors and no silent truncation',()=>{
  assert.deepEqual(core.parse?.('Rain | A | B\r\n\n云|<script>'),{items:[['Rain','A | B'],['云','<script>']]});
  assert.deepEqual(core.parse('Rain|sky\nBad'),{error:'format',line:2});
  for(const text of ['','   ','|x','a|','a'.repeat(81)+'|b','a|'+'b'.repeat(601),'a|b\n'.repeat(101)])
    assert.ok(core.parse(text).error);
});
test('dense targets keep keycaps inside the viewport and apart from the toolbar',()=>{
  const boxes=[{x:0,y:0,w:640,h:64}];
  for(let i=0;i<12;i++){
    const r=core.place?.({left:2,right:18,top:12,bottom:25},boxes,640,350);
    assert.ok(r && r.x>=0 && r.y>=0 && r.x+r.w<=640 && r.y+r.h<=350);
    for (const b of boxes) assert.ok(r.x>=b.x+b.w||r.y>=b.y+b.h||r.x+r.w<=b.x||r.y+r.h<=b.y);
    boxes.push(r);
  }
});
