'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync,spawn}=require('node:child_process')
const {join}=require('node:path')
const {createInterface}=require('node:readline')
const file=join(__dirname,'..','adapter','main.cjs')
const input={branches:['main','dev'],worktrees:'worktree /src/app\nHEAD '+'1'.repeat(40)+'\nbranch refs/heads/main\n',tasks:[
  {name:'Cards',root:'/scratch',folder:'cards',mode:'new',branch:'ui/cards',base:'dev'},
  {name:'验证',root:'D:/审核',folder:'版本 1',mode:'reuse',branch:'dev'}]}
const run=(args=[],stdin='')=>spawnSync(process.execPath,[file,...args],{input:stdin,encoding:'utf8',timeout:7000,maxBuffer:5000000})
const rpc=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params})
const init=rpc(0,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'tests',version:'1'}})
const ready=rpc(undefined,'notifications/initialized')
const call=(id,args)=>rpc(id,'tools/call',{name:'plan_worktrees',arguments:args})
test('CLI plans stdin, bilingual help and errors, no accidental stdout',()=>{
  assert.match(run(['--help']).stdout,/--plan/)
  assert.match(run(['--lang','zh-CN','--help']).stdout,/工作树/)
  const p=run(['--plan'],JSON.stringify(input))
  assert.equal(p.status,0,p.stderr)
  assert.equal(JSON.parse(p.stdout).rows[1].path,'D:/审核/版本 1')
  const invalid=run(['--plan','--lang','zh-CN'],'{broken')
  assert.equal(invalid.status,1)
  assert.match(invalid.stderr,/输入/)
  assert.equal(invalid.stdout,'')
  const blocked=run(['--plan'],JSON.stringify({...input,occupied:['/scratch/cards']}))
  assert.equal(blocked.status,2)
  assert.equal(JSON.parse(blocked.stdout).blocked,1)
  assert.equal(run(['--plan'],'a'.repeat(1048577)).status,1)
})
for(const lang of ['en','zh-CN'])test('live stdio handshake and call '+lang,{timeout:10000},async t=>{
  const child=spawn(process.execPath,[file,'--lang',lang],{stdio:['pipe','pipe','pipe']})
  t.after(()=>child.kill())
  const stream=createInterface({input:child.stdout})[Symbol.asyncIterator]()
  const request=async msg=>{
    child.stdin.write(msg+'\r\n')
    const res=JSON.parse((await stream.next()).value)
    assert.equal(res.jsonrpc,'2.0')
    return res
  }
  assert.equal((await request(init)).result.protocolVersion,'2025-11-25')
  child.stdin.write(ready+'\n')
  const listing=await request(rpc(1,'tools/list',{}))
  const tool=listing.result.tools[0]
  assert.equal(tool.name,'plan_worktrees')
  assert.equal(tool.inputSchema.properties.tasks.items.additionalProperties,false)
  assert.match(tool.description,lang==='en'?/worktree/i:/工作树/)
  const r=await request(call('a',input))
  assert.equal(r.id,'a')
  assert.equal(r.result.isError,false)
  assert.deepEqual(JSON.parse(r.result.content[0].text),r.result.structuredContent)
  assert.equal(r.result.structuredContent.rows[0].argv.at(-1),'refs/heads/dev')
  const blocked=(await request(call(2,{...input,occupied:['/scratch/cards']}))).result
  assert.ok(blocked.isError)
  assert.match(blocked.structuredContent.rows[0].issues[0].message,lang==='en'?/reserved/:/占用/)
  assert.equal(blocked.structuredContent.rows[1].path,'D:/审核/版本 1')
  const bad=await request(call(3,{...input,unknown:true}))
  assert.equal(bad.result.isError,true)
  assert.deepEqual((await request(rpc(4,'ping'))).result,{})
  child.stdin.end()
})
test('framing, negotiation, protocol errors, oversized frame, recovery',()=>{
  const batch=['{', '[]', rpc(1,'tools/list'),init.replace('2025-11-25','future'),ready,rpc(2,'unknown'),
    rpc(3,'tools/call',{name:'wrong'}),rpc(4,'tools/call',null),'a'.repeat(1048577),
    rpc(undefined,'notifications/cancelled'),call(5,input)].join('\n')+'\n'
  const p=run([],batch)
  assert.equal(p.status,0,p.stderr)
  assert.equal(p.stderr,'')
  const rows=p.stdout.trim().split('\n').map(JSON.parse)
  assert.deepEqual(rows.map(r=>r.error?.code),[-32700,-32600,-32002,undefined,-32601,-32602,-32602,-32700,undefined])
  assert.equal(rows[3].result.protocolVersion,'2025-11-25')
  assert.equal(rows.at(-1).result.structuredContent.ready,2)
})
