'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const path=require('node:path');
const {image,result,png}=require('./fixtures.cjs');
const main=path.join(process.env.DUNLIN_ADAPTER || path.join(__dirname,'../adapter'),'main.cjs');
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params});
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}});
const ready={jsonrpc:'2.0',method:'notifications/initialized'};
const last=image(png(5,4).toString('base64'));
const src=[result(image(),image('!!!')),result(last)].map(x=>JSON.stringify(x)).join('\n');
const call=(id,args,name='dunlin_images')=>rpc(id,'tools/call',{name,arguments:args});
async function exchange(lines) {
  const child=spawn(process.execPath,[main],{stdio:['pipe','pipe','pipe'],windowsHide:true,timeout:90000});
  let out='',err='';
  child.stdout.setEncoding('utf8').on('data',x=>out+=x);
  child.stderr.setEncoding('utf8').on('data',x=>err+=x);
  const end=once(child,'close');
  child.stdin.on('error',()=>{});
  child.stdin.end(lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n');
  assert.equal((await end)[0],0,err.slice(0,180));
  assert.equal(err,'');
  return out.trim().split('\n').map(line=>JSON.parse(line));
}
test('discovery, mixed JSONL, Chinese, actual image replay in source order',async()=>{
  const [a,b,c,d,e]=await exchange([init,ready,rpc(2,'tools/list'),call(3,{source:src}),
    call(4,{source:src,indices:[3,1],language:'zh-CN'}),rpc('p','ping')]);
  assert.equal(a.result.protocolVersion,'2025-11-25');
  assert.equal(b.result.tools[0].name,'dunlin_images');
  assert.deepEqual(b.result.tools[0].inputSchema.required,['source']);
  assert.equal(c.result.structuredContent.images[1].width,5);
  assert.equal(c.result.content.length,1);
  assert.match(c.result.content[0].text,/image/i);
  assert.match(d.result.content[0].text,/图片/);
  assert.deepEqual(d.result.content.slice(1),[image(),last]);
  assert.equal(e.id,'p');
});
test('invalid references, size limits and malformed input followed by recovery',async()=>{
  const [bad,pre,,method,tool,invalid,blocked,dup,empty,miss,size,cap,ok]=await exchange([
    '{',rpc(0,'tools/list'),init,ready,rpc(2,'unknown'),call(3,{},'fake'),
    call(4,{source:'secret',language:'fr'}),call(5,{source:src,indices:[1,2],language:'zh-CN'}),
    call(6,{source:src,indices:[1,1]}),call(7,{source:'{}'}),call(8,{source:src,indices:[101]}),
    call(9,{source:'x'.repeat(16*1024*1024+1)}),'x'.repeat(24*1024*1024+1),call(11,{source:src,indices:[1]})]);
  assert.equal(bad.error.code,-32700);
  assert.ok(pre.error);
  assert.equal(method.error.code,-32601);
  for(const x of [tool,invalid,dup,miss,size]) assert.equal(x.error.code,-32602);
  for(const x of [blocked,empty]) {
    assert.equal(x.result.isError,true);
    assert.equal(x.result.content.length,1);
  }
  assert.match(blocked.result.content[0].text,/图片/);
  assert.ok(cap.error);
  assert.deepEqual(ok.result.content[1],image());
});
