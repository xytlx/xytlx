'use strict'
const test=require('node:test'),a=require('node:assert/strict')
const {spawnSync,spawn}=require('node:child_process')
const file=__dirname+'/../adapter/main.cjs'
const inventory='full_name,visibility,language\nbay/iris,public,Go\nbay/reed,public,JS\nbay/hide,private,Go'
const args={inventory,rules:[{field:'language',value:'Go',folder:'Sea/Logs'}]}
const run=(argv,input='')=>spawnSync(process.execPath,[file,...argv],{input,encoding:'utf8'})
test('uninitialized calls fail, negotiation advertises supported version, unknown tools fail safely',()=>{
 const r=run([],[call(0,args),init.replace('2025-11-25','2024-11-05'),ready,rpc(2,'tools/call',{name:'wrong',arguments:args}),rpc(3,'ping')].join('\n')+'\n')
 const [early,hello,wrong,ping]=r.stdout.trim().split('\n').map(JSON.parse)
 a.equal(early.error.code,-32002);a.equal(hello.result.protocolVersion,'2025-11-25')
 a.equal(wrong.error.code,-32602);a.deepEqual(ping.result,{})
})
test('CLI JSON mode respects confirmation and invalid language falls back to English',()=>{
 const r=run(['--cli','--json','--lang','xx'],JSON.stringify({inventory:'bay/iris',confirmLinks:true}))
 a.deepEqual(JSON.parse(r.stdout).unclassified,['bay/iris']);a.match(r.stdout,/Unclassified/)
})
test('CLI emits real Markdown and bilingual help',()=>{
 const r=run(['--cli'],JSON.stringify(args))
 a.equal(r.status,0);a.match(r.stdout,/Logs/);a.doesNotMatch(r.stdout,/hide/)
 a.match(run(['--cli','--lang','zh-CN'],inventory).stdout,/未归类/)
 a.match(run(['--help']).stdout,/stdin/);a.match(run(['--lang','zh-CN','--help']).stdout,/目录/)
 a.notEqual(run(['--cli'],'{').status,0)
 a.notEqual(run(['--read','foo']).status,0)
})
const rpc=(id,method,params={})=>JSON.stringify({jsonrpc:'2.0',id,method,params})
const init=rpc(1,'initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'reader',version:'1'},capabilities:{}})
const ready=rpc(undefined,'notifications/initialized')
const call=(id,arg)=>rpc(id,'tools/call',{name:'build_directory',arguments:arg})
for(const lang of ['en','zh-CN'])test('stdio handshake, recovery and output in '+lang,()=>{
 const requests=[init,ready,rpc('a','ping'),rpc(3,'tools/list'),'{',rpc(5,'oops'),call(6,{inventory:'bad'}),call(7,args),call(8,{...args,source:'path'}),rpc(9,'ping')]
 const r=run(['--lang',lang],requests.join('\r\n')+'\n')
 a.equal(r.status,0);a.equal(r.stderr,'')
 const [hello,pong,list,parse,method,invalid,success,extra,last]=r.stdout.trim().split('\n').map(JSON.parse)
 a.equal(hello.result.protocolVersion,'2025-11-25');a.equal(pong.id,'a');a.deepEqual(pong.result,{})
 const tool=list.result.tools[0];a.equal(tool.name,'build_directory');a.deepEqual(tool.inputSchema.required,['inventory'])
 a.match(tool.description,lang==='en'?/public/:/公开/)
 a.equal(parse.error.code,-32700);a.equal(method.error.code,-32601)
 a.equal(invalid.result.isError,true);a.equal(extra.result.isError,true)
 const out=JSON.parse(success.result.content[0].text)
 a.deepEqual(out.unclassified,['bay/reed']);a.deepEqual(out.tree[0].children[0].repos,['bay/iris'])
 a.doesNotMatch(JSON.stringify(out),/hide/);a.match(out.markdown,lang==='en'?/Unclassified/:/未归类/)
 a.deepEqual(last.result,{})
})
test('real pipe returns before EOF, survives split frames and size limit',async t=>{
 const p=spawn(process.execPath,[file]);t.after(()=>p.kill())
 const lines=require('node:readline').createInterface({input:p.stdout})[Symbol.asyncIterator]()
 const read=async()=>JSON.parse((await lines.next()).value)
 p.stdin.write(init.slice(0,12));p.stdin.write(init.slice(12)+'\n'+ready+'\n')
 a.equal((await read()).id,1)
 p.stdin.write('y'.repeat(4200000)+'\n'+rpc(4,'ping')+'\n')
 a.ok((await read()).error);a.equal((await read()).id,4)
 p.stdin.end()
})
