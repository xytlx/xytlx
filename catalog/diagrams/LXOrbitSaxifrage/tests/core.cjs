'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {existsSync} = require('node:fs');
const core = existsSync(__dirname+'/../adapter/core.cjs') ? require('../adapter/core.cjs') : {};
const text = 'source,target,value\nA,B,2\nA,B,3\nB,A,1\nB,B,4';
function flow(options={}) {
  assert.equal(typeof core.flow,'function','Expected the shared edge processor');
  return core.flow({text,...options});
}
test('each row owns a directed ribbon, including parallel links and loops',()=>{
  const f=flow();
  assert.equal(f.total,10);
  assert.equal(f.edges.length,4);
  assert.equal(f.nodes[1].net,4);
  assert.equal(f.nodes[1].input,9);
  assert.equal(f.nodes[1].output,5);
  assert.equal(f.edges.filter(e=>e.feedback).length,3);
  assert.equal(f.edges.filter(e=>e.repeat).length,2);
  assert.equal((f.svg.match(/data-edge="/g)||[]).length,4);
  assert.equal(new Set([...f.svg.matchAll(/data-edge="\d+"[^>]* d="([^"]+)/g)].map(m=>m[1])).size,4);
  assert.match(f.csv,/"B",9,5,4/);
  assert.doesNotMatch(f.svg,/undefined|NaN|Infinity/);
});
test('filters are inclusive, keep original IDs and recalculate balance',()=>{
  assert.deepEqual(flow({mode:'loop'}).nodes.map(x=>x.net),[0]);
  assert.deepEqual(flow({mode:'repeat',minimum:3}).edges.map(x=>x.id),[2]);
  assert.equal(flow({node:'A'}).total,6);
  assert.equal(flow({minimum:10}).edges.length,0);
  assert.equal(flow({text:'A,B,1\nB,C,2\nC,A,3\nC,D,5',mode:'feedback'}).total,6);
  assert.notEqual(flow().svg,flow({rotation:30}).svg);
});
test('localized TSV, decimal cancellation, quoted names and UTF-8 BOM',()=>{
  const f=flow({text:'\uFEFF来源\t去向\t量值\r\n站点\tB\t0.1\r\n站点\tB\t0.2\r\nB\t站点\t0.3',language:'zh-CN'});
  assert.equal(f.nodes[0].net,0);
  assert.match(f.csv,/净流量/);
  assert.equal(flow({text:'"A, ""B""",C,0.000001'}).nodes[0].name,'A, "B"');
  assert.equal(flow({text:'A,B,1000000000\nB,A,999999999.999999'}).nodes[0].net,-0.000001);
});
test('invalid or excessive data is rejected atomically',()=>{
  for(const bad of ['', 'A,B,', 'A,B,0','A,B,NaN','A,B,-1','A,B,1.0000001','A,B,1e20','A,B,0x12','A,,1','"A,B,2','"A"oops,B,1','A,B,2,x','x'.repeat(49)+',B,1','A,B,1\n'.repeat(201), Array.from({length:33},(_,i)=>i+',B,1').join('\n')])
    assert.throws(()=>flow({text:bad}));
  assert.throws(()=>flow({text:'a,b,1\nc,d,-3'}),/2/);
});
test('untrusted labels stay text and CSV formula cells get a prefix',()=>{
  const f=flow({text:'=SUM(1),<script>&,3\n__proto__,constructor,4'});
  assert.doesNotMatch(f.svg,/<script>|foreignObject|javascript:/);
  assert.match(f.svg,/&lt;script&gt;&amp;/);
  assert.match(f.csv,/"'=SUM/);
  assert.equal(f.nodes.length,4);
});
test('capacity and single-node geometries stay finite',()=>{
  for (const s of ['A,A,5','A,B,1\n'.repeat(200),Array.from({length:32},(_,i)=>i+','+(i+1)%32+',1').join('\n')]){
    const f=flow({text:s});
    assert.doesNotMatch(f.svg,/NaN|Infinity|undefined/);
    assert.equal(f.edges.length,s.trim().split('\n').length);
  }
});
