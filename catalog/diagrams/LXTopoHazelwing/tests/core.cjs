'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const entry = path.resolve(__dirname,'../adapter/core.cjs');
function draw(...args) {
  assert.ok(fs.existsSync(entry),'Shared renderer missing');
  return require(entry).draw(...args);
}
const devices = [
  {id:'__proto__', zone:'Room A', ports:['A:1','02'], name:'Node <&>', kind:'switch'},
  {id:'vm.2', zone:'B 区', ports:['in'], kind:'vm'}
];
const from = {device:'__proto__',port:'A:1'};
const to = {device:'vm.2',port:'in'};
const graph = {devices,links:[{from,to,label:'data & sync',style:'backup'}]};
test('exact ports, zones and label appear in a deterministic static SVG',()=>{
  const before = JSON.stringify(graph);
  const result = draw(graph);
  assert.deepEqual(result.warnings,[]);
  for (const str of ['Room A','B 区','A:1','in','data &amp; sync','Node &lt;&amp;&gt;','stroke-dasharray']) assert.ok(result.svg.includes(str),str);
  assert.match(result.svg,/^<svg /);
  assert.equal(draw(graph).svg,result.svg);
  assert.equal(JSON.stringify(graph),before);
  assert.deepEqual(result.graph,graph);
});
test('dangling references survive editing but cannot invent a cable',()=>{
  const input = {devices,links:[{from,to:{device:'VM.2',port:'in'}},{from,to:{...to,port:'x'}}]};
  const r = draw(input,'zh-CN');
  assert.deepEqual(r.warnings.map(x=>x.code).sort(),['unknown_device','unknown_port','used_twice']);
  assert.deepEqual(r.warnings.find(x=>x.code==='used_twice').links,[0,1]);
  assert.match(JSON.stringify(r.warnings),/未知/);
  assert.doesNotMatch(r.svg,/data-link=/);
  assert.deepEqual(r.graph,input);
});
test('parallel links and crossing pairs keep distinct label bands',()=>{
  const devices=['A','B','C','D'].map((id,i)=>({id,zone:i<2?'left':'right',ports:['1','2','3']}));
  const edge=(a,b,p)=>({from:{device:a,port:p},to:{device:b,port:p},label:'Channel '+p});
  for(const links of [[edge('A','C','1'),edge('A','C','2')],[edge('A','D','1'),edge('B','C','2')]]){
    const {svg}=draw({devices,links});
    const labels=Array.from(svg.matchAll(/<text x="[^"]+" y="([^"]+)" [^>]*>Channel \d<\/text>/g),m=>Number(m[1]));
    assert.equal(labels.length,2);
    assert.ok(Math.abs(labels[1]-labels[0])>=28,JSON.stringify(labels));
  }
});
test('port keys cannot alias, same-device and long paths are drawn',()=>{
  const extra={id:'__proto__:A',zone:'C',ports:['1','two']};
  const r=draw({devices:[...devices,extra], links:[{from,to:{device:extra.id,port:'1'}},{from:to,to},{from:{device:extra.id,port:'two'},to}]});
  assert.equal(r.warnings.length,1);
  assert.deepEqual(r.warnings[0].links,[1,2]);
  assert.equal(r.svg.match(/data-link=/g).length,3);
  assert.doesNotMatch(r.svg,/NaN|Infinity/);
});
test('all fields validated including limits, duplicate IDs, invalid Unicode and untrusted markup',()=>{
  for (const g of [null,{}, {...graph,devices:[...devices,devices[0]]}, {...graph,devices:Array(49).fill(devices[0])},
    {...graph,links:Array(97).fill(graph.links[0])}, {...graph,title:'x'.repeat(65)}, {...graph,title:'a\u0001'}, {...graph,title:'\ud800'},
    {...graph,links:[{from,to,style:'zzz'}]}, {...graph,devices:[{...devices[0],ports:['a','a']}]},
    {...graph,extra:4},{...graph,links:[{from,to:null}]}, {...graph,devices:[{...devices[0],kind:'constructor'}]}]) assert.throws(()=>draw(g));
  const svg=draw({...graph,title:'</text><script>1</script>',links:[{from,to,label:'<image href="x"/>'}]}).svg;
  assert.doesNotMatch(svg,/<script|<image|<foreignObject| onload=/i);
  assert.deepEqual(draw({devices:[],links:[]}).warnings,[]);
});
