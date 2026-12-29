const test = require('node:test');
const assert = require('node:assert/strict');
const {parseTime,clock,validate,pack,unpack} = require('../extension/core.js');
test('exact time entry and carry across hours',()=>{
  assert.equal(parseTime('1:02:03.045'),3723045);
  assert.equal(parseTime('03.2'),3200);
  for (const ms of [0,99,999,60000,3600999,90000001]) assert.equal(parseTime(clock(ms)),ms);
  for(const t of ['','0:60','1:60:01','-1','3.1459','1e3','0xFF','1:2:3:4']) assert.equal(parseTime(t),null);
});
test('range validation rejects unsafe or reversed endpoints',()=>{
  assert.equal(validate(0,250,250),'');
  for(const v of [[0,249,1000],[1000,500,1400],[0,1200,1000],[-1,500,1000],[null,500,1000],[0,500,Infinity],[0.2,500,1000]]) assert.ok(validate(...v));
});
const markers=[{name:'  测试 & <i>  ',a:0,b:300},{name:'Part B',a:123,b:2000}];
test('portable and restricted to name and times',()=>{
  const text=pack(markers.map(x=>({...x,src:'private'})));
  assert.ok(!text.includes('private'));
  assert.deepEqual(unpack(text,2000,0),markers);
});
test('reject the entire import if malformed, oversized or incompatible',()=>{
  for(const input of ['{}','null','{',pack([]),pack(markers.slice(0,1).concat({name:'',a:0,b:300})),pack([{name:'a'.repeat(81),a:0,b:500}]),pack([{name:'x',a:'0',b:500}]),pack(Array(101).fill(markers[0]))]) assert.throws(()=>unpack(input,2000,0));
  assert.throws(()=>unpack(pack(markers),1999,0));
  assert.throws(()=>unpack(pack(markers),2000,99));
  assert.throws(()=>unpack(' '.repeat(131072)+pack(markers),2000,0));
});
test('MV3 icon files are valid PNGs with matching dimensions',()=>{
  const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
  const {icons}=require('../extension/manifest.json');
  for(const [dimension,file] of Object.entries(icons)){
    const bytes=fs.readFileSync(path.join(__dirname,'../extension',file));
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16),Number(dimension));
    assert.equal(bytes.readUInt32BE(20),Number(dimension));
    const chunks=[];
    for(let offset=8;offset<bytes.length;){
      const size=bytes.readUInt32BE(offset);
      const name=bytes.toString('ascii',offset+4,offset+8);
      if(name==='IDAT')chunks.push(bytes.subarray(offset+8,offset+8+size));
      offset+=size+12;
      assert.ok(offset<=bytes.length);
    }
    assert.equal(bytes.toString('ascii',-8+bytes.length,bytes.length-4),'IEND');
    assert.ok(zlib.inflateSync(Buffer.concat(chunks)).length>=dimension*dimension);
  }
});
