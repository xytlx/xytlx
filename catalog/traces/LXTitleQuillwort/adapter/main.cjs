'use strict'
const TQ=require('./core.cjs')
const {check,fields}=TQ
const protocol='2025-11-25'
const zh=process.argv[2]==='--lang' && process.argv[3]==='zh-CN'
const t=(a,b)=>zh?b:a
const string=(maxLength=200,minLength=1)=>({type:'string',minLength,maxLength})
const array=(items,maxItems=5000)=>({type:'array',items,maxItems})
const obj=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false})
const id=string(160),color={type:'string',enum:TQ.colors},labels=array(string(),32)
const session=obj({id,source:string(),title:string(),project:string(120,0),name:string(),
  color,mode:{type:'string',enum:TQ.modes},aliases:labels,pending:labels,dismissed:labels},['id'])
const snapshot=obj({format:{const:TQ.format},sessions:array(session)},['format','sessions'])
const edit=obj({id,name:string(200,0),color,aliases:labels},['id'])
const rule=obj({ids:{...array(id),minItems:1},template:{...string(),
  description:t('Use {project}, {title}, {id}, {n}. Manual titles are protected.','可用 {project}、{title}、{id}、{n}。跳过手动名。')},
  contains:string(200,0),color},['template'])
const common={snapshot,language:{type:'string',enum:['en','zh-CN']}}
const tools=[
  {name:'tquill_update',description:t('Use snapshot as a base or continue in memory. Merge sessions by ID, apply edits then a rule. Preview leaves memory unchanged. Return the complete index.',
    '以快照或当前内存为基础，按 ID 合并会话，再编辑、套用规则。预演不改内存。返回完整索引。'),
    inputSchema:obj({...common,sessions:array(session),edits:array(edit),rule,preview:{type:'boolean'}})},
  {name:'tquill_query',description:t('Find sessions by exact ID or text in titles, aliases, projects and IDs. Pass snapshot to query it without changing memory.',
    '按精确 ID 或标题、别名、项目和 ID 中的文字查找。传入快照可独立查询，不改内存。'),
    inputSchema:obj({...common,query:string(200,0),id,conflictsOnly:{type:'boolean'},
      offset:{type:'integer',minimum:0,maximum:5000},limit:{type:'integer',minimum:1,maximum:100}})}
]
let index=[],initialized=false
function validateSessions(rows) {
  check(Array.isArray(rows)&&rows.length<=5000)
  for(const r of rows){
    fields(r,Object.keys(session.properties))
    for(const key of Object.keys(r)) {
      check(r[key]!==null)
      if (['title','name','source'].includes(key)) TQ.str(r[key])
    }
  }
}
function invoke(tool,args) {
  const chinese=args?.language===undefined?zh:args.language==='zh-CN'
  const say=(a,b)=>chinese?b:a
  try {
    fields(args,Object.keys(tool.inputSchema.properties))
    if('language' in args) check(common.language.enum.includes(args.language))
    let base=index,data
    if ('snapshot' in args) {
      fields(args.snapshot,['format','sessions'])
      check(args.snapshot.format===TQ.format)
      validateSessions(args.snapshot.sessions)
      base=TQ.update([],{sessions:args.snapshot.sessions}).sessions
    }
    if(tool===tools[0]) {
      check(['sessions','snapshot','edits','rule'].some(key=>key in args))
      if('sessions' in args) validateSessions(args.sessions)
      if('preview' in args) check(typeof args.preview==='boolean')
      const out=TQ.update(base,args)
      data={message:args.preview?say('Preview only','仅预演'):say('Index updated','索引已更新'),
        snapshot:TQ.snapshot(out.sessions),skipped:out.skipped,conflicts:[...TQ.conflicts(out.sessions)]}
      if (!args.preview) index=out.sessions
    } else {
      const {query='',offset=0,limit=50,conflictsOnly=false}=args
      check(typeof conflictsOnly==='boolean' && Number.isInteger(offset)&&offset>=0&&offset<=5000&&
        Number.isInteger(limit)&&limit>=1&&limit<=100)
      if('id' in args) TQ.idOf(args.id)
      const conflicts=TQ.conflicts(base)
      const found=TQ.search(base,TQ.str(query,200,true)).filter(r=>
        (!args.id||r.id===args.id)&&(!conflictsOnly||conflicts.has(r.id)))
      data={message:say('Search complete','查询完成'),total:found.length,
        matches:found.slice(offset,offset+limit)}
    }
    return {content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data,isError:false}
  } catch(e) {
    const message=say('Check the snapshot, IDs, bounds and tool arguments. No changes made.',
      '请检查快照、ID、长度和工具参数。本次未做更改。')
    return {isError:true,content:[{type:'text',text:message}]}
  }
}
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
const invalid=()=>error(null,-32600,t('Invalid request','请求无效'))
function handle(req) {
  if(!req || req.jsonrpc!=='2.0'||typeof req.method!=='string') {
    if(req?.jsonrpc==='2.0' && ('result' in req||'error' in req))return
    return invalid()
  }
  if(!Object.hasOwn(req,'id')) return
  const {id,method,params={}}=req
  if(typeof id!=='string'&&!Number.isSafeInteger(id)) return invalid()
  const ok=result=>({jsonrpc:'2.0',id,result})
  const bad=()=>error(id,-32602,t('Invalid parameters','参数无效'))
  if(!params||typeof params!=='object'||Array.isArray(params))return bad()
  if(method==='ping')return ok({})
  if(method==='initialize'){
    if(typeof params.protocolVersion!=='string')return bad()
    initialized=true
    return ok({protocolVersion:protocol,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXTitleQuillwort',version:'0.1.0'}})
  }
  if(!initialized)return error(id,-32002,t('Initialize first','请先初始化'))
  if(method==='tools/list')return ok({tools})
  if(method==='tools/call'){
    const tool=tools.find(x=>x.name===params.name)
    if(!tool)return bad()
    return ok(invoke(tool,params.arguments===undefined?{}:params.arguments))
  }
  return error(id,-32601,t('Unknown method','未知方法'))
}
// Bound memory before decoding an untrusted frame. Resume at the next newline.
async function serve(){
  const max=4194304, decoder=new TextDecoder('utf-8',{fatal:true})
  let chunks=[],length=0
  for await(const input of process.stdin){
    let start=0
    while(start<input.length) {
      const pos=input.indexOf(10,start)
      const part=input.subarray(start,pos<0?input.length:pos)
      length+=part.length
      if(length<=max) chunks.push(part)
      if(pos<0)break
      let response
      if(length>max)response=invalid()
      else {
        try {response=handle(JSON.parse(decoder.decode(Buffer.concat(chunks))))}
        catch {response=error(null,-32700,t('Invalid JSON','JSON 无效'))}
      }
      if(response&&!process.stdout.write(JSON.stringify(response)+'\n'))
        await require('node:events').once(process.stdout,'drain')
      start=pos+1
      chunks=[]
      length=0
    }
  }
}
serve().catch(()=>{process.exitCode=1})
