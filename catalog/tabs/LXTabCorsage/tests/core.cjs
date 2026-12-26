const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const C = fs.existsSync('extension/core.js') ? require('../extension/core.js') : {};
const state = () => ({
  version:1,
  groups:[{id:3,title:'Plan',color:'blue',collapsed:false},{id:6,title:'Plan',color:'red',collapsed:true}],
  tabs:[{id:1,group:-1,pinned:true,selected:false},{id:2,group:3,pinned:false,selected:true},
        {id:3,group:6,pinned:false,selected:false},{id:4,group:-1,pinned:false,selected:true}]
});
test('MV3 action and no site access',()=>{
  assert.ok(fs.existsSync('extension/manifest.json'),'a real extension manifest is required');
  const m=require('../extension/manifest.json');
  assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions.sort(),['storage','tabGroups']);
  assert.equal(m.commands._execute_action.suggested_key.default,'Alt+Shift+G');
  for(const k of ['host_permissions','content_scripts','optional_permissions']) assert.ok(!m[k]);
});
test('plan round trip and case insensitive duplicate names',()=>{
  assert.ok(C.parse,'must validate plans');
  let f=state();
  assert.deepEqual(C.parse(JSON.stringify(f)),f);
  assert.deepEqual(C.filter(f,' pL ').map(g=>g.id),[3,6]);
});
test('reject invalid plans and split groups',()=>{
  assert.ok(C.parse);
  for (let breakIt of [
    f=>f.tabs[0].group=3, f=>f.tabs[3].group=3, f=>f.groups[1].id=3, f=>f.tabs[2].id=2,
    f=>f.groups[0].color='url(bad)',f=>f.groups[0].title='x'.repeat(81),f=>f.groups[0].title=' ',
    f=>f.tabs[3].group=55, f=>f.version=2, f=>f.tabs[0].selected='false', f=>f.tabs=[],
    f=>f.tabs[1].url='unused', f=>f.groups[1].collapsed=0, f=>f.groups[0].id=-1
  ]) { const f=state();breakIt(f);assert.throws(()=>C.parse(JSON.stringify(f))); }
});
test('move only highlights, remove emptied source, preserve user input and original snapshot',()=>{
  assert.ok(C.change);
  let f=state(), t=C.change(f,{op:'add',id:6});
  assert.deepEqual(t.tabs.map(b=>b.group),[-1,6,6,6]);
  assert.deepEqual(t.groups.map(g=>g.id),[6]);
  assert.equal(t.groups[0].collapsed,false);
  let n=C.change(f,{op:'new',title:'纸 <b>',color:'cyan'});
  assert.equal(n.groups.find(g=>g.color==='cyan').title,'纸 <b>');
  assert.equal(n.tabs.find(t=>t.id===2).group,n.tabs.find(t=>t.id===4).group);
  assert.deepEqual(f,state());
  assert.deepEqual(C.parse(JSON.stringify(n)),n);
});
test('reject invalid, stale, shared and pinned batch without modifying source',()=>{
  assert.ok(C.guard);
  let f=state();
  assert.throws(()=>C.guard(f,{op:'edit',id:88,title:'x',color:'red'}),/stale/);
  assert.throws(()=>C.guard(f,{op:'edit',id:6,title:' ',color:'red'}),/name/);
  f.tabs[0].selected=true;
  assert.throws(()=>C.guard(f,{op:'add',id:6}),/pinned/);
  f=state();f.groups[0].shared=true;
  assert.throws(()=>C.guard(f,{op:'add',id:6}),/shared/);
  f=state();f.tabs.forEach(t=>t.selected=false);
  assert.throws(()=>C.guard(f,{op:'new',title:'X',color:'blue'}),/pick/);
});
test('snapshot comparison catches renames, missing or newly pinned tabs, new selection',()=>{
  assert.ok(C.same);
  for(const mutate of [f=>f.groups[1].title='Else',f=>f.tabs.pop(),f=>f.tabs[1].pinned=true,f=>f.tabs[2].selected=true]) {
    let f=state();mutate(f);assert.equal(C.same(state(),f),false);
  }
  let f=state();f.tabs[2].selected=true;
  assert.ok(C.same(state(),f,true));
});
