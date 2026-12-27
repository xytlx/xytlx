'use strict'
const test=require('node:test')
const a=require('node:assert/strict')
const {spawnSync,spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const entry=require('node:path').resolve(__dirname,'../adapter/main.cjs')
const input={prs:[{repo:'org/r',number:5,head:'api',base:'main',review:'approved'},
  {repo:'org/r',number:6,head:'ui',base:'api',review:'approved'}],steps:[{id:'org/r#5',action:'merge'}]}
const rpc=(id,method,params={})=>JSON.stringify({jsonrpc:'2.0',id,method,params})
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'probe',version:'1'}})
const started=rpc(undefined,'notifications/initialized')
const call=(id,args)=>rpc(id,'tools/call',{name:'plan_stack',arguments:args})
function cli(args,data='') {
  return spawnSync(process.execPath,[entry,...args],{encoding:'utf8',input:data,timeout:10000})
}
test('CLI reads stdin and supports English, Chinese and recovery hints',()=>{
  a.match(cli(['--help']).stdout,/plan/)
  a.match(cli(['--lang','zh-CN','--help']).stdout,/计划/)
  const raw=JSON.stringify(input)
  a.deepEqual(JSON.parse(cli(['plan'],raw).stdout).next,['org/r#6'])
  a.match(cli(['plan','--lang','zh-CN','--markdown'],raw).stdout,/改向/)
  a.match(cli(['plan','--lang','zh-CN'],'{').stderr,/格式/)
  a.notEqual(cli(['plan','--file','../bad']).status,0)
  a.notEqual(cli(['plan'],'x'.repeat(1048577)).status,0)
})
for(const lang of ['en','zh-CN']) test('interactive stdio handshake, split frames, discovery, call and errors '+lang,{timeout:20000},async t=>{
  const child=spawn(process.execPath,[entry,'--lang',lang],{stdio:'pipe'})
  t.after(()=>{if(child.exitCode===null) child.kill()})
  const replies=createInterface({input:child.stdout})[Symbol.asyncIterator]()
  let err=''
  child.stderr.on('data',s=>{err+=s})
  async function ask(line){
    child.stdin.write(line+'\r\n')
    const msg=JSON.parse((await replies.next()).value)
    a.equal(msg.jsonrpc,'2.0')
    return msg
  }
  a.equal((await ask(rpc(0,'ping'))).id,0)
  a.ok((await ask(rpc(0,'tools/list'))).error)
  child.stdin.write(init.slice(0,11))
  a.equal((await ask(init.slice(11))).result.protocolVersion,'2025-11-25')
  const tool=(await ask(started+'\n'+rpc(2,'tools/list'))).result.tools[0]
  a.equal(tool.name,'plan_stack')
  a.equal(tool.inputSchema.properties.prs.maxItems,100)
  a.match(tool.description,lang==='en'?/stack/:/堆栈/)
  a.equal((await ask('!!!')).error.code,-32700)
  a.equal((await ask('[')).error.code,-32700)
  a.equal((await ask('[]')).error.code,-32600)
  a.equal((await ask(rpc(3,'other'))).error.code,-32601)
  a.equal((await ask(rpc(4,'tools/call',{name:'bad'}))).error.code,-32602)
  a.equal((await ask('x'.repeat(1048577))).error.code,-32700)
  const invalid=(await ask(call(5,{prs:[]}))).result
  a.ok(invalid.isError)
  a.match(invalid.content[0].text,lang==='en'?/pull requests/:/拉取请求/)
  const out=(await ask(call(6,input))).result
  a.equal(out.isError,false)
  a.equal(out.structuredContent.retargets[0].to,'main')
  a.deepEqual(JSON.parse(out.content[0].text).next,['org/r#6'])
  a.equal((await ask(rpc('end','ping'))).id,'end')
  child.stdin.end()
  a.ok((await replies.next()).done)
  a.equal(err,'')
})
test('unsupported client version negotiates the supported version',()=>{
  const reply=cli([],init.replace('2025-11-25','1999-01-01')+'\n')
  a.equal(JSON.parse(reply.stdout).result.protocolVersion,'2025-11-25')
})
