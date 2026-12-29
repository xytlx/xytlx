'use strict'
const {schema,obj,expand,merge,ics,csv,label,problem,check}=require('./core.cjs')
const version='2025-11-25'
const common={plan:schema,language:{type:'string',enum:['en','zh-CN'],default:'en'},
 changes:{type:'string',maxLength:524288,description:'Append leave and handoffs as JSON text or CSV with type,task,date,person,until,to / 追加休假和交接记录'}}
const tools=[
 {name:'lxplover_plan',description:'Expand recurring duties and check availability, overlaps and transfers. No execution. / 展开值守并检查休假、重叠和交接，不执行任务。',inputSchema:obj(common,['plan'])},
 {name:'lxplover_export',description:'Return the full local-time calendar or duty roster as text. No file writes. / 返回完整本地时间日历或值守表文本，不写文件。',inputSchema:obj({...common,format:{type:'string',enum:['ics','csv']}},['plan','format'])}
].map(t=>({...t,annotations:{readOnlyHint:true,openWorldHint:false,destructiveHint:false,idempotentHint:true}}))
const text=(s,isError=false)=>({isError,content:[{type:'text',text:s}]})
const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
function toolCall(tool,args){
 const language=args.language??'en',L=k=>label(k,language)
 try{
  check(Object.keys(args).every(k=>Object.hasOwn(tool.inputSchema.properties,k))&&object(args.plan)&&['en','zh-CN'].includes(language))
  const data=expand('changes' in args?merge(args.plan,args.changes):args.plan)
  if(tool===tools[1]){
   check(['ics','csv'].includes(args.format))
   return text((args.format==='ics'?ics:csv)(data,language))
  }
  const summary=language==='zh-CN'?'值守 / 问题':'Duties / flagged'
  const report=data.rows.map(r=>[r.date,r.start+'–'+r.end,r.title,r.assigned||L('unassigned'),L(r.role),...r.issues.map(L)].join(' · '))
  return {...text([summary+' '+data.rows.length+' / '+data.flagged,...report].join('\n')),structuredContent:data}
 }catch(e){return text(problem(e,language),true)}
}
const error=(code,message)=>({error:{code,message}})
let ready=false
function dispatch(req){
 const bad=error(-32602,'Invalid parameters')
 if(!object(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string'||('id'in req&&typeof req.id!=='string'&&!Number.isSafeInteger(req.id)))
  return error(-32600,'Invalid request')
 if(!('id'in req))return
 const p=req.params===undefined?{}:req.params
 if(!object(p))return bad
 if(req.method==='initialize'){
  if(typeof p.protocolVersion!=='string'||!object(p.capabilities)||!object(p.clientInfo))return bad
  ready=true
  return {result:{protocolVersion:version,capabilities:{tools:{}},serverInfo:{name:'LXRoutinePlover',version:'0.1.0'}}}
 }
 if(req.method==='ping')return {result:{}}
 if(!ready)return error(-32002,'Initialize first')
 if(req.method==='tools/list')return {result:{tools}}
 if(req.method==='tools/call'){
  const tool=tools.find(t=>t.name===p.name)
  if(!tool||!object(p.arguments))return bad
  return {result:toolCall(tool,p.arguments)}
 }
 return error(-32601,'Method not found')
}
async function line(buf){
 let request,res
 if(!buf)res=error(-32600,'Line exceeds 1 MiB')
 else{
  try{request=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf));res=dispatch(request)}
  catch{res=error(-32700,'Parse error')}
 }
 if(!res)return
 const id=typeof request?.id==='string'||Number.isSafeInteger(request?.id)?request.id:null
 const ok=process.stdout.write(JSON.stringify({jsonrpc:'2.0',id,...res})+'\n')
 if(!ok)await require('node:events').once(process.stdout,'drain')
}
async function run(){
 let parts=[],size=0
 for await(const chunk of process.stdin){
  let start=0
  while(start<chunk.length){
   const end=chunk.indexOf(10,start),piece=chunk.subarray(start,end<0?chunk.length:end)
   size+=piece.length
   if(size<=1048576)parts.push(piece)
   if(end<0)break
   await line(size>1048576?null:Buffer.concat(parts))
   parts=[];size=0;start=end+1
  }
 }
 if(size)await line(size>1048576?null:Buffer.concat(parts))
}
run().catch(()=>{process.exitCode=1})
