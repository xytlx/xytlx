'use strict';
const {compare,limit}=require('./core.cjs');
const messages=require('./messages.json');
const {once}=require('node:events');
const fallback=process.argv.includes('--lang=zh-CN')?'zh-CN':'en';
const t=messages[fallback];
const name='ordersorrel_compare';
const tool={
  name,description:t.tool,
  inputSchema:{
    type:'object',additionalProperties:false,required:['left','right'],
    properties:{
      left:{type:'string',description:t.left+' (JSON)',maxLength:limit},
      right:{type:'string',description:t.right+' (JSON)',maxLength:limit},
      unordered:{type:'array',description:t.paths,maxItems:128,uniqueItems:true,
        items:{type:'string',maxLength:4096,pattern:'^(?:/(?:[^~]|~[01])*)?$'}},
      language:{type:'string',description:t.language,enum:['en','zh-CN'],default:fallback}
    }
  },
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const err=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const ok=(id,result)=>({jsonrpc:'2.0',id,result});
function call(id,args){
  const lang=args?.language??fallback, m=lang==='zh-CN'?messages['zh-CN']:messages.en;
  const problem=text=>ok(id,{isError:true,content:[{type:'text',text}]});
  if(!object(args)||Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k))||
     typeof args.left!=='string'||typeof args.right!=='string'||
     ('language' in args&&!['en','zh-CN'].includes(args.language))) return problem(m.invalid);
  try{
    const report=compare(args.left,args.right,args.unordered);
    report.summary=report.equivalent?m.equal:m.different;
    return ok(id,{isError:false,content:[{type:'text',text:JSON.stringify(report)}],structuredContent:report});
  }catch(e){
    const where=e.side?m[e.side]+' @'+e.at+' ':e.rule>=0?m.rule+' '+(e.rule+1)+' · ':'';
    return problem(where+(m[e.code]||m.invalid));
  }
}
let initialized=false;
function dispatch(msg){
  const {method,id,params}=msg||{};
  if(!object(msg)||msg.jsonrpc!=='2.0'||typeof method!=='string'||
    !(id===undefined||typeof id==='string'||Number.isSafeInteger(id))) return err(null,-32600,'Invalid Request');
  if(id===undefined) return;
  if(params!==undefined&&!object(params)) return err(id,-32602,'Invalid params');
  if(method==='ping') return ok(id,{});
  if(method==='initialize'){
    if(!object(params?.clientInfo)||!object(params.capabilities)||typeof params.protocolVersion!=='string')
      return err(id,-32602,'Invalid initialize params');
    initialized=true;
    return ok(id,{protocolVersion:'2025-11-25',capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXOrderSorrel',version:'0.1.0'}});
  }
  if(!initialized) return err(id,-32002,'Initialize first');
  if(method==='tools/list') return ok(id,{tools:[tool]});
  if(method==='tools/call'){
    if(params?.name!==name) return err(id,-32602,'Unknown tool');
    return call(id,params.arguments);
  }
  return err(id,-32601,'Method not found');
}

// Discard an oversized frame until LF. Keep the stream available for the next request.
const cap=4*1024*1024, frame=Buffer.alloc(cap);
let length=0;
async function finish(){
  let response;
  if(length>cap) response=err(null,-32600,'Request exceeds 4 MiB');
  else {
    try{
      const input=new TextDecoder('utf-8',{fatal:true}).decode(frame.subarray(0,length));
      response=dispatch(JSON.parse(input));
    }catch{ response=err(null,-32700,'Parse error'); }
  }
  length=0;
  if(response&&!process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
}
async function serve(){
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const lf=chunk.indexOf(10,start),end=lf<0?chunk.length:lf;
      if(length+end-start<=cap) chunk.copy(frame,length,start,end);
      length=Math.min(cap+1,length+end-start);
      if(lf>=0) await finish();
      start=end+1;
    }
  }
  if(length) await finish();
}
serve().catch(()=>{process.exitCode=1;});
