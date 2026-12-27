'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
function session(){
  const file = path.join(__dirname,'../adapter/core.cjs');
  assert.ok(fs.existsSync(file),'A shared relay must be available');
  const {Relay} = require(file);
  return new Relay();
}
const roles = ['Editor','Research','审校'];
const make = r => r.create_room({name:'Draft 3',roles}).id;
function setup(){
  const r=session(), room=make(r);
  const ask = {room,from:roles[0],to:roles[1],subject:'Grid',text:'  a\nb?  '};
  const q=r.send_question(ask);
  const a=r.reply({room,from:roles[1],parent:q.id,text:'Yes, 20.'});
  const target={room,role:roles[1]};
  return {r,room,ask,q,a,target,packet:r.export_packet(target)};
}
test('role inbox vs thread, reverse route and idempotent receipt',()=>{
  const {r,room,q,a,target}=setup();
  assert.equal(q.text,'  a\nb?  ');
  assert.equal(q.id,q.root);
  assert.deepEqual([a.parent,a.root,a.to],[q.id,q.id,roles[0]]);
  assert.deepEqual(r.inbox(target).messages,[q]);
  assert.deepEqual(r.inbox({...target,view:'all'}).messages,[q,a]);
  const spec={room,from:roles[0],parent:a.id};
  const ack=r.acknowledge(spec);
  assert.deepEqual(r.acknowledge(spec),ack);
  assert.equal(ack.root,q.id);
  assert.deepEqual(r.inbox(target).messages,[q,ack]);
  assert.throws(()=>r.reply({room,from:roles[1],parent:ack.id,text:'more'}),/parent/);
  assert.throws(()=>r.acknowledge({...spec,from:roles[2]}),/recipient/);
  assert.throws(()=>r.reply({...spec,from:roles[1],text:'x'}),/recipient/);
  assert.throws(()=>r.reply({...spec,room:make(r),text:'x'}),/parent/);
});
test('recipient and thread scope do not expose other conversations',()=>{
  const {r,room,ask,q,a,target}=setup();
  r.send_question({...ask,to:roles[2],text:'only C'});
  r.send_question({...ask,subject:'Other'});
  assert.equal(r.export_packet(target).messages.length,3);
  assert.deepEqual(r.export_packet({...target,root:q.id}).messages,[q,a]);
  assert.throws(()=>r.export_packet({...target,role:roles[2],root:q.id}),/thread/);
  assert.equal(r.inbox({...target,role:roles[2],view:'all'}).messages.length,1);
});
test('fresh import, stable replay regardless of key order, conflict rolls back',()=>{
  const {packet,room,q,a,target}=setup(), b=session();
  assert.throws(()=>b.import_packet({room,role:roles[2],packet}),/recipient/);
  assert.throws(()=>b.import_packet({...target,room:'other',packet}),/room/);
  assert.equal(b.list_rooms().rooms.length,0);
  const put = p=>b.import_packet({...target,packet:p});
  assert.equal(put(packet).added,2);
  const rev=Object.fromEntries(Object.entries(q).reverse());
  assert.equal(put({...packet,messages:[rev,a]}).duplicates,2);
  const both=[{...q,id:'extra',root:'extra'}, {...q,text:'changed'}];
  assert.throws(()=>put({...packet,messages:both}),/conflict/);
  assert.equal(b.inbox(target).messages.length,1);
  assert.throws(()=>put({...packet,room:{...packet.room,name:'Other'}}),/conflict/);
  packet.messages[0].text='changed';
  assert.deepEqual(b.inbox(target).messages,[q]);
});
test('reject broken chains, loops, misrouting, unknown keys and wrong types atomically',()=>{
  const {packet,room,q,a,target}=setup();
  const b=session();
  for(const change of [{parent:a.id},{parent:null},{root:'wrong'},{room:'other'},{from:roles[2]},
    {to:roles[2]},{kind:'task'},{at:'today'},{text:[]},{path:'any'},{id:q.id}]){
    assert.throws(()=>b.import_packet({...target,packet:{...packet,messages:[q,{...a,...change}]}}));
  }
  assert.throws(()=>b.import_packet({...target,packet:{...packet,messages:[a]}}));
  assert.throws(()=>b.import_packet({...target,packet:{...packet,messages:[{...q,to:roles[2]}]}}));
  assert.throws(()=>b.import_packet({...target,packet:{...packet,format:'other'}}));
  assert.equal(b.list_rooms().rooms.length,0);
  assert.notEqual(make(b),room);
});
test('validation, capacity and caller isolation',()=>{
  const {r,ask,room}=setup();
  for(const bad of [{from:'x'},{to:roles[0]},{to:2},{text:' '},{text:'x'.repeat(4001)},
    {text:'\u0000'},{text:'\ud800'},{subject:'\n'},{room:'../a'},{extra:1}]){
    assert.throws(()=>r.send_question({...ask,...bad}));
  }
  for(const bad of [['x','X'],['1'],['hello','../b'],['hi',' hi'],[2,3]]){
    assert.throws(()=>r.create_room({name:'T',roles:bad}));
  }
  const options={room,role:roles[0]};
  r.inbox({...options,view:'all'}).messages[0].text='overwrite';
  r.list_rooms().rooms[0].roles.length=0;
  assert.equal(r.inbox({...options,view:'all'}).messages[0].text,ask.text);
  for(let i=0;i<498;i++)r.send_question(ask);
  assert.throws(()=>r.send_question(ask),/limit/);
  for(let i=1;i<16;i++)make(r);
  assert.throws(()=>make(r),/limit/);
});
test('round trip large text remains exportable within data budget',()=>{
  const {r,ask,target}=setup();
  assert.throws(()=>{for(let i=0;i<50;i++)r.send_question({...ask,text:'中'.repeat(4000)});},/limit/);
  const packet=r.export_packet(target);
  assert.ok(Buffer.byteLength(JSON.stringify(packet))<600*1024);
  assert.equal(session().import_packet({...target,packet}).added,packet.messages.length);
});
