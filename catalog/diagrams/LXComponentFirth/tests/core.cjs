'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {sample,parse,check,layout,organize,svg,remove,historyOf}=require('../src/core.js');
const codes=m=>check(m).map(i=>i.code);
test('valid sample round trip, empty and unsafe files',()=>{
 const m=sample();
 assert.deepEqual(parse(JSON.stringify(m)),m);
 assert.deepEqual(check(m),[]);
 for(const change of [x=>x.nodes[0].id=x.ports[0].id,x=>x.groups={},x=>x.ports[0].node='z',
   x=>x.links[0].to='<bad>',x=>x.title='x'.repeat(1000),x=>x.nodes[0].note='\x01',x=>x.version=2]){
   const x=sample(); change(x); assert.throws(()=>parse(JSON.stringify(x)));
 }
 assert.throws(()=>parse('null'));
});
test('report disconnected requirement, unused provider allowed, duplicates and references',()=>{
 const m=sample(),l=m.links.shift();
 assert.deepEqual(codes(m),['unwired']);
 m.links.push(l,{...l,id:'extra'});
 assert.ok(codes(m).includes('duplicateLink'));
 m.links.at(-1).to='gone';
 assert.ok(codes(parse(JSON.stringify(m))).includes('dangling'));
 m.links.pop();
 m.nodes[1].name=m.nodes[0].name;
 m.ports.push({...m.ports[0],id:'copy'});
 assert.ok(codes(m).includes('duplicatePort'));
 assert.ok(codes(m).includes('duplicateNode'));
});
test('check type, direction, empty contract and ambiguous providers',()=>{
 const m=sample(),l=m.links[0],end=m.ports.find(p=>p.id===l.to);
 end.api+='2';assert.ok(codes(m).includes('mismatch'));
 end.role='need';assert.ok(codes(m).includes('direction'));
 end.api=' ';assert.ok(codes(m).includes('blank'));
 const x=sample(); x.links.push({...x.links[0],to:x.links[1].to,id:'other'});
 assert.ok(codes(x).includes('multiple'));
});
test('delete cascades and undo restores a consistent graph',()=>{
 const m=sample(),h=historyOf(m);
 const next=structuredClone(m); remove(next,'orders');h.push(next);
 assert.equal(next.links.length,0); assert.equal(next.ports.some(p=>p.node==='orders'),false);
 assert.deepEqual(h.undo(),sample());assert.deepEqual(h.redo(),next);
 h.undo();h.push({...m,title:'new'});assert.equal(h.canRedo(),false);
});
test('stable layout, no card overlap, pins separated, auto layout tolerates cycles',()=>{
 const m=sample();m.nodes.reverse();m.groups.reverse();organize(m);
 assert.equal(m.groups[0].id,'clients');
 m.links.push({id:'cycle',from:m.links.at(-1).to,to:m.links[0].from,name:'',note:''});
 organize(m);
 for(let j=0;j<12;j++)m.ports.push({...m.ports[0],id:'add'+j});
 const {boxes,pins}=layout(m);
 assert.equal(boxes.length,5);
 for(const a of boxes) for(const b of boxes) if(a!==b)
   assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
 assert.equal(new Set(Object.values(pins).map(p=>[p.x,p.y].join())).size,m.ports.length);
});
test('dense adjacent connections have separate vertical tracks',()=>{
 const m=sample();
 const ids=['cart','track','cartIn','trackIn'];
 m.ports=m.ports.filter(p=>ids.includes(p.id));
 m.links=m.links.slice(0,2);m.links[0].to='trackIn';m.links[1].to='cartIn';
 const paths=[...svg(m).matchAll(/<path d="M[\d.]+ [\d.]+ H([\d.]+) Q[^"]+" fill="none" stroke="transparent"/g)];
 assert.equal(paths.length,2);assert.notEqual(paths[0][1],paths[1][1]);
});
test('standalone export escapes data and has no UI, scripts, external references or active attributes',()=>{
 const m=sample();m.title='</title><script>alert(1)</script>&';
 m.nodes[0].name='"><image href="bad">';m.nodes[1].note='</desc><foreignObject/>';
 const s=svg(m);
 assert.match(s,/&lt;script&gt;/);assert.match(s,/xmlns="http:\/\/www.w3.org\/2000\/svg"/);
 assert.doesNotMatch(s,/<script|<image|<foreignObject|<a | tabindex=| data-|<[^>]*\s(?:href|onload)=["']/i);
 assert.match(s,/Checkout/);
 assert.match(s,/Inventory store<\/text>/);assert.match(s,/Payment gateway<\/text>/);
});
