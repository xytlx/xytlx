'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')
const {spawnSync,spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const main=path.join(__dirname,'../adapter/main.cjs')
const {replay}=require('../adapter/core.cjs')
const job={version:1,issues:['甲','乙'].map(id=>({id,title:'Ticket '+id,status:'New',state:'open',labels:[]})),
 events:['甲','乙'].map(id=>({id,type:'add',value:'QA'})),
 rules:['Review','Hold'].map(value=>({id:value,priority:2,on:{type:'add',value:'QA'},then:{type:'move',value}}))}
const req=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params})
const init=req(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}})
const ready=req(undefined,'notifications/initialized')
const call=(id,args,name='replay_board')=>req(id,'tools/call',{name,arguments:args})
const cli=(args,input='')=>spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',maxBuffer:8*1024*1024})
function session(lines,lang='en') {
 const p=cli(['--lang',lang],lines.join('\r\n')+'\r\n')
 assert.equal(p.status,0,p.stderr)
 assert.equal(p.stderr,'')
 return p.stdout.trim().split('\n').map(x=>JSON.parse(x))
}
for(const lang of ['en','zh-CN']) {
 test('MCP discovery, batch evidence and error recovery '+lang,()=>{
   const res=session([init,ready,req(2,'ping'),req(3,'tools/list'),'{oops',call(4,{path:'data'}),call(5,job,'no'),req(6,'bogus'),call(7,job)],lang)
   assert.deepEqual(res.map(x=>x.id),[1,2,3,null,4,5,6,7])
   assert.equal(res[0].result.protocolVersion,'2025-11-25')
   assert.deepEqual(res[1].result,{})
   const tool=res[2].result.tools[0]
   assert.equal(tool.name,'replay_board')
   assert.ok(tool.inputSchema.properties.rules.items.properties.then.oneOf)
   assert.match(tool.description,lang==='en'?/issue/i:/议题/)
   assert.equal(res[3].error.code,-32700)
   assert.equal(res[4].result.isError,true)
   assert.equal(res[5].error.code,-32602)
   assert.equal(res[6].error.code,-32601)
   const out=res[7].result
   assert.deepEqual(JSON.parse(out.content[0].text),replay(job,lang))
   assert.equal(out.structuredContent.summary.conflicts,2)
   assert.equal(out.structuredContent.cards[1].after.status,'Review')
 })
 test('CLI help, stdin, errors '+lang,()=>{
   const args=['--lang',lang]
   assert.match(cli([...args,'--help']).stdout,lang==='en'?/stdin/:/标准输入/)
   const p=cli([...args,'--run'],JSON.stringify(job))
   assert.equal(p.status,0,p.stderr)
   assert.deepEqual(JSON.parse(p.stdout),replay(job,lang))
   const bad=cli([...args,'--run'],'{"bad":42}')
   assert.notEqual(bad.status,0)
   assert.ok(bad.stderr&&!bad.stdout)
 })
}
test('framing, version fallback, overlong input, early request and recovery',()=>{
 const out=session([req(0,'tools/list'),'[]',init.replace('2025-11-25','1999-01-01'),ready,'x'.repeat(1048577),req(4,'ping')])
 assert.ok(out[0].error)
 assert.equal(out[1].error.code,-32600)
 assert.equal(out[2].result.protocolVersion,'2025-11-25')
 assert.equal(out[3].error.code,-32700)
 assert.deepEqual(out[4].result,{})
 assert.notEqual(cli(['--run'],' '.repeat(1048577)).status,0)
})
test('live duplex handshake, partial frames, split UTF-8 and clean EOF',{timeout:10000},async t=>{
 const proc=spawn(process.execPath,[main],{stdio:'pipe'})
 t.after(()=>{if(proc.exitCode===null)proc.kill()})
 const stream=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
 proc.stdin.write(init+'\n')
 assert.equal(JSON.parse((await stream.next()).value).id,1)
 proc.stdin.write(ready+'\n')
 const b=Buffer.from(call(8,job)+'\n'), split=b.indexOf('甲')+1
 proc.stdin.write(b.subarray(0,split))
 proc.stdin.write(b.subarray(split))
 assert.equal(JSON.parse((await stream.next()).value).result.structuredContent.cards[0].id,'甲')
 proc.stdin.end()
 assert.ok((await stream.next()).done)
})
