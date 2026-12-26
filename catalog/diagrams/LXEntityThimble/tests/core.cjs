'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const api = fs.existsSync(__dirname+'/../src/core.js') ? require('../src/core.js') : {};
const src = [
  'table parent 10 20','key region text','key id int',
  'table child 500 100','key line int','field region text','field parent_id int',
  'link child(region,parent_id) -> parent(region,id)'
].join('\n');
function model(){
  assert.equal(typeof api.parse,'function','definition parser must be available');
  return api.parse(src);
}
test('preserves positions, PK order and compound references in both formats',()=>{
  const m=model();
  assert.deepEqual(m.links,[{from:'child',to:'parent',pairs:[['region','region'],['parent_id','id']]}]);
  assert.equal(m.tables[0].fields[1].pk,true);
  assert.equal(m.tables[1].x,500);
  assert.deepEqual(api.parse(api.define(m)),m);
  assert.deepEqual(api.parse(JSON.stringify(m)),m);
  assert.deepEqual(api.check(m),[]);
});
test('diagnostics distinguish duplicate, absent and incompatible columns',()=>{
  const m=model();
  m.tables[1].fields.push({name:'line',type:'int',pk:false});
  m.tables[0].fields[0].type='uuid';
  m.links[0].pairs[1][1]='gone';
  assert.deepEqual([...new Set(api.check(m).map(i=>i.code))].sort(),['duplicate','missing','type']);
  m.links[0].to='gone';
  assert.ok(api.check(m).some(i=>i.code==='missing'));
  assert.equal(api.trace(m,'child','parent'),null);
});
test('rejects partial keys and duplicate pair members; accepts self references',()=>{
  const m=model();
  m.links[0].pairs.pop();
  assert.equal(api.check(m)[0].code,'key');
  m.links[0].pairs.push(['region','region']);
  assert.ok(api.check(m).some(i=>i.code==='repeat'));
  const s=api.parse('table person 20 30\nkey id int\nfield boss int\nlink person(boss) -> person(id)');
  assert.deepEqual(api.check(s),[]);
  assert.equal(api.routes(s).length,1);
});
test('strict parser rejects malformed or oversized documents and ignores no extra commands',()=>{
  const m=model();
  for(const value of ['CREATE TABLE t (id int);',src+'\nrun file','{','[]','table A\nkey x int\nkey a <svg>',src.replace('region,id','id'),src.replace('child 500','parent 500'),JSON.stringify({...m,script:'a'}),src.replace('parent 10','parent -1'),' '.repeat(1048577)]){
    assert.throws(()=>api.parse(value));
  }
  assert.throws(()=>api.parse(JSON.stringify({...m,tables:[{...m.tables[0],x:'zero'}]})));
  assert.throws(()=>api.parse('table t\nkey x int\n'+Array(100).fill('field f int').join('\n')));
});
test('renames update all references including swaps without cascading changes',()=>{
  const m=model();
  const t=structuredClone(m.tables[0]);
  t.name='zones';
  t.fields[0].name='id'; t.fields[1].name='region';
  api.replace(m,0,t,[0,1]);
  assert.deepEqual(m.links[0],{from:'child',to:'zones',pairs:[['region','id'],['parent_id','region']]});
  assert.deepEqual(api.check(m),[]);
});
test('each compound stroke follows the actual row center after a move',()=>{
  const m=model();
  for(const x of [500,640]){
    m.tables[1].x=x;
    const r=api.routes(m);
    assert.deepEqual(r.map(k=>[k.x1,k.y1,k.y2]),[[x,197,83],[x,231,117]]);
    assert.ok(r.every(k=>k.x2===268 && k.d.includes(String(k.y2))));
  }
});
test('finds an undirected shortest path and skips disconnected nodes',()=>{
  const m=model();
  const extra=api.parse(src+'\ntable event\nkey id int\nfield row int\nlink event(row) -> child(line)\ntable other\nkey id int');
  assert.deepEqual(api.trace(extra,'parent','event'),[0,1]);
  assert.equal(api.trace(extra,'child','other'),null);
  assert.deepEqual(api.trace(m,'parent','parent'),[]);
});
test('layout separates tables and exported vector contains every resolved stroke',()=>{
  const m=model();
  m.tables[0].x=m.tables[1].x; m.tables[0].y=m.tables[1].y;
  api.arrange(m);
  assert.ok(Math.abs(m.tables[1].x-m.tables[0].x)>=258||Math.abs(m.tables[1].y-m.tables[0].y)>148);
  const svg=api.svg(m);
  assert.equal((svg.match(/data-link=/g)||[]).length,2);
  assert.match(svg,/parent_id/);
  assert.doesNotMatch(svg,/<script|foreignObject|href=|onload=/i);
});
test('synthetic store demonstrates a clean multi-hop route and a compound FK',()=>{
  assert.equal(typeof api.sample,'function');
  const m=api.sample();
  assert.deepEqual(api.check(m),[]);
  assert.ok(api.trace(m,'customers','returns').length>=3);
  assert.equal(api.routes(m).length,6);
  assert.deepEqual(api.parse(api.define(m)),m);
});
test('fixing a duplicate does not redirect a valid reference onto the renamed copy',()=>{
  const m=model();
  m.tables[0].fields.push({name:'id',type:'text',pk:false});
  const parent=structuredClone(m.tables[0]);
  parent.fields[2].name='label';
  api.replace(m,0,parent,[0,1,2]);
  assert.equal(m.links[0].pairs[1][1],'id');
  assert.deepEqual(api.check(m),[]);
});
test('empty and Unicode projects are lossless and unknown SQL tokens are refused',()=>{
  assert.deepEqual(api.parse(api.define(api.blank())),api.blank());
  const m=api.parse('table 清单\nkey 编号 int\nfield 数量 decimal(9,2)');
  assert.deepEqual(api.parse(api.define(m)),m);
  assert.throws(()=>api.parse('table 清单\nkey 编号 int; DELETE'));
  assert.throws(()=>api.parse('table Thing\nfield id int\nlink Thing(id) -> Thing(id)\n<script>'));
});
