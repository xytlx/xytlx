'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {parse, render, checkData} = require('../adapter/core.cjs');

test('numeric JSON underflow is not a zero and dense labels include the final category',()=>{
  assert.throws(()=>parse('[{"a":"literal 1e-500","b":1e-500}]'));
  assert.equal(parse('[{"a":"literal 1e-500","b":0}]')[0].b,0);
  const r=recipe();
  r.data=Array.from({length:120},(_,i)=>({x:'Group '+i,total:i,y:i}));
  const out=render(r);
  assert.match(out.svg,/<title>Group 119<\/title>/);
});
function recipe() {
  const data = [0, 4, null, -1, 0].map((y,i) => ({x:'Q'+i, total:i-2, y}));
  return {title:'A & B', x:'x', data, series:[
    {field:'total',type:'bar',axis:'left',unit:'kg'},
    {field:'y',type:'line',axis:'right',unit:'%'}
  ]};
}
test('CSV, TSV and JSON preserve literal labels, quoted commas, empty cells and zeros',()=>{
  assert.deepEqual(parse('\ufeffx,a\r\n"a,""b",0\r\nc,\r\n'),[{x:'a,"b',a:'0'},{x:'c',a:''}]);
  assert.deepEqual(parse('x\ta\n东\t1'),[{x:'东',a:'1'}]);
  const r=recipe();
  assert.deepEqual(parse(JSON.stringify(r.data)),r.data);
  assert.deepEqual(parse(JSON.stringify(r)),r);
  for(const s of ['','x,y','a,a\n1,2','x,a\n1','x,a\n"b,c','x,a\n"b"x,c','{}','[{"y":true,"x":2}]']) assert.throws(()=>parse(s));
});
test('negative bars share the zero line, zero endpoints drawn, missing line not bridged',()=>{
  const r=render(recipe());
  const {svg,zero,scale}=r;
  assert.ok(scale.left.min<=-2 && scale.right.max>=4);
  assert.match(svg,/A &amp; B/);
  assert.match(svg,/Left.*kg.*Right.*%/s);
  assert.match(svg,/independent/i);
  const bars=[...svg.matchAll(/<rect data-bar="0"[^>]*y="([\d.]+)"[^>]*height="([\d.]+)"/g)];
  assert.equal(bars.length,5);
  assert.equal(+bars[0][1],zero);
  assert.equal(+bars[2][2],0);
  assert.ok(Math.abs(+bars[4][1]+ +bars[4][2]-zero)<0.02);
  const points=svg.match(/<circle data-point="1"[^>]+>/g);
  assert.equal(points.length,4);
  for(const i of [0,3]) assert.ok(points[i].includes('cy="'+zero+'"'));
  assert.equal(svg.match(/<path data-line="1"/g).length,2);
  assert.doesNotMatch(svg,/NaN|Infinity/);
});
test('all zero, all negative, tiny, long categories, multiple bars, same units',()=>{
  for(const n of [0,-1,1e-8,1e12]){
    const r=recipe();
    r.data.forEach((row,i)=>{row.x=String(i)+'很长的分类标签'.repeat(14);row.total=n;row.y=n;});
    Object.assign(r.series[1],{axis:'left',unit:'kg',type:'bar'});
    const {svg,scale}=render(r);
    assert.ok(scale.left.min<=n && scale.left.max>=n && scale.left.min<scale.left.max);
    assert.doesNotMatch(svg,/NaN|Infinity|independent/);
    assert.match(svg,/…/);
    assert.ok(svg.includes(r.data[0].x));
    assert.equal((svg.match(/data-bar=/g)||[]).length,10);
  }
});
test('legend visibility is independent of series, repeated clipped labels carry row numbers',()=>{
  const r=recipe();
  r.data.forEach((row,i)=>row.x='A'.repeat(150)+i);
  const {svg}=render({...r,legend:false});
  assert.doesNotMatch(svg,/total · Left/);
  assert.match(svg,/data-bar/);
  assert.ok(svg.includes('#5'));
  assert.throws(()=>render({...r,legend:1}));
  assert.throws(()=>parse('[{"x":"a","y":2,"y":3}]'));
});
test('hidden series excluded, recipe retained, unit conflict and no series blocked',()=>{
  const r=recipe(); r.series[1].axis='left';
  assert.throws(()=>render(r),/unit/i);
  r.series[1].hidden=true;
  assert.doesNotMatch(render(r).svg,/data-point|Right/);
  assert.equal(r.series.length,2);
  r.series[0].hidden=true;
  assert.throws(()=>render(r));
});
test('text-only XML, no code execution or dynamic attributes',()=>{
  const r=recipe();
  r.title=r.data[0].x='</text><script>alert("&")</script>';
  r.series[0].unit='<img>';
  const {svg}=render(r,'zh-CN');
  assert.match(svg,/&lt;script&gt;/);
  assert.match(svg,/双轴/);
  assert.doesNotMatch(svg,/<script|<img|<foreignObject|href=|<!DOCTYPE/i);
});
test('reject non-scalar, unsafe numbers, malformed fields, extra paths and oversized data',()=>{
  for(const n of ['1,000','Infinity','NaN','0xff','1e309','1e-500',{},true,'4px','12%',1e13,Infinity]){
    const r=recipe();r.data[1].y=n;
    assert.throws(()=>render(r),String(n));
  }
  for (const bad of [{x:'absent'},{x:'y'},{file:'x'},{title:'\0'},{data:[]},{data:Array(121).fill({x:1,y:1})},{series:[{}]}])
    assert.throws(()=>render({...recipe(),...bad}));
  assert.throws(()=>checkData([{a:1,b:2},{a:1,c:3}]));
  for(const bad of [{hidden:'false'},{type:'pie'},{axis:'top'},{field:'y'},{unit:''}]){
    const r=recipe(); Object.assign(r.series[0],bad); assert.throws(()=>render(r));
  }
});
