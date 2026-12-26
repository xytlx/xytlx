'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../src/core.js');
const schema='https://schema.getpostman.com/json/collection/v2.1.0/collection.json';
const req=(name,method='GET',url='/x')=>({name,request:{method,url},custom:{a:[1,null]},response:[]});
const pack=item=>JSON.stringify({info:{name:'Synthetic',schema,x:3},vendor:{keep:true},item});
const fixture=()=>C.read(pack([req('Z','GET','https://example.invalid/b?q=HIDDEN'),req('Hold','POST'),{name:'Nest',item:[req('R')]}, req('a','GET',{path:['z'],host:['test']}),req('A','DELETE','{{origin}}/a#xx')]));
const names=list=>list.map(x=>x.raw.name);
test('imports a UTF-8 v2.1 collection and returns untouched unknown fields',()=>{
  assert.equal(typeof C.read,'function','missing offline collection reader');
  const json=pack([req('demo'),{name:'Empty',item:[],custom:true},{name:'Link',request:'/direct'}]);
  assert.deepEqual(JSON.parse(C.write(C.read('\uFEFF'+json))),JSON.parse(json));
});
test('no precision loss or prototype assignment in extension fields',()=>{
  const json=pack([]).replace('"keep":true','"__proto__":{"extra":1},"big":98765432109876543210,"d":0.1234567890123456789');
  const text=C.write(C.read(json));
  assert.match(text,/98765432109876543210/);assert.match(text,/0\.1234567890123456789/);
  assert.equal(JSON.parse(text).vendor.__proto__.extra,1); assert.equal({}.extra,undefined);
});
test('rejects invalid, ambiguous, too deep and incompatible input',()=>{
  const bad=[pack([]).replace('v2.1','v2.0'),pack([{}]),pack([{name:'X',item:[],request:'test'}]),pack([{name:'X',request:5}]),pack([]).replace('"keep":true','"keep":true,"ke\\u0065p":4'),pack([]).slice(0,-2),pack([])+'[]','['.repeat(105)+'0'+']'.repeat(105)];
  for(const s of bad) assert.throws(()=>C.read(s),/format|depth|json|version/);
});
test('stable sort treats folders and locked rows as fixed slots, preview is inert',()=>{
  const root=fixture(), old=root.kids;
  old[1].locked=true;
  const p=C.sort(root,'name',1);
  assert.deepEqual(names(p.after),['a','Hold','Nest','A','Z']);
  assert.equal(root.kids,old);assert.equal(p.after[1],old[1]);assert.equal(p.after[2],old[2]);
  C.apply(p);assert.deepEqual(JSON.parse(C.write(root)).item,p.after.map(x=>x.raw));
  C.undo(p);assert.equal(root.kids,old);
});
test('stable descending method, path without origin or query, alias fallback',()=>{
  const r=fixture();
  assert.deepEqual(names(C.sort(r,'method',-1).after),['Hold','Z','Nest','a','A']);
  assert.deepEqual(names(C.sort(r,'path',1).after),['A','Z','Nest','Hold','a']);
  r.kids[0].alias='00';assert.deepEqual(names(C.sort(r,'alias',1).after),['Z','a','Nest','A','Hold']);
  assert.equal(C.path(r.kids[0]),'/b');assert.equal(C.path(r.kids[4]),'/a');
  assert.equal(C.write(r).includes('"alias"'),false);
});
test('manual move skips locked positions and ancestry disables edits',()=>{
  const r=fixture(),[z,h,f,a]=r.kids; h.locked=true;
  assert.deepEqual(names(C.move(r,z,a).after),['a','Hold','Nest','Z','A']);
  assert.throws(()=>C.move(r,h,a),/locked/);
  r.locked=true;assert.throws(()=>C.sort(f,'name',1),/locked/);
  assert.throws(()=>C.copy([fixture().kids[0]],f),/locked/);
});
test('snapshot copies in source order, independent of original data and metadata',()=>{
  const r=fixture(),dest=fixture().kids[2], [z,h]=r.kids;
  z.alias='Never exported';z.locked=true;
  const p=C.copy([z,h],dest);assert.equal(dest.kids.length,1);
  C.apply(p);assert.deepEqual(dest.kids[1].raw,z.raw);
  z.raw.custom.a[0]=9; assert.equal(dest.kids[1].raw.custom.a[0],1);
  assert.equal(dest.kids[1].locked,false);assert.equal(dest.kids[1].alias,'');
  assert.equal(JSON.parse(C.write(dest.parent)).item[2].item.length,3);
  C.undo(p);assert.equal(dest.kids.length,1);
  assert.throws(()=>C.copy([h],r),/target/);
});
test('repeated IDs and inherited event dependencies are signaled without evaluation',()=>{
  const root=fixture();root.raw.event=[{script:{exec:['pm.execution.setNextRequest("X")']}}];
  assert.ok(C.risk(root.kids[2].kids[0]).sequence);
  const dest=fixture(), a=root.kids[0];a.raw.id=dest.kids[2].kids[0].raw.id='same';
  assert.equal(C.copy([a],dest).duplicate,true);
});
test('incompatible mutations or locked destinations invalidate outstanding plans',()=>{
  const root=fixture(),p=C.sort(root,'name',1);
  root.locked=true;assert.throws(()=>C.apply(p),/locked/);
  root.locked=false;C.apply(p);assert.throws(()=>C.apply(p),/stale/);
});
test('rejects oversized collections and keeps a full destination untouched',()=>{
  const many=Array.from({length:C.limit},(_,i)=>({name:'Item '+i,request:'/r'}));
  const full=C.read(pack(many)),source=fixture();
  assert.throws(()=>C.copy([source.kids[0]],full),/size/);
  assert.equal(full.kids.length,C.limit);
  assert.throws(()=>C.read(pack(many.concat(req('overflow')))),/size/);
  assert.throws(()=>C.read(' '.repeat(C.maxBytes+1)),/size/);
});
test('sort preserves every child and every fixed index across duplicate keys and directions',()=>{
  const r=C.read(pack(Array.from({length:100},(_,i)=>i%13?req('same '+(i%7),i%2?'GET':'PUT','/p/'+(i%6)):{name:'folder',item:[]})));
  r.kids.forEach((n,i)=>{n.locked=i%9===1;n.alias='group '+(i%4)});
  const initial=C.write(r);
  for(const by of ['name','method','path','alias'])for(const dir of [1,-1]){
    const p=C.sort(r,by,dir);
    const before=r.kids.map(n=>n.id);
    assert.deepEqual(p.after.map(n=>n.id).sort(),before.slice().sort());
    r.kids.forEach((n,i)=>{if(n.kids||n.locked)assert.equal(p.after[i],n)});
    C.apply(p);const again=C.sort(r,by,dir);
    assert.deepEqual(again.after.map(n=>n.id),r.kids.map(n=>n.id));
    C.undo(p);assert.equal(C.write(r),initial);
  }
});
test('inherited event warnings and paths ignore script content outside exec and URL credentials',()=>{
  const r=C.read(pack([req('Test','GET',{raw:'https://example.invalid/raw?hidden=1',path:['orders',{value:':id'}]})]));
  r.raw.event=[{listen:'test',script:{exec:['// inert'],description:'setNextRequest'}}];
  assert.equal(C.path(r.kids[0]),'/orders/:id');
  assert.deepEqual(C.risk(r.kids[0]),{scripts:true,sequence:false});
});
