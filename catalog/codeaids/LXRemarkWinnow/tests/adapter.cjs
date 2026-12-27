'use strict'
const {test} = require('node:test')
const a = require('node:assert/strict')
const {spawnSync} = require('node:child_process')
const path = require('node:path')
const main = process.env.WINNOW_ADAPTER || path.join(__dirname,'../adapter/main.cjs')
const source = '// Load items\r\nloadItems();\r\n// 待办 整理'
const args = {language:'javascript',source}
const rpc = (id, method, params) => ({jsonrpc:'2.0', id, method, params})
const init = (protocolVersion='2025-11-25') => rpc(0,'initialize',{protocolVersion,capabilities:{},clientInfo:{name:'probe',version:'1'}})
const ready = rpc(undefined,'notifications/initialized')
const call = (id,name,params) => rpc(id,'tools/call',{name,arguments:params})
const trim = (id,selections) => call(id,'trim_comments',{...args,selections})
function start(input,flags=[]) {
  const p = spawnSync(process.execPath,[main,...flags],{input,encoding:'utf8',timeout:15000,maxBuffer:8000000})
  a.equal(p.status,0,p.stderr)
  a.equal(p.stderr,'')
  return p.stdout
}
function run(messages, flags) {
  const input = messages.map(m=>typeof m === 'string'?m:JSON.stringify(m)).join('\r\n')+'\n'
  const out = start(input,flags)
  a.ok(out.endsWith('\n'))
  return out.slice(0,-1).split('\n').map(line=>{
    const o = JSON.parse(line)
    a.equal(o.jsonrpc,'2.0')
    return o
  })
}
const value = o=>JSON.parse(o.result.content[0].text)
test('interactive responses before EOF, including a split UTF-8 sequence', {timeout:10000}, async t=>{
  const child = require('node:child_process').spawn(process.execPath,[main])
  t.after(()=>child.stdin.end())
  const read = require('node:readline').createInterface({input:child.stdout})[Symbol.asyncIterator]()
  child.stdin.write(JSON.stringify(init())+'\n')
  a.equal(JSON.parse((await read.next()).value).id,0)
  const frame = Buffer.from(JSON.stringify(ready)+'\n'+JSON.stringify(call(6,'review_comments',args))+'\n')
  const cut = frame.indexOf('待')+1
  child.stdin.write(frame.subarray(0,cut))
  child.stdin.write(frame.subarray(cut))
  a.equal(value(JSON.parse((await read.next()).value)).protectedLines[0].line,3)
})
test('real stdio handshake, ping, discovery, suggestions and explicit edit',()=>{
  const result = run([init(),ready,rpc('a','ping'),rpc(2,'tools/list'),call(3,'review_comments',args),
    trim(4,[{line:1,original:'// Load items'}]),trim(5,[])])
  a.deepEqual(result.map(x=>x.id),[0,'a',2,3,4,5])
  a.equal(result[0].result.protocolVersion,'2025-11-25')
  a.deepEqual(result[1].result,{})
  const tools = result[2].result.tools
  a.deepEqual(tools.map(x=>x.name),['review_comments','trim_comments'])
  a.ok(tools.every(t=>t.annotations.readOnlyHint && t.inputSchema.additionalProperties===false))
  a.equal(value(result[3]).suggestions[0].identifier,'loadItems')
  a.deepEqual(value(result[4]),{source:'loadItems();\r\n// 待办 整理',removed:[1]})
  a.deepEqual(value(result[5]),{source,removed:[]})
})
test('malformed and oversized frames, stale edits, extra keys and bad types recover',()=>{
  const list = run(['{','[]',rpc(1,'tools/list'),init('old'),ready,rpc(2,'absent'),
    call(3,'other',args),call(4,'review_comments',{...args,path:'file.js'}),call(5,'review_comments',{...args,source:[1]}),
    trim(6,[{line:1,original:'// old'}]),trim(7,[{line:3,original:'// 待办 整理'}]),
    call(8,'review_comments',{...args,source:'x'.repeat(200001)}),'a'.repeat(4194305),
    rpc(undefined,'notifications/cancelled',{requestId:77}),rpc(9,'ping')])
  a.deepEqual(list.slice(0,3).map(x=>x.error.code),[-32700,-32600,-32002])
  a.equal(list[3].result.protocolVersion,'2025-11-25')
  a.deepEqual(list.slice(4,8).map(x=>x.error.code),[-32601,-32602,-32602,-32602])
  for(const item of list.slice(8,11)) a.equal(item.result.isError,true)
  a.equal(list[11].error.code,-32700)
  a.deepEqual(list[12].result,{})
  a.equal(list.length,13)
})
test('only explicit language changes prose, output data unchanged, bilingual CLI',()=>{
  for(const [lang,mark] of [['zh-CN',/注释/],['en',/comment/i],['xx',/comment/i]]) {
    const flags = ['--lang',lang]
    const [hello,index,answer] = run([init(),ready,rpc(1,'tools/list'),call(2,'review_comments',args)],flags)
    a.ok(hello.result.capabilities.tools)
    a.match(index.result.tools[0].description,mark)
    a.equal(value(answer).suggestions[0].original,'// Load items')
    a.match(start('',['--help',...flags]),mark)
  }
  a.ok(JSON.parse(start('',['--demo'])).suggestions.length)
})
