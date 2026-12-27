'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync,spawn}=require('node:child_process')
const {join}=require('node:path')
const main=join(process.env.ADAPTER_DIR||join(__dirname,'../adapter'),'main.cjs')
const msg=(id,method,params)=>({jsonrpc:'2.0',id,method,params})
const init=msg(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}})
const ready=msg(undefined,'notifications/initialized')
const call=(i,args)=>msg(i,'tools/call',{name:'name_plans',arguments:args})
const input={project:'Atlas',existing:['PLAN-002-api.md'],plans:[{title:'中文 设计',body:'A\nB'}],action:'reserve'}
function session(lines,args=[]){
  const r=spawnSync(process.execPath,[main,...args],{input:lines.map(v=>typeof v==='string'?v:JSON.stringify(v)).join('\r\n')+'\n',encoding:'utf8',timeout:8000})
  assert.equal(r.status,0,r.stderr)
  assert.equal(r.stderr,'')
  return r.stdout.trimEnd().split('\n').map(line=>JSON.parse(line))
}
test('discovery, preview, reserve and undo through stdio',()=>{
  const a=session([init,ready,msg('p','ping'),msg(2,'tools/list'),call(3,input),call(4,{...input,action:'preview'})])
  assert.deepEqual(a.map(m=>m.id),[1,'p',2,3,4])
  assert.equal(a[0].result.protocolVersion,'2025-11-25')
  assert.deepEqual(a[1].result,{})
  assert.equal(a[2].result.tools[0].name,'name_plans')
  const out=JSON.parse(a[3].result.content[0].text)
  assert.deepEqual(out.files,[{number:3,name:'PLAN-003-中文-设计.md',content:'A\nB'}])
  assert.deepEqual(out,a[3].result.structuredContent)
  assert.equal(a[4].result.structuredContent.index.last,0)
  const b=session([init,ready,call(2,{action:'undo',index:out.index})])
  assert.equal(b[1].result.structuredContent.index.reservations.length,0)
})
test('bad requests and oversized lines recover, localized errors, fallback version',()=>{
  const a=session(['{',null,msg(5,'tools/list'),{...init,params:{...init.params,protocolVersion:'other'}},ready,
    msg(undefined,'notifications/cancelled'),msg(6,'oops'),msg(7,'tools/call',{name:'other'}),call(8,{...input,existing:['../test.md']}),
    ' '.repeat(2097153),call(9,input)],['--lang','zh-CN'])
  assert.deepEqual(a.map(r=>r.error?.code),[-32700,-32600,-32002,undefined,-32601,-32602,undefined,-32700,undefined])
  assert.equal(a[3].result.protocolVersion,'2025-11-25')
  assert.equal(a[6].result.isError,true)
  assert.match(a[6].result.content[0].text,/文件名/)
  assert.equal(a.at(-1).result.structuredContent.files[0].number,3)
})
test('interactive handshake before EOF, split UTF-8 payload',async t=>{
  const child=spawn(process.execPath,[main])
  t.after(()=>child.kill())
  const iter=require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]()
  child.stdin.write(JSON.stringify(init)+'\n')
  assert.equal(JSON.parse((await iter.next()).value).id,1)
  const b=Buffer.from(JSON.stringify(ready)+'\n'+JSON.stringify(call(8,input))+'\n')
  const i=b.indexOf('中')+1
  child.stdin.write(b.subarray(0,i))
  child.stdin.end(b.subarray(i))
  assert.equal(JSON.parse((await iter.next()).value).result.structuredContent.files[0].name,'PLAN-003-中文-设计.md')
})
test('help in English and Simplified Chinese',()=>{
  for(const [arg,re] of [['en',/project/],['zh-CN',/项目/],['xx',/project/]]){
    const r=spawnSync(process.execPath,[main,'--help','--lang',arg],{encoding:'utf8'})
    assert.equal(r.status,0)
    assert.match(r.stdout,re)
  }
})
