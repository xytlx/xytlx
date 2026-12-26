'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core.js');
const sample = () => C.sample();
const round = doc => C.parse(JSON.stringify(doc));

test('the demonstration and a blank drawing both round trip', () => {
  for (const doc of [sample(), C.blank('New')]) assert.deepEqual(round(doc), doc);
});
test('clock handles a partial final cycle and either initial level', () => {
  assert.equal(C.clock(7,2,1,false).join(''),'0110110');
  assert.equal(C.clock(7,2,1,true).join(''),'1101101');
  assert.throws(() => C.clock(7,0,1,true));
});
test('single cell, reversed range and last cell stay in bounds', () => {
  const r = {type:'bit',cells:[...'0000']};
  C.paint(r,0,0,'1'); C.paint(r,3,2,'X'); C.paint(r,3,3,'Z');
  assert.equal(r.cells.join(''),'10XZ');
  assert.throws(() => C.paint(r,4,4,'1'));
  assert.throws(() => C.paint(r,1,1,'01'));
  assert.throws(() => C.paint(r,-1,1,'1'));
});
test('navigation includes transitions to X/Z and bus label changes, never fabricated end edges', () => {
  const r={cells:[...'00XZ1']};
  assert.equal(C.edge(r,0,1),2);
  assert.equal(C.edge(r,4,-1),3);
  assert.equal(C.edge(r,4,1),null);
  assert.equal(C.edge(r,0,-1),null);
  assert.equal(C.edge({cells:['A','A','B']},3,-1),2);
});
test('different durations leave a blank tail, with inclusive cursor boundaries', () => {
  const d=sample();
  d.rows[0].cells=['0']; d.a={id:d.rows[0].id,at:1};
  d.b={id:d.rows[1].id,at:C.length(d)};
  assert.deepEqual(round(d),d);
  d.a.at=2; assert.throws(() => round(d));
  C.repair(d); assert.equal(d.a.at,1);
  assert.equal(C.length(d),24);
});
test('coincident and reversed cursors measure exactly in the chosen scale', () => {
  const d=sample(); d.step=7;
  assert.equal(C.delta(d),70);
  d.a.at=24;d.b.at=0;assert.equal(C.delta(d),168);
  d.a.at=0;assert.equal(C.delta(d),0);
});
test('pinned measurements survive later edits, disappear with an endpoint', () => {
  const d=sample(); d.links=[];
  C.pin(d,'Marker'); const original=JSON.stringify(d.links[0]);
  d.b.at=1; d.rows.reverse(); C.repair(d);
  assert.equal(JSON.stringify(d.links[0]),original);
  d.rows=d.rows.filter(r=>r.id!==d.a.id); C.repair(d);
  assert.equal(d.links.length,0); assert.deepEqual(round(d),d);
});
test('inert text and long Chinese names remain intact in data and SVG', () => {
  const d=sample(), bus=d.rows.find(r=>r.type==='bus');
  const chars='<text>&"\''; d.title=chars;d.links[0].label=chars;
  bus.name='总线时间测试'.repeat(12); C.paint(bus,0,0,chars);
  const svg=C.svg(round(d),'en');
  assert.ok(svg.includes(bus.name));assert.ok(svg.includes('&lt;text&gt;&amp;'));
  assert.ok(!svg.includes(chars));assert.ok(!svg.includes('<script'));
  assert.equal(round(d).title,chars);
});
test('bad data never silently coerces to a diagram', () => {
  for (const edit of [
    d=>d.version=2,d=>d.step=0,d=>d.unit='hours',d=>d.b.at=-1,d=>d.a.at=0.1,
    d=>d.rows[0].cells=['2'],d=>d.rows[1].cells=[],d=>d.rows[0].name='a\u0000',
    d=>d.rows[1].id=d.rows[0].id,d=>d.rows[1].cells=Array(129).fill('0'),
    d=>d.title='\ud800',d=>d.title=' ',d=>d.links[0].b.id=-1,d=>d.extra=true,
    d=>d.rows[0].name='a'.repeat(81),d=>d.rows[0].type='custom'
  ]) { const d=sample();edit(d);assert.throws(()=>round(d)); }
  for(const s of ['{}','{','[]','null','false']) assert.throws(()=>C.parse(s));
});
test('tick and label fitting handles small widths',()=>{
  assert.ok(C.short('数据A01',24).length<5);
  assert.equal(C.short('ADDR',90),'ADDR');
  assert.ok(C.wave({type:'bit',cells:[...'0XZ1']},35,60,'#abcdef').includes('stroke-dasharray'));
});
