#!/usr/bin/env node
'use strict';
const {once}=require('node:events');
const {schema,draw}=require('./core.cjs');
const version='2025-11-25';
const tool={
  name:'hazelwing_draw',
  title:'LXTopoHazelwing',
  description:'Draw a static SVG from explicit device IDs, zones, named ports and labelled links. No discovery or network access. Returns the editable graph and warnings (zero-based link indices). Choose en or zh-CN for messages.',
  inputSchema:{type:'object',properties:{
    graph:{...schema,description:'Explicit inventory. Device IDs must be unique. Links reference exact device IDs and port names.'},
    language:{type:'string',enum:['en','zh-CN'],default:'en'}
  },required:['graph'],additionalProperties:false},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const bad=()=>error(null,-32600,'Invalid Request');
const fail=text=>({isError:true,content:[{type:'text',text}]});
function dispatch(msg){
  if(!object(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string')return bad();
  if(!Object.hasOwn(msg,'id'))return null;
  const {id,params={},method}=msg;
  if(typeof id!=='string'&&!Number.isSafeInteger(id))return bad();
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>error(id,-32602,'Invalid params');
  if(!object(params))return invalid();
  switch(method){
    case 'initialize':
      if(typeof params.protocolVersion!=='string'||!object(params.capabilities)||!object(params.clientInfo))return invalid();
      return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXTopoHazelwing',version:'0.1.0'}});
    case 'ping':return ok({});
    case 'tools/list':return ok({tools:[tool]});
    case 'tools/call':{
      if(params.name!==tool.name)return invalid();
      const args=params.arguments;
      if(!object(args)||Object.keys(args).some(k=>!['graph','language'].includes(k))||
        ('language' in args&&!['en','zh-CN'].includes(args.language))){
        return ok(fail(args?.language==='zh-CN'?'仅提供 graph 和可选的 language。':'Supply graph and optional language (en or zh-CN).'));
      }
      try{
        const result=draw(args.graph,args.language);
        return ok({content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result,isError:false});
      }catch(err){return ok(fail(err.message))}
    }
    default:return error(id,-32601,'Method not found');
  }
}

// Bound an incomplete line as well as complete messages. Discard up to the next LF after overflow.
async function serve(){
  const buffer=Buffer.alloc(512*1024);
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0,overflow=false;
  async function finish(){
    let reply;
    if(overflow)reply=bad();
    else {
      try{reply=dispatch(JSON.parse(decoder.decode(buffer.subarray(0,size))))}
      catch{reply=error(null,-32700,'Parse error')}
    }
    size=0; overflow=false;
    if(reply&&!process.stdout.write(JSON.stringify(reply)+'\n'))await once(process.stdout,'drain');
  }
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const p=chunk.indexOf(10,start),end=p<0?chunk.length:p;
      if(!overflow){
        if(size+end-start>buffer.length)overflow=true;
        else size+=chunk.copy(buffer,size,start,end);
      }
      if(p<0)break;
      await finish();
      start=end+1;
    }
  }
  if(size||overflow)await finish();
}
serve().catch(()=>{process.exitCode=1});
