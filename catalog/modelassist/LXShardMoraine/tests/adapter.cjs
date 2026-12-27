'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const main=require('node:path').resolve(process.env.LX_ADAPTER||__dirname+'/../adapter','main.cjs')
const msg=(method,id,params)=>({jsonrpc:'2.0',id,method,params})
const init=(protocolVersion='2025-11-25')=>msg('initialize',0,{protocolVersion,capabilities:{},clientInfo:{name:'test',version:'1'}})
const ready=msg('notifications/initialized')
const call=(entries,id=2)=>msg('tools/call',id,{name:'check_shards',arguments:{entries}})
function run(lines,args=[]){
  const input=lines.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n')+'\n'
  const result=spawnSync(process.execPath,[main,...args],{input,encoding:'utf8',timeout:10000,maxBuffer:4e6})
  assert.equal(result.status,0,result.stderr)
  assert.equal(result.stderr,'')
  return result.stdout.trim().split('\n').map(line=>JSON.parse(line))
}
test('real stdio handshake, discovery, sorted missing slots, notification silence',()=>{
  const a=run([init(),ready,msg('ping',1),msg('tools/list','list'),call(['S-3-of-3.gguf','S-1-of-3.gguf']),msg('notifications/cancelled')])
  assert.deepEqual(a.map(x=>x.id),[0,1,'list',2])
  assert.equal(a[0].result.protocolVersion,'2025-11-25')
  assert.deepEqual(a[1].result,{})
  assert.equal(a[2].result.tools[0].name,'check_shards')
  const r=a[3].result.structuredContent
  assert.equal(r.status,'issues')
  assert.deepEqual(r.groups[0].missing,[2])
  assert.equal(r.groups[0].rows[0].index,1)
  assert.deepEqual(JSON.parse(a[3].result.content[0].text),r)
})
test('invalid frames, state, unsupported command, oversized paths, failed calls and recovery',()=>{
  const a=run(['{',msg('tools/list',7),init('2020-01-01'),ready,msg('other',5),'x'.repeat(270000),
    call(['C:\\folder\\x.gguf']),call([{name:'x.gguf',path:'bad'}]),call([1]),call(['a-1-of-1.gguf'],3)])
  assert.equal(a.length,9)
  assert.equal(a[0].error.code,-32700)
  assert.ok(a[1].error)
  assert.equal(a[2].result.protocolVersion,'2025-11-25')
  assert.equal(a[3].error.code,-32601)
  assert.ok(a[4].error)
  for (const r of a.slice(5,8)) assert.equal(r.error.code,-32602)
  assert.equal(a[8].result.structuredContent.status,'unknown')
})
test('a live client can pause mid-frame, keep stdin open and reuse the process',{timeout:10000},async()=>{
  const proc=require('node:child_process').spawn(process.execPath,[main],{stdio:['pipe','pipe','pipe']})
  const reply=require('node:readline').createInterface({input:proc.stdout})[Symbol.asyncIterator]()
  try{
    proc.stdin.write('{"jsonrpc":"2.0",')
    await new Promise(resolve=>setImmediate(resolve))
    proc.stdin.write(JSON.stringify(init()).split(',').slice(1).join(',')+'\n')
    assert.equal(JSON.parse((await reply.next()).value).id,0)
    proc.stdin.write(JSON.stringify(ready)+'\n')
    proc.stdin.write(JSON.stringify(call(['雪-2-of-2.gguf']))+'\n')
    const result=JSON.parse((await reply.next()).value).result.structuredContent
    assert.deepEqual(result.groups[0].missing,[1])
    assert.equal(result.groups[0].stem,'雪')
  }finally{proc.stdin.end()}
})
test('typed metadata detects mismatch in Chinese; default and invalid language are English',()=>{
  const args=['--lang','zh-CN']
  const entries=['a','b'].map((version,i)=>({name:'z-'+(i+1)+'-of-2.gguf',meta:{'general.version':version,'split.no':i,'split.count':2}}))
  const a=run([init(),ready,msg('tools/list',1),call(entries)],args)
  assert.match(a[1].result.tools[0].description,/分卷/)
  assert.deepEqual(a[2].result.structuredContent.groups[0].conflicts,['general.version'])
  assert.match(a[2].result.structuredContent.note,/权重/)
  for(const lang of [[],['--lang','xx'],args]){
    const p=spawnSync(process.execPath,[main,...lang,'--help'],{encoding:'utf8'})
    assert.match(p.stdout,lang===args?/分卷/:/shard/)
  }
})
