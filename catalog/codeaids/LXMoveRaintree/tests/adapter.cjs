'use strict'
const {test}=require('node:test')
const a=require('node:assert/strict')
const {spawnSync,spawn}=require('node:child_process')
const {join}=require('node:path')
const main=join(__dirname,'../adapter/main.cjs')
const data={old:[{path:'旧.md',text:'alpha\nold'}],new:[{path:'new.md',text:'alpha\nnew'}],
  decisions:[{from:'旧.md',to:'new.md',action:'accept'}]}
const run=(args,input='')=>spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:12000})
const req=(method,id,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params})
const init=req('initialize',1,{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'Test',version:'1'}})
const ready=req('notifications/initialized')
const call=(id,args)=>req('tools/call',id,{name:'pair_snapshots',arguments:args})
function session(frames,args=[]){
 const p=run(args,frames.join('\n')+'\n')
 a.equal(p.status,0,p.stderr);a.equal(p.stderr,'');a.ok(p.stdout.endsWith('\n'))
 return p.stdout.trim().split('\n').map(s=>JSON.parse(s))
}
for(const lang of ['en','zh-CN']){
 const args=lang==='en'?[]:['--lang',lang]
 test(lang+' CLI help and standalone comparison',()=>{
  const help=run([...args,'--help'])
  a.match(help.stdout,lang==='en'?/snapshots/:/快照/)
  const p=run(['compare',...args],JSON.stringify(data,null,2))
  a.equal(p.status,0);a.equal(p.stderr,'')
  a.equal(JSON.parse(p.stdout).pairs[0].changes[1].text,'new')
 })
 test(lang+' stdio handshake, listing, tool call, typed errors and recovery',()=>{
  const out=session([init,ready,req('ping',2),req('tools/list',3,{}),call(4,data),
    call(5,{...data,threshold:0}),call(6,{...data,old:[{path:'../secret',text:'private'}]}),
    req('tools/call',7,{name:'bad',arguments:{}}),req('missing',8),req('ping',9)],args)
  a.deepEqual(out.map(x=>x.id),[1,2,3,4,5,6,7,8,9])
  a.equal(out[0].result.protocolVersion,'2025-11-25')
  a.deepEqual(out[1].result,{})
  const tool=out[2].result.tools[0]
  a.match(tool.description,lang==='en'?/snapshot/:/快照/)
  a.equal(tool.inputSchema.properties.old.items.additionalProperties,false)
  const report=out[3].result.structuredContent
  a.deepEqual(JSON.parse(out[3].result.content[0].text),report)
  a.equal(report.pairs[0].from,'旧.md')
  a.equal(report.pairs[0].changes[0].text,'old')
  a.equal(out[4].result.isError,true);a.ok(out[5].result.isError)
  a.doesNotMatch(JSON.stringify(out[5]),/private|secret/)
  a.equal(out[6].error.code,-32602);a.equal(out[7].error.code,-32601)
  a.deepEqual(out[8].result,{})
 })
}
test('bad or oversized frames recover, notification is silent',()=>{
 const out=session(['{', '1'.repeat(2097153),req('tools/list',0),init,ready,req('other'),call('yes',{...data,decisions:[]})])
 a.equal(out.length,5);a.equal(out[0].error.code,-32700)
 a.ok(out[1].error);a.ok(out[2].error);a.equal(out[4].id,'yes')
 a.equal(out[4].result.structuredContent.pairs.length,0)
})
test('unknown protocol negotiates supported version and ping stays live',()=>{
 const out=session([init.replace('2025-11-25','2099-01-01'),ready,req('ping',0)])
 a.equal(out[0].result.protocolVersion,'2025-11-25');a.deepEqual(out[1].result,{})
})
test('malformed CLI input never echoes bytes',()=>{
 for(const input of ['oops-secret','{"old":[],"new":[],"private":true}','x'.repeat(2097153)]){
  const p=run(['compare'],input);a.equal(p.status,1);a.equal(p.stdout,'')
  a.doesNotMatch(p.stderr,/secret|private/);a.ok(p.stderr.length<200)
 }
})
test('fragmented multibyte input works before stdin closes',{timeout:10000},async()=>{
 const p=spawn(process.execPath,[main],{stdio:['pipe','pipe','pipe'],timeout:8000})
 try {
  const it=require('node:readline').createInterface({input:p.stdout})[Symbol.asyncIterator]()
  p.stdin.write(init+'\r\n')
  a.equal(JSON.parse((await it.next()).value).id,1)
  const frame=Buffer.from(ready+'\n'+call(2,data)+'\n')
  const cut=frame.indexOf('旧')+1
  p.stdin.write(frame.subarray(0,cut))
  await new Promise(r=>setImmediate(r))
  p.stdin.write(frame.subarray(cut))
  a.equal(JSON.parse((await it.next()).value).result.structuredContent.pairs[0].from,'旧.md')
 } finally { p.stdin.end() }
})
