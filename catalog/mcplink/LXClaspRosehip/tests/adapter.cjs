'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawn,spawnSync}=require('node:child_process')
const {createInterface}=require('node:readline')
const {once}=require('node:events')
const path=require('node:path')
const root=process.env.ADAPTER_DIR || path.resolve(__dirname,'../adapter')
const main=path.join(root,'main.cjs')
const {sample}=require(path.join(root,'core.cjs'))
const V='2025-11-25'
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params})
const call=(id,p=sample(),name='ask_form')=>rpc(id,'tools/call',{name,arguments:p})
const answer=(id,action,content)=>({jsonrpc:'2.0',id,result:{action,content}})
const own={message:'Pick a color',requestedSchema:{type:'object',properties:{
  color:{type:'string'},bold:{type:'boolean'}},required:['color']}}
function client(t,...args){
  const proc=spawn(process.execPath,[main,...args],{stdio:'pipe',windowsHide:true})
  let err=''
  proc.stderr.on('data',b=>err+=b)
  const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
  const write=s=>proc.stdin.write(s)
  const send=x=>write(JSON.stringify(x)+'\n')
  const next=async()=>{
    let timer
    const {value,done}=await Promise.race([lines.next(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Missing protocol frame')),12000)
    })]).finally(()=>clearTimeout(timer))
    assert.equal(done,false,'Unexpected EOF')
    const row=JSON.parse(value)
    assert.equal(row.jsonrpc,'2.0')
    return row
  }
  const init=async(capabilities={elicitation:{form:{}}},v=V)=>{
    send(rpc(0,'initialize',{protocolVersion:v,clientInfo:{name:'test',version:'1'},capabilities}))
    const r=await next()
    assert.equal(r.result.protocolVersion,V)
    assert.ok(r.result.capabilities.tools)
    send(rpc(undefined,'notifications/initialized'))
  }
  const closed=once(proc,'close')
  t.after(async()=>{
    proc.stdin.end()
    const [code]=await closed
    assert.equal(err,'')
    assert.equal(code,0)
  })
  return {send,write,next,init}
}
test('framing, lifecycle, discovery, validation, bilingual check and recovery',async t=>{
  const c=client(t,'--lang','zh-CN')
  c.write('{bad}\n'+' '.repeat(66000)+'\n')
  assert.equal((await c.next()).error.code,-32700)
  assert.ok((await c.next()).error)
  c.send(rpc(2,'tools/list')); assert.ok((await c.next()).error)
  await c.init({},'2024-11-05')
  c.send(rpc(3,'tools/list'))
  const list=(await c.next()).result.tools
  assert.deepEqual(list.map(x=>x.name),['check_form','ask_form'])
  assert.match(list[0].description,/表单/)
  assert.ok(list[1].inputSchema.properties.requestedSchema.properties.properties)
  c.send(call(4,sample('zh-CN'),'check_form'))
  const valid=await c.next()
  assert.equal(valid.result.structuredContent.params.message,'选择书单样式')
  assert.equal(valid.result.structuredContent.formSupported,false)
  c.send(call(5,{...own,message:'password'}));const r=await c.next()
  assert.equal(r.result.isError,true)
  assert.doesNotMatch(JSON.stringify(r),/password/)
  c.send(call(6,own,'other'));assert.ok((await c.next()).error)
  c.send(rpc(7,'other'));assert.equal((await c.next()).error.code,-32601)
  const req=JSON.stringify(rpc(8,'ping'))
  c.write(req.slice(0,5));c.write(req.slice(5)+'\r\n')
  assert.deepEqual((await c.next()).result,{})
})
test('missing, malformed and URL-only declarations never elicit',async t=>{
  for(const cap of [{},{elicitation:{url:{}}},{elicitation:{form:false}},{elicitation:null}]){
    const c=client(t)
    await c.init(cap)
    c.send(call(1))
    const r=await c.next()
    assert.equal(r.id,1);assert.equal(r.result.isError,true)
    assert.match(r.result.content[0].text,/check_form/)
  }
})
test('real nested requests, reverse replies, unknown IDs, user decline and dismissal',async t=>{
  const c=client(t)
  await c.init()
  c.send(call('a',own));c.send(call(2,sample('zh-CN')))
  const a=await c.next(),b=await c.next()
  assert.equal(a.method,'elicitation/create');assert.notEqual(a.id,b.id)
  assert.deepEqual(a.params,{mode:'form',...own})
  assert.equal(b.params.message,'选择书单样式')
  c.send(answer('unknown','decline'))
  c.send(rpc('alive','ping'));assert.equal((await c.next()).id,'alive')
  c.send(answer(b.id,'decline'))
  const denied=await c.next()
  assert.equal(denied.id,2);assert.deepEqual(denied.result.structuredContent,{action:'decline'})
  c.send(answer(b.id,'accept',{}))
  const content={color:'青绿',bold:false}
  c.send(answer(a.id,'accept',content))
  const ok=await c.next()
  assert.equal(ok.id,'a');assert.equal(ok.result.isError,false)
  assert.deepEqual(ok.result.structuredContent,{action:'accept',content})
  c.send(call(3));const form=await c.next()
  c.send(answer(form.id,'cancel'))
  assert.deepEqual((await c.next()).result.structuredContent,{action:'cancel'})
})
test('legacy form, invalid replies and client errors cannot produce consent',async t=>{
  const c=client(t)
  await c.init({elicitation:{}})
  let id=0
  for(const a of [{error:{code:-32603,message:'do not echo'}},{result:{action:'accept',content:{}}},
    {result:{action:'accept',content:{color:'password'}}},{result:{action:'cancel',content:{}}},
    {result:{action:'accept',content:{color:'Red'}},error:{code:-32603,message:'failure'}}]){
    c.send(call(++id,own));const form=await c.next()
    assert.equal(form.method,'elicitation/create')
    c.send({jsonrpc:'2.0',id:form.id,...a})
    const r=await c.next()
    assert.equal(r.id,id);assert.equal(r.result.isError,true)
    assert.doesNotMatch(JSON.stringify(r),/do not echo|password/)
  }
})
test('abort cancels nested work, timeout is an error and late replies do nothing',async t=>{
  const c=client(t,'--timeout-ms','350')
  await c.init()
  c.send(call(9));const a=await c.next()
  c.send(rpc(undefined,'notifications/cancelled',{requestId:9}))
  const stop=await c.next()
  assert.equal(stop.method,'notifications/cancelled');assert.equal(stop.params.requestId,a.id)
  c.send(answer(a.id,'cancel'));c.send(call(10))
  const b=await c.next();assert.equal(b.method,'elicitation/create')
  assert.equal((await c.next()).params.requestId,b.id)
  const r=await c.next();assert.equal(r.id,10);assert.equal(r.result.isError,true)
  c.send(answer(b.id,'decline'));c.send(rpc(11,'ping'))
  assert.equal((await c.next()).id,11)
})
test('pending calls bounded and stdin EOF releases timers',async t=>{
  const c=client(t);await c.init()
  for(let i=1;i<=8;i++){c.send(call(i));assert.equal((await c.next()).method,'elicitation/create')}
  c.send(call(9));assert.equal((await c.next()).result.isError,true)
})
test('CLI sample, manual reply check, language and invalid payloads',()=>{
  const run=(args,input='')=>spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',windowsHide:true})
  assert.match(run(['--help','--lang','zh-CN']).stdout,/表单/)
  assert.match(run(['--lang','bad','--help']).stdout,/Usage/)
  const demo=run(['sample'])
  assert.equal(JSON.parse(demo.stdout).method,'elicitation/create')
  assert.equal(run(['check'],demo.stdout).status,0)
  const result={action:'accept',content:{color:'Sage'}}
  const out=run(['reply'],JSON.stringify({request:own,result}))
  assert.deepEqual(JSON.parse(out.stdout),result)
  for(const bad of ['{}','{',' '.repeat(67000)])assert.notEqual(run(['check'],bad).status,0)
})
test('bundled interactive client spawns only this server, waits for final consent',()=>{
  const run=(lines,lang='en')=>spawnSync(process.execPath,[path.join(root,'client.cjs'),'--lang',lang],{
    input:lines.join('\n')+'\n',encoding:'utf8',timeout:30000,windowsHide:true
  })
  for(const a of ['decline','cancel']){
    const out=run(['',a],'zh-CN')
    assert.equal(out.status,0)
    assert.match(out.stdout,/表单/)
    assert.ok(out.stdout.includes(JSON.stringify({action:a})))
  }
  const out=run([JSON.stringify(own),'fill','Olive','false','accept'])
  assert.equal(out.status,0)
  assert.match(out.stdout,/elicitation\/create/)
  assert.ok(out.stdout.includes('{"action":"accept","content":{"color":"Olive","bold":false}}'))
  const stop=run([JSON.stringify(own),'fill','Olive','false','cancel'])
  assert.ok(stop.stdout.endsWith('{"action":"cancel"}\n'))
  assert.notEqual(run(['{"message":"password"}','accept']).status,0)
})
