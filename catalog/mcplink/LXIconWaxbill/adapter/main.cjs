'use strict'
const {once}=require('node:events')
const core=require('./core.js')
const isObject=x=>x!==null && typeof x==='object' && !Array.isArray(x)
const item={
  type:'object',properties:{
    src:{type:'string',maxLength:349600,description:'Embedded data:image/png;base64,... URI. No external retrieval.'},
    base64:{type:'string',maxLength:349528,description:'Canonical Base64 of one static non-interlaced PNG, at most 256 KiB.'},
    sizes:{type:'array',items:{type:'string'},description:'Optional declarations to compare against the decoded dimensions.'},
    mimeType:{type:'string',description:'Optional declared MIME type.'},
    theme:{type:'string',description:'light or dark, omit for both. Case is normalized.'}
  },oneOf:[{required:['src']},{required:['base64']}]
}
const icons={type:'array',items:item,minItems:1,maxItems:24}
const tool={
  name:'lxiw_icons',
  description:'Validate embedded PNG bytes, compare declared sizes, MIME and themes, and produce MCP icons plus per-item diagnostics. Use icons OR document. Never reads paths or URLs.',
  inputSchema:{
    type:'object',additionalProperties:false,properties:{
      icons,
      document:{description:'MCP JSON object or array. Accepts serverInfo, tools/list, their result wrappers, one tool or icon list. Allows wrong-cased fields for repair.',
        anyOf:[{type:'object',properties:{serverInfo:{type:'object'},tools:{type:'array',items:{type:'object'},maxItems:256},icons,result:{type:'object'}}},{type:'array',items:{type:'object'},maxItems:256}]},
      language:{type:'string',enum:['en','zh-CN'],default:'en',description:'Report language.'},
      group:{type:'integer',minimum:0,maximum:255,description:'Zero-based index among groups with icons. Required for multiple groups.'}
    },oneOf:[{required:['icons']},{required:['document']}]
  },
  annotations:{readOnlyHint:true,openWorldHint:false,destructiveHint:false,idempotentHint:true}
}
function output(body){
  return {isError:!body.ok,structuredContent:body,content:[{type:'text',text:JSON.stringify(body)}]}
}
async function invoke(args){
  const lang=args?.language==='zh-CN'?'zh-CN':'en'
  const bad=key=>output({ok:false,error:core.msg(key,lang)})
  if(!isObject(args)|| Object.keys(args).some(k=>!['language','icons','document','group'].includes(k))
    || ('language' in args && !['en','zh-CN'].includes(args.language))
    || ('icons' in args)===('document' in args)) return bad('arguments')
  try{
    const groups='icons' in args?[{items:args.icons}]:core.groups(args.document)
    const index=args.group===undefined&&groups.length===1?0:args.group
    if(!Number.isInteger(index)||!groups[index]) return output({ok:false,error:core.msg('group',lang),groups:groups.map(x=>x.name)})
    const group=groups[index]
    return output(await core.inspect(group.items,lang,group.codes))
  } catch(e) {return bad(Object.hasOwn(core.messages,e.message)?e.message:'arguments')}
}
let initialized=false
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
async function dispatch(line){
  let request
  try{request=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(line))}
  catch{return error(null,-32700,'Parse error')}
  if(!isObject(request)||request.jsonrpc!=='2.0'||typeof request.method!=='string') return error(null,-32600,'Invalid request')
  const {id,method,params={}}=request
  if(id===undefined) return
  if(typeof id!=='string'&&!Number.isSafeInteger(id)) return error(null,-32600,'Invalid request')
  const reply=result=>({jsonrpc:'2.0',id,result})
  const invalid=()=>error(id,-32602,'Invalid parameters')
  if(!isObject(params)) return invalid()
  if(method==='ping') return reply({})
  if(method==='initialize'){
    initialized=true
    return reply({protocolVersion:'2025-11-25',capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXIconWaxbill',version:'0.1.0'}})
  }
  if(!initialized) return error(id,-32002,'Initialize first')
  if(method==='tools/list') return reply({tools:[tool]})
  if(method!=='tools/call') return error(id,-32601,'Method not found')
  if(params.name!==tool.name) return invalid()
  return reply(await invoke(params.arguments))
}
// Drain oversized lines in constant space and resume on the next delimiter.
async function main(){
  const buffer=Buffer.alloc(core.MAX_INPUT)
  let used=0,oversize=false
  async function flush(){
    const response=oversize?error(null,-32600,'Message exceeds 2 MiB'):await dispatch(buffer.subarray(0,used))
    if(response&&!process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain')
    used=0;oversize=false
  }
  for await(const chunk of process.stdin){
    for(let start=0;start<chunk.length;){
      const nl=chunk.indexOf(10,start),end=nl<0?chunk.length:nl
      if(used+end-start>buffer.length) oversize=true
      if(!oversize) used+=chunk.copy(buffer,used,start,end)
      if(nl<0) break
      await flush()
      start=nl+1
    }
  }
  if(used||oversize) await flush()
}
main().catch(()=>{process.exitCode=1})
