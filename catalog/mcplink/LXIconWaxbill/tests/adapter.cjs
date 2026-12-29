const test=require('node:test'),a=require('node:assert/strict')
const {spawnSync}=require('node:child_process'),path=require('node:path')
const {png,uri}=require('./png.cjs')
const main=process.env.WAXBILL_MAIN||path.resolve(__dirname,'../adapter/main.cjs')
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params})
const call=(id,args,name='lxiw_icons')=>rpc(id,'tools/call',{name,arguments:args})
function run(...lines){
  const input=[rpc(1,'initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'Desk',version:'1'},capabilities:{}}),rpc(undefined,'notifications/initialized'),...lines].map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n'
  const child=spawnSync(process.execPath,[main],{encoding:'utf8',input,timeout:30000})
  a.equal(child.stderr,'');a.equal(child.status,0)
  const [init,...out]=child.stdout.trim().split('\n').map(JSON.parse)
  a.equal(init.result.protocolVersion,'2025-11-25')
  a.ok(init.result.capabilities.tools)
  a.equal(out.length,lines.length)
  return out
}
test('stdio handshake, real PNG and named tool selection, bilingual reports',()=>{
  const b=png(19),data=uri(b)
  const [list,en,zh]=run(rpc(2,'tools/list'),call(3,{icons:[{base64:b.toString('base64'),theme:'LIGHT'}]}),
    call(4,{document:{result:{tools:[{name:'a',icons:[{}]},{name:'b',icons:[{src:data,sizes:['2X2']}]}]}},group:1,language:'zh-CN'}))
  a.equal(list.result.tools[0].name,'lxiw_icons');a.equal(list.result.tools[0].inputSchema.type,'object')
  a.deepEqual(JSON.parse(en.result.content[0].text).icons,[{src:data,mimeType:'image/png',sizes:['19x19'],theme:'light'}])
  a.match(zh.result.content[0].text,/尺寸/);a.equal(zh.result.structuredContent.icons[0].src,data)
})
test('protocol errors, size cap, tool errors and continued service',()=>{
  const out=run('{',rpc(3,'bad'),call(4,{},'bad'),call(5,{icons:[{src:'https://example.invalid/x'}]}),call(6,{icons:[{}],language:'zh-CN'}),'x'.repeat(2097153),rpc(8,'ping'),call(9,{icons:[],language:'fr'}))
  a.equal(out[0].error.code,-32700);a.equal(out[1].error.code,-32601);a.equal(out[2].error.code,-32602)
  a.ok(out[3].result.isError);a.match(out[4].result.content[0].text,/[\u4e00-\u9fff]/)
  a.ok(out[5].error);a.deepEqual(out[6].result,{});a.ok(out[7].error||out[7].result.isError)
})
test('multi-tool imports require disambiguation and never return other tool content',()=>{
  const document={tools:[{name:'skip'},{name:'a',icons:[{src:uri(png())}]},{name:'b',icons:[{src:'file:test'}]}]}
  const [ask,first,second]=run(call(2,{document}),call(3,{document,group:0}),call(4,{document,group:1}))
  a.deepEqual(ask.result.structuredContent.groups,['a','b'])
  a.ok(ask.result.isError)
  a.equal(first.result.structuredContent.icons.length,1)
  a.equal(first.result.content[0].text.includes('file:test'),false)
  a.equal(second.result.structuredContent.report[0].codes[0],'external')
})
