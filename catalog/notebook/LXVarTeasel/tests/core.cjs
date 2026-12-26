'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../adapter/core.cjs');
const rec = (name, bytes=42) => ({name, type:'list', bytes, length:2, shape:null});
const snap = (...variables) => ({format:'lxvar/1', skipped:0, variables});
const read = x => core.parse(JSON.stringify(x));
test('A to B records direction, changed fields, counts, skip information and exact names', () => {
  const before = {...snap(rec('same'),rec('old'),rec('x'),rec('constructor')),skipped:2};
  const after = snap(rec('same'),rec('新'),{...rec('x',99),type:'tuple',length:3},rec('constructor'));
  const result = core.compare(read(before),read(after));
  assert.equal(result.format,'lxvar-diff/1');
  assert.deepEqual(result.counts,{same:2,changed:1,added:1,removed:1});
  assert.deepEqual(result.skipped,[2,0]);
  assert.deepEqual(result.changes.map(x=>[x.name,x.state,x.delta]),
    [['old','removed',-42],['x','changed',57],['新','added',42]]);
  assert.deepEqual(result.changes[1].fields,['type','length','bytes']);
  assert.equal(result.changes[2].before,null);
  assert.deepEqual(result.changes[1].after,after.variables[2]);
  assert.deepEqual(core.compare(read(after),read(after)).changes,[]);
});
test('shape alone counts and negative space remains empty', () => {
  const a = {...rec('v'),type:'memoryview',shape:[2,3,4]};
  const b = {...a,shape:[2,4,3]};
  assert.deepEqual(core.compare(read(snap(a)),read(snap(b))).changes[0].fields,['shape']);
  assert.equal(core.rows(read(snap()),read(snap())).length,0);
});
test('reject unknown fields and values, invalid shapes, names, duplicates and unsafe numbers', () => {
  for (const patch of [{name:'<svg>'},{name:'_private'},{name:'a\n'},{type:'object'},
    {value:7},{bytes:-1},{length:null},{bytes:2**53},{shape:[1]},
    {shape:[2,-3],type:'memoryview'},{shape:[1],type:'array.array'},
    {length:1.5},{type:'int', length:1}]) {
    assert.throws(()=>read(snap({...rec('n'),...patch})), /invalid/);
  }
  for(const bad of [null,[],{},snap(rec('x'),rec('x')),{...snap(),values:[]},
    {...snap(),format:'lxvar/2'}, {...snap(),skipped:-1}]) assert.throws(()=>read(bad));
  assert.throws(()=>core.parse('not JSON'),/invalid/);
  assert.throws(()=>core.parse(' '.repeat(8388609)),/limit/);
  assert.throws(()=>read(snap(...Array.from({length:10001},(_,i)=>rec('x'+i)))),/limit/);
});
test('metadata stays sortable and searchable on both sides of a type change',()=>{
  const rows = core.rows(read(snap(rec('Name'),rec('other'))),
    read(snap({...rec('Name',90),type:'tuple'},rec('other',95))));
  const base = {query:'na',type:'list',state:'changed',sort:'bytes',desc:true};
  assert.equal(core.select(rows,base)[0].name,'Name');
  assert.equal(core.select(rows,{...base,type:'tuple'}).length,1);
  assert.equal(core.select(rows,{...base,query:''})[0].name,'other');
  assert.equal(core.select(rows,{...base,state:'removed'}).length,0);
});
