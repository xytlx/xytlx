'use strict';
const {once}=require('node:events');
const {check,limits,namePattern}=require('./core.cjs');
const messages=require('./messages.json');
const language=process.argv[2]==='--language' && process.argv[3]==='zh-CN'?'zh-CN':'en';
const msg=messages[language];
const name='lxtt_check';
const protocolVersion='2025-11-25';
const object=v=>!!v && typeof v==='object' && !Array.isArray(v);
const text=value=>({type:'text',text:value});
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const invalid=()=>error(null,-32600,msg.bad);
function profileSchema(description){
  const properties={};
  for (const key of ['filters','tests','macros']) {
    properties[key]={type:'array',description:msg[key],uniqueItems:true,maxItems:limits.names,
      items:{type:'string',minLength:1,maxLength:limits.name,pattern:namePattern.source}};
  }
  return {type:'object',description,properties,additionalProperties:false};
}
const tool={
  name,description:msg.tool,
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:{type:'object',additionalProperties:false,required:['template','runtime'],
    properties:{
      template:{type:'string',minLength:1,maxLength:limits.template,pattern:'\\S',description:msg.source},
      runtime:profileSchema(msg.runtime),compare:profileSchema(msg.compare),
      language:{type:'string',enum:['en','zh-CN'],default:language,description:msg.language}
    }}
};
function call(args){
  const m=object(args)&&['en','zh-CN'].includes(args.language)?messages[args.language]:msg;
  try {
    const report=check(args);
    const description=m.result.replace('{n}',report.references.length).replace('{w}',report.diagnostics.length);
    const details=report.diagnostics.map(d=>d.line+','+d.column+' — '+m[d.code]);
    return {isError:false,structuredContent:report,
      content:[text([description,...details].join('\n')),text(JSON.stringify(report))]};
  } catch(e) {
    const message=Object.hasOwn(m,e.code)?m[e.code]:m.input;
    return {isError:true,content:[text((e.field?e.field+' — ':'')+message)]};
  }
}
let ready=false;
function dispatch(req){
  if(!object(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string') return invalid();
  const {id,method,params={}}=req;
  if(id===undefined) return; // Notifications never receive responses.
  if(typeof id!=='string'&&!Number.isSafeInteger(id)) return invalid();
  const ok=result=>({jsonrpc:'2.0',id,result});
  if(!object(params)) return error(id,-32602,msg.params);
  if(method==='initialize'){
    if(typeof params.protocolVersion!=='string'||!object(params.clientInfo)||!object(params.capabilities))
      return error(id,-32602,msg.params);
    ready=true;
    return ok({protocolVersion,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXTemplateTeasel',version:'0.1.0'}});
  }
  if(method==='ping') return ok({});
  if(!ready) return error(id,-32002,msg.initialize);
  if(method==='tools/list') return ok({tools:[tool]});
  if(method==='tools/call'){
    if(params.name!==name) return error(id,-32602,msg.params);
    return ok(call(params.arguments));
  }
  return error(id,-32601,msg.method);
}

// Bound memory before decoding a line, even when a client never sends a newline.
const maxBytes=1024*1024;
const buffer=Buffer.alloc(maxBytes);
const decoder=new TextDecoder('utf-8',{fatal:true});
async function serve(){
  let size=0,overflow=false;
  for await (const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const lf=chunk.indexOf(10,start);
      const end=lf<0?chunk.length:lf;
      if(size+end-start>maxBytes) overflow=true;
      if(!overflow) size+=chunk.copy(buffer,size,start,end);
      if(lf<0) break;
      let reply;
      if(overflow) reply=invalid();
      else {
        try {reply=dispatch(JSON.parse(decoder.decode(buffer.subarray(0,size))));}
        catch {reply=error(null,-32700,msg.parse);}
      }
      size=0;
      overflow=false;
      start=lf+1;
      if(reply&&!process.stdout.write(JSON.stringify(reply)+'\n')) await once(process.stdout,'drain');
    }
  }
}
process.stdout.on('error',()=>process.exit(1));
serve().catch(()=>{process.exitCode=1;});
