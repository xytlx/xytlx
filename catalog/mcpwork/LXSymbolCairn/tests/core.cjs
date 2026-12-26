'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../adapter/core.cjs');
const pos = (line,character=0)=>({line,character});
const range = (a,b,c=0,d=0)=>({start:pos(a,c),end:pos(b,d)});
const sym = (name,start,end,children=[])=>({name,kind:5,range:range(start,end),
  selectionRange:range(start,start,0,1), children,detail:'OMIT',text:'OMIT'});
const info = (uri)=>({name:'run',kind:6,containerName:'Motor',location:{uri,range:range(1,2)}});
const input = {generatedAt:'2020-02-01T00:00:00Z',files:[
  {path:'src/a.ts',symbols:[sym('Motor',0,10,[sym('run',1,4),sym('run',5,9)])]},
  {path:'test/a.ts',symbols:[sym('run',0,2)]}]};
test('nested, duplicate, range end exclusive, zero-based and one-based',()=>{
  const index=core.parse(input), [root,a,b,c]=index.rows;
  assert.equal(root.ref,'src/a.ts:1:1');
  assert.equal(a.qualified,'Motor.run');
  assert.equal(a.parent,root.id);
  assert.deepEqual(root.children,[a.id,b.id]);
  assert.notEqual(a.id,b.id);
  assert.equal(c.file,'test/a.ts');
  assert.deepEqual(core.at(index,a.file,1,0).map(x=>x.name),['run','Motor']);
  assert.deepEqual(core.at(index,a.file,4,0).map(x=>x.name),['Motor']);
  assert.equal(core.freshness(index),'old');
  assert.ok(!JSON.stringify(index).includes('OMIT'));
});
test('flat URIs become distinct safe labels, no inferred hierarchy',()=>{
  const source=[info('file:///Z:/hidden/one/a.ts'),info('file:///Z:/hidden/two/a.ts')];
  const index=core.parse(source);
  assert.equal(index.files.length,2);
  assert.ok(!/hidden|file:|Z:/.test(JSON.stringify(index)));
  assert.equal(index.rows[0].qualified,'Motor.run');
  assert.equal(index.rows[0].parent,null);
  assert.equal(index.rows[0].flat,true);
  assert.equal(core.freshness(index),'unknown');
  assert.equal(core.parse({path:'src/demo.ts',symbols:[source[0]]}).rows[0].file,'src/demo.ts');
});
test('raw symbols, wrapped results, names and empty input',()=>{
  const doc=sym('轨迹',2,4);
  assert.equal(core.parse([doc]).rows[0].name,'轨迹');
  assert.equal(core.parse({result:[doc]}).rows[0].ref,'document:3:1');
  assert.equal(core.parse([]).rows.length,0);
  assert.equal(core.parse({files:[]}).files.length,0);
  assert.equal(core.freshness({generatedAt:new Date().toISOString()}),'recent');
  assert.equal(core.freshness({generatedAt:new Date(Date.now()+600000).toISOString()}),'future');
});
test('invalid structures, paths, positions and depth rejected',()=>{
  for(const path of ['../a','/a','C:\\data','file:///a','a//b','a/../b','a\nb']){
    assert.throws(()=>core.parse({path,symbols:[]}));
  }
  const doc=sym('a',1,4);
  for(const item of [null,{},false,[{...doc,kind:0}], [{...doc,name:'/home/private/file'}],
     [{...doc,range:range(5,1)}],[{...doc,selectionRange:range(0,5)}],[sym('a',-1,2)],
     [sym('a',0,3,[sym('b',1,6)])],{files:[input.files[0],input.files[0]]},
     [info('https://example.invalid/a')],Array(10001).fill(doc)]) assert.throws(()=>core.parse(item));
  let deep=doc;
  for(let n=0;n<34;n++) deep=sym('outer',0,5,[deep]);
  assert.throws(()=>core.parse([deep]));
});
