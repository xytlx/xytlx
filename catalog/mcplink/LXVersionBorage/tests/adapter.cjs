'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const main=path.resolve(process.env.LXVB_ADAPTER || path.join(__dirname,'../adapter'),'main.cjs')
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params})
const call=(id,args,name='lxvb_resolve')=>rpc(id,'tools/call',{name,arguments:args})
const handshake=[rpc(0,'initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'local',version:'1'},capabilities:{}}),rpc(undefined,'notifications/initialized')]
function session(messages,language) {
  const input=messages.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n'
  const child=spawnSync(process.execPath,[main,...(language?['--lang',language]:[])],{input,encoding:'utf8',timeout:10000,maxBuffer:8*1024*1024})
  assert.equal(child.status,0,'The stdio process must accept requests and exit cleanly on EOF')
  assert.equal(child.stderr,'')
  return child.stdout.trim().split('\n').map(x=>JSON.parse(x))
}
const e={name:'read_sample',version:'1.1.0',range:'^2.0.0',description:'用户文本 <svg>'}
const args={entries:[e],target:'2.1.0'}
test('negotiates 2025-11-25 and lists only the two registry operations',()=>{
  const [init,list,ping]=session([...handshake,rpc(1,'tools/list'),rpc('ping','ping')])
  assert.equal(init.result.protocolVersion,'2025-11-25')
  assert.deepEqual(list.result.tools.map(t=>t.name),['lxvb_resolve','lxvb_compare'])
  for(const t of list.result.tools) {
    assert.equal(t.inputSchema.additionalProperties,false)
    assert.ok(t.inputSchema.properties.entries.items.properties.range)
    assert.ok(t.annotations.readOnlyHint)
  }
  assert.equal(ping.id,'ping')
})
test('resolves user definitions and compares in Chinese without invoking tools',()=>{
  const [,,one,two]=session([...handshake,rpc(2,'tools/list'),call(3,args),call(4,{...args,language:'zh-CN',baseline:'1.0.0'},'lxvb_compare')])
  assert.equal(one.result.isError,false)
  const data=one.result.structuredContent
  assert.deepEqual(JSON.parse(one.result.content[0].text),data)
  assert.equal(data.manifest.tools[0].description,e.description)
  assert.equal(data.decisions[0].message,'Selected')
  assert.equal(two.result.structuredContent.changes[0].kind,'added')
  assert.equal(two.result.structuredContent.after.decisions[0].message,'已选中')
})
test('errors are isolated, with Chinese recovery and no partial manifest',()=>{
  const [init,unknown,tool,invalid,conflict,ok]=session([...handshake,rpc(2,'unknown'),call(3,{},'read_sample'),call(4,{...args,target:'bad'}),call(5,{...args,entries:[e,e]}),call(6,args)],'zh-CN')
  assert.equal(init.result.serverInfo.version,'0.1.0')
  assert.equal(unknown.error.code,-32601)
  assert.equal(tool.error.code,-32602)
  assert.ok(invalid.result.isError);assert.match(invalid.result.content[0].text,/版本/)
  assert.ok(conflict.result.isError);assert.equal(conflict.result.structuredContent.manifest,null)
  assert.equal(ok.result.structuredContent.decisions[0].message,'已选中')
})
test('malformed, oversize, duplicate keys, invalid schemas and framing recover',()=>{
  const [init,a,b,c,d,f,g,h]=session([...handshake,'{not json','x'.repeat(524289),'{"a":1,"a":2}',call(7,{...args,entries:[{...e,inputSchema:{type:'string'}}]}),call(8,{...args,entries:Array(501).fill(e)}),rpc(9,'tools/call'),call('done',args)])
  assert.equal(init.id,0)
  assert.equal(a.error.code,-32700);assert.equal(b.error.code,-32600);assert.equal(c.error.code,-32700)
  assert.equal(d.result.isError,true);assert.equal(f.result.isError,true)
  assert.equal(g.error.code,-32602);assert.equal(h.id,'done');assert.ok(h.result.structuredContent.ok)
})
test('does not disclose source data or accept calls before initialization',()=>{
  const [err,init,list]=session([call(1,args),...handshake,rpc(2,'tools/list')],'invalid')
  assert.ok(err.error);assert.ok(!JSON.stringify(err).includes(e.description))
  assert.ok(init.result.capabilities.tools)
  assert.match(list.result.tools[0].description,/target/)
})
test('tolerates empty CRLF lines from Windows terminals',()=>{
  const replies=session(['\r',...handshake,'\r',rpc(1,'ping'),''])
  assert.deepEqual(replies.map(x=>x.id),[0,1])
})
