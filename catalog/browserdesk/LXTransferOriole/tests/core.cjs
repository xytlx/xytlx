const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const C = require('../extension/core.js');
const point = (ms,bytes,total=1000,state='active') => ({ms,bytes,total,state});

test('Only relative samples leave the popup', () => {
  const row = {name:'secret', id:445, url:'private', samples:[{...point(250,4),path:'private'}]};
  const out = C.snapshot([row]);
  assert.deepEqual(JSON.parse(out), {tasks:[{samples:[point(250,4)]}]});
  assert.equal(C.parse(out)[0].samples[0].bytes,4);
});
test('Active operations require a safe download and a matching state', () => {
  const item = {state:'in_progress',danger:'safe',paused:false};
  assert.equal(C.action(item),'pause');
  assert.equal(C.action({...item,paused:true,canResume:true}),'resume');
  for(const e of [{danger:'file'},{danger:undefined},{state:'complete'},{paused:true},{state:'interrupted',canResume:true},{incognito:true}])
    assert.equal(C.action({...item,...e}),null);
  assert.equal(C.basename('dir/sub\\test.txt'),'test.txt');
  assert.equal(C.basename('https://example.invalid/a?b'), '');
});
test('Rate uses elapsed time. Unknown sizes and resets do not invent estimates',()=>{
  const rows = [point(0,100), point(2000,400)];
  assert.deepEqual(C.measure(rows),{speed:150,eta:4,breaks:0});
  assert.equal(C.measure([rows[0]]).speed,null);
  assert.equal(C.measure([...rows,point(3000,600,null)]).eta,null);
  assert.equal(C.measure([...rows,point(3000,10)]).breaks,1);
  assert.equal(C.measure([...rows,point(3000,10)]).eta,null);
  assert.equal(C.measure([...rows,point(3000,400,1000,'paused')]).eta,null);
});
test('Count interruption episodes, distinguish pauses from 5 s without progress',()=>{
  const rows=[point(0,0),point(5000,0),point(8000,0),point(9000,20),point(10000,20,1000,'interrupted')];
  assert.equal(C.measure(rows).breaks,2);
  const paused=rows.slice(0,1).concat(point(5000,0,1000,'paused'),point(12000,0,1000,'paused'));
  assert.equal(C.measure(paused).breaks,0);
  assert.equal(C.measure([...paused,point(12500,500)]).speed,null);
});
test('Import flat groups or native format without rewriting labels',()=>{
  const jobs = C.parse(JSON.stringify([{name:'raw 数据',...point(0,10)},{name:'two',...point(10,40)},{name:'raw 数据',...point(15,80)}]));
  assert.equal(jobs[0].name,'raw 数据');
  assert.equal(jobs[0].samples.length,2);
  assert.equal(jobs.length,2);
  assert.deepEqual(C.parse('[{"ms":10,"bytes":4}]')[0].samples,[point(10,4,null)]);
});
test('Browser readings normalize mismatched completed sizes and unknown totals',()=>{
  const item={state:'complete',bytesReceived:150,totalBytes:100,danger:'safe'};
  assert.deepEqual(C.sample(item,10),point(10,150,150,'complete'));
  assert.equal(C.sample({...item,state:'in_progress',totalBytes:-1},15).total,null);
  assert.equal(C.sample({...item,danger:'uncommon'},15).state,'review');
});
test('Only the browser download permission and local assets are used',()=>{
  const dir=__dirname+'/../extension/';
  const m=JSON.parse(fs.readFileSync(dir+'manifest.json'));
  assert.deepEqual(m.permissions,['downloads']);
  for(const [size,name] of Object.entries(m.icons)){
    const png=fs.readFileSync(dir+name);
    assert.equal(png.readUInt32BE(16),Number(size));
    assert.equal(png.readUInt32BE(20),Number(size));
  }
  const script=fs.readFileSync(dir+'popup.js','utf8');
  assert.doesNotMatch(script,/\b(fetch|XMLHttpRequest|cancel|erase|removeFile|acceptDanger|setUiOptions|setShelfEnabled|download|open)\s*\(/);
});
test('Malformed, ambiguous, unbounded and impossible streams fail closed',()=>{
  for(const bad of ['{}','[{}]','[]','{"tasks":[]}','{', ' '.repeat(2100000),...[ [point(0,1),point(0,2)], [point(3,-1)], [point(10,1001)], [point('0',2)], [point(0,0,1,'oops')], Array(10001).fill(point(1,1)) ].map(x=>JSON.stringify(x))])
    assert.throws(()=>C.parse(bad));
});
