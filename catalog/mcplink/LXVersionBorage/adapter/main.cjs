'use strict'
const registry=require('./core.cjs')
const {once}=require('node:events')
const language=process.argv[2]==='--lang'&&process.argv[3]==='zh-CN'?'zh-CN':'en'
const tr=(en,zh)=>language==='zh-CN'?zh:en
const version={type:'string',maxLength:128,pattern:registry.pattern}
const schema={type:'object',required:['type'],properties:{
  type:{const:'object'},properties:{type:'object'},required:{type:'array',items:{type:'string'},uniqueItems:true}
},additionalProperties:true,description:tr('Static JSON Schema. References are never fetched.','静态 JSON Schema，不读取外部引用。')}
const text={type:'string',maxLength:4096}
const entry={type:'object',additionalProperties:false,required:['name','version','range'],properties:{
  name:{type:'string',pattern:'^[A-Za-z0-9._-]{1,128}$'},
  version:{...version,description:tr('Tool SemVer, used after priority.','工具版本，优先级相同时比较。')},
  range:{type:'string',minLength:1,maxLength:512,description:tr('Allowed target versions. Use *, full SemVer, ^ or ~ plus full SemVer, or up to 8 space-separated comparisons (= > >= < <=). Prereleases compare directly.','目标范围可用 *、完整版本、^ 或 ~ 加完整版本，或最多 8 个空格分隔的比较条件 (= > >= < <=)。直接比较预发布版。')},
  priority:{type:'integer',minimum:-9999,maximum:9999,default:0,description:tr('Higher wins.','数值较大者优先。')},
  deprecated:{type:'boolean',default:false,description:tr('Exclude this registration.','排除此登记。')},
  description:text,title:text,inputSchema:schema,outputSchema:schema
}}
function definition(dual) {
  const properties={
    entries:{type:'array',items:entry,maxItems:500,description:tr('Static registrations, 256 KiB total.','静态登记，合计最多 256 KiB。')},
    target:{...version,description:tr('Target server release.','目标服务版本。')},
    language:{type:'string',enum:['en','zh-CN'],default:language}
  }
  const required=['entries','target']
  if(dual) {
    properties.baseline={...version,description:tr('Earlier server release to compare.','用于对比的基准服务版本。')}
    required.push('baseline')
  }
  return {
    name:dual?'lxvb_compare':'lxvb_resolve',
    description:dual?tr('Compare static selections for baseline and target. No tools run.','比较基准与目标的静态选择，不执行工具。'):
      tr('Resolve a static tools/list for a target release. Ties block the list. No tools run.','解析目标版本的静态 tools/list，最高排名并列时阻止生成。不执行工具。'),
    inputSchema:{type:'object',properties,required,additionalProperties:false},
    annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
  }
}
const tools=[definition(false),definition(true)]
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
const invalid=()=>error(null,-32600,tr('Invalid request or frame too large.','请求无效或帧过大。'))
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x)
let state='start'
function handle(req) {
  if(!object(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string')return invalid()
  const {id,method,params={}}=req
  if(id===undefined) {
    if(method==='notifications/initialized'&&state==='negotiating')state='ready'
    return
  }
  if(typeof id!=='string'&&!Number.isSafeInteger(id))return invalid()
  const bad=()=>error(id,-32602,tr('Check the method parameters and tool name.','请检查方法参数和工具名。'))
  const reply=result=>({jsonrpc:'2.0',id,result})
  if(!object(params))return bad()
  if(method==='ping')return reply({})
  if(method==='initialize') {
    if(state!=='start'||typeof params.protocolVersion!=='string'||!object(params.capabilities)||!object(params.clientInfo))return bad()
    state='negotiating'
    return reply({protocolVersion:'2025-11-25',capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXVersionBorage',version:'0.1.0'}})
  }
  if(state!=='ready')return error(id,-32002,tr('Initialize the session first.','请先完成初始化。'))
  if(method==='tools/list')return params.cursor===undefined?reply({tools}):bad()
  if(method!=='tools/call')return error(id,-32601,tr('Unknown method.','未知方法。'))
  const index=tools.findIndex(t=>t.name===params.name)
  if(index<0||!object(params.arguments))return bad()
  const args={language,...params.arguments}
  try {
    const data=(index?registry.compare:registry.resolve)(args)
    return reply({isError:!data.ok,structuredContent:data,content:[{type:'text',text:JSON.stringify(data)}]})
  } catch(err) {
    const message=registry.explain(err,args.language==='zh-CN'?'zh-CN':language)
    return reply({isError:true,content:[{type:'text',text:message}]})
  }
}
async function send(result) {
  if(result && !process.stdout.write(JSON.stringify(result)+'\n'))await once(process.stdout,'drain')
}
// Bound memory before decoding. Drop one oversized frame, then accept the next.
const max=524288
const utf8=new TextDecoder('utf-8',{fatal:true})
async function serve() {
  const frame=Buffer.alloc(max)
  let used=0,overflow=false
  async function finish() {
    if(overflow) await send(invalid())
    else if(used && !(used===1&&frame[0]===13)) {
      let req
      try {req=registry.read(utf8.decode(frame.subarray(0,used)),max)}
      catch {await send(error(null,-32700,tr('Invalid JSON or input limit exceeded.','JSON 无效或超出输入限制。')))}
      if(req!==undefined)await send(handle(req))
    }
    used=0;overflow=false
  }
  for await(const chunk of process.stdin) {
    for(let start=0;start<chunk.length;) {
      const lf=chunk.indexOf(10,start),end=lf<0?chunk.length:lf
      if(used+end-start>max)overflow=true
      if(!overflow)used+=chunk.copy(frame,used,start,end)
      if(lf<0)break
      await finish()
      start=end+1
    }
  }
  if(used||overflow)await finish()
}
serve().catch(()=>{process.exitCode=1})
