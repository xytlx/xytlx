'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const file = require('node:path').join(__dirname,'../src/core.js');
const core = require('node:fs').existsSync(file) ? require(file) : {};
const parse = (...args) => {
  assert.equal(typeof core.parse,'function','A hierarchy parser is required');
  return core.parse(...args);
};
const csv = 'id,parent,label\nc,b,Leaf\na,,Top\nb,a,Area\nd,a,Area\ne,,"Hi, ""V"""';
test('indented forests infer a consistent unit, with generated identities',()=>{
  for(const s of [' ', '  ', '    ', '\t']){
    const data=parse('A\n'+s+'B\n'+s+s+'C\n\n'+s+'B\nA','outline');
    assert.deepEqual(data.map(n=>n.parent),['','n1','n2','n1','']);
    assert.equal(new Set(data.map(n=>n.id)).size,5);
  }
});
test('quoted CSV, TSV, parent after child, duplicate names and JSON round trip',()=>{
  let data=parse(csv,'table');
  assert.equal(data.at(-1).label,'Hi, "V"');
  assert.deepEqual(data.map(n=>n.id),['a','b','c','d','e']);
  assert.deepEqual(parse(JSON.stringify(data),'json'),data);
  assert.deepEqual(parse(core.table(data),'table'),data);
  assert.equal(parse('\ufefflabel\tparent\tid\r\nZ\t\t__proto__','table')[0].id,'__proto__');
});
const invalid=[
  ['empty','   ','outline'],['indent',' a','outline'],['indent','a\n  b\n      c','outline'],
  ['indent','a\n  b\n c','outline'],['indent','a\n\tb\n  c','outline'],
  ['duplicate','a,,A\na,,B'],['missing','a,ghost,A'],['cycle','a,b,A\nb,c,B\nc,a,C'],
  ['cycle','u,u,X'],['row','a,,'],['quote','a,,"unclosed'],['header','a,b,c\n1,2,3','table'],
  ['json','{','json'],['row','[{"id":[],"label":"X"}]','json'],
  ['depth',Array.from({length:101},(_,i)=>' '.repeat(i)+'N').join('\n'),'outline'],
  ['long','a,,'+'l'.repeat(161)],['size','A\n'.repeat(1001),'outline']
];
for(const [i,[code,text,format]] of invalid.entries())test('diagnostic '+i+' '+code,()=>{
  assert.throws(()=>parse(format?text:'id,parent,label\n'+text,format||'table'),e=>e.code===code && e.line>=1);
});
test('cycle identifies the loop only and missing parent names the offender',()=>{
  assert.throws(()=>parse('id,parent,label\nz,x,Z\nx,y,X\ny,x,Y','table'),
    e=>e.detail==='x → y → x' && e.line===3);
  assert.throws(()=>parse('id,parent,label\na,x,F','table'),e=>e.detail==='x' && e.line===2);
});
test('oversize generated JSON cannot silently fail the next import',()=>{
  const label='葉'.repeat(157);
  const rows=Array.from({length:1000},(_,i)=>[label+i,i<130?label+'900':'',label].join(','));
  const input='id,parent,label\n'+rows.join('\n');
  assert.ok(Buffer.byteLength(input)<1048576);
  assert.throws(()=>parse(input,'table'),e=>e.code==='size');
});
test('reorder moves entire subtree, including roots, without mutating source',()=>{
  const data=parse(csv,'table');
  const moved=core.move(data,'b',1);
  assert.deepEqual(moved.map(n=>n.id),['a','d','b','c','e']);
  assert.deepEqual(core.move(moved,'a',1).map(n=>n.id),['e','a','d','b','c']);
  assert.deepEqual(core.move(data,'b',-1),data);
  assert.deepEqual(data.map(n=>n.id),['a','b','c','d','e']);
});
test('scope, depth and folds compose; path starts at visible root',()=>{
  const data=parse(csv,'table');
  const view=opts=>core.layout(data,opts).nodes.map(n=>n.id);
  assert.deepEqual(view({scope:'b'}),['b','c']);
  assert.deepEqual(view({levels:1}),['a','e']);
  assert.deepEqual(view({folded:new Set(['b'])}),['a','b','d','e']);
  assert.deepEqual(core.layout(data,{scope:'b',selected:'c'}).path,['b','c']);
});
test('variable boxes in asymmetric forests remain separated, centered in bounds, in four directions',()=>{
  const data=parse(Array.from({length:160},(_,i)=>({id:''+i,parent:i%31 && i?''+Math.floor((i-1)/3):'',label:'叶'.repeat(i%42+1)})).map(n=>[n.id,n.parent,n.label].join(',')).join('\n').replace(/^/,'id,parent,label\n'),'table');
  for(const dir of ['lr','rl','tb','bt']){
    const g=core.layout(data,{dir},n=>({w:50+n.label.length*4,h:38+n.label.length}));
    assert.equal(g.nodes.length,160);
    for(const [i,r] of g.nodes.entries()){
      assert.ok(r.x>=20&&r.y>=20&&r.x+r.w<=g.width-20&&r.y+r.h<=g.height-20);
      for(const b of g.nodes.slice(i+1))assert.ok(r.x+r.w<b.x||b.x+b.w<r.x||r.y+r.h<b.y||b.y+b.h<r.y);
      const p=g.nodes.find(b=>b.id===r.parent);
      if(p)assert.ok(({lr:p.x+p.w<r.x,rl:r.x+r.w<p.x,tb:p.y+p.h<r.y,bt:r.y+r.h<p.y})[dir]);
    }
  }
});
