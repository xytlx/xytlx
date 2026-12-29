'use strict'
const {once}=require('node:events')
const {map,schema}=require('./core.js')
const version='2025-11-25'
const tool={
 name:'bittern_map',
 title:'Bounded context map',
 description:'Render a domain model as SVG, two CSV tables and lexical / ownership warnings. Use exact context and canonical term names. CS = customer/supplier, ACL = anti-corruption layer, OHS = open host service, PL = published language, CF = conformist. For these, from is upstream. SK = shared kernel and P = partnership are symmetric. Locale only changes generated text. No disk or network access.',
 annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
 inputSchema:{type:'object',properties:{model:schema,locale:{type:'string',enum:['en','zh-CN'],default:'en'}},required:['model'],additionalProperties:false}
}
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const err=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
const failure=text=>({isError:true,content:[{type:'text',text}]})
let initialized=false
function route(r){
 if(!object(r)||r.jsonrpc!=='2.0'||typeof r.method!=='string'||
    ('id' in r&&!(typeof r.id==='string'||Number.isSafeInteger(r.id))))return err(null,-32600,'Invalid request')
 const {id,method,params={}}=r
 if(id===undefined)return
 const ok=result=>({jsonrpc:'2.0',id,result})
 const invalid=()=>err(id,-32602,'Invalid parameters')
 if(!object(params))return invalid()
 if(method==='ping')return ok({})
 if(method==='initialize'){
  if(typeof params.protocolVersion!=='string'||!object(params.capabilities)||!object(params.clientInfo)||
    typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string')return invalid()
  initialized=true
  return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXBoundBittern',version:'0.1.0'}})
 }
 if(!initialized)return err(id,-32002,'Initialize first')
 if(method==='tools/list')return ok({tools:[tool]})
 if(method!=='tools/call')return err(id,-32601,'Method not found')
 if(params.name!==tool.name)return err(id,-32602,'Unknown tool')
 const args=params.arguments
 if(!object(args)||Object.keys(args).some(k=>!['model','locale'].includes(k))||
    ('locale' in args&&!['en','zh-CN'].includes(args.locale)))return ok(failure('Expected model and optional locale (en or zh-CN).'))
 try{
  const data=map(args.model,args.locale)
  return ok({isError:false,structuredContent:data,content:[{type:'text',text:JSON.stringify(data)}]})
 }catch(e){
  return ok(failure(e.message.startsWith('model')?e.message:'Invalid model'))
 }
}
async function send(r){
 if(r&&!process.stdout.write(JSON.stringify(r)+'\n'))await once(process.stdout,'drain')
}
const limit=1024*1024
async function listen(){
 const line=Buffer.alloc(limit)
 const decoder=new TextDecoder('utf-8',{fatal:true})
 let length=0
 async function dispatch(){
  if(length>limit)return send(err(null,-32600,'Line exceeds 1 MiB'))
  let message
  try{message=JSON.parse(decoder.decode(line.subarray(0,length)))}
  catch{return send(err(null,-32700,'Parse error'))}
  await send(route(message))
 }
 for await(const chunk of process.stdin){
  let start=0
  while(start<chunk.length){
   const newline=chunk.indexOf(10,start),end=newline<0?chunk.length:newline
   if(length+end-start<=limit)chunk.copy(line,length,start,end)
   length=Math.min(limit+1,length+end-start)
   if(newline<0)break
   await dispatch()
   start=end+1;length=0
  }
 }
 if(length)await dispatch()
}
process.stdout.on('error',()=>process.exit(1))
listen().catch(()=>{process.exitCode=1})
