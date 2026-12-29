'use strict';

const {once}=require('node:events');
const K=require('./core.cjs');
const dict=require('./messages.json');
const args=process.argv.slice(2);
const lang=args.indexOf('--lang');
const t=dict[lang>=0&&args[lang+1]==='zh-CN'?'zh-CN':'en'];
if(lang>=0) args.splice(lang,2);
const version='2025-11-25';
const frameLimit=512*1024;
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const text=x=>JSON.stringify(x);
const tool={
  name:'inspect_arguments',description:t.description,
  inputSchema:{type:'object',required:['source'],additionalProperties:false,properties:{
    source:{type:'string',description:t.source,maxLength:K.limit},
    index:{type:'integer',description:t.selection,minimum:0,maximum:511},
    expected:{type:'string',description:t.expected,maxLength:K.limit}
  }},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};

function inspect(input){
  if(!object(input)||Object.keys(input).some(k=>!['source','expected','index'].includes(k))
    ||typeof input.source!=='string'||('expected' in input&&typeof input.expected!=='string')
    ||('index' in input&&(!Number.isInteger(input.index)||input.index<0))) throw Error('bad');
  const values=K.parse(input.source);
  const current=values[input.index??0];
  if(!current && ('index' in input || 'expected' in input)) throw Error('index');
  const describe=({index,path,start,end})=>({index,path,start,end});
  const strings=values.map(describe);
  if(!current) return {strings,selected:null};
  const selected={...describe(current),raw:current.raw,value:current.value,points:current.points.length};
  const report={strings,selected};
  if(input.expected!==undefined){
    const {first,count,mode,changes,rows}=K.diff(current,input.expected);
    Object.assign(report,{first,count,mode,differences:changes.slice(0,64).map(i=>rows[i])});
  }
  const choices=K.options(current);
  report.candidateCount=choices.length;
  report.candidates=choices.slice(0,64);
  return report;
}
function explain(e){
  if(e.reason) return {message:t[e.reason],offset:e.offset,line:e.line,column:e.column};
  return {message:['bad','index'].includes(e.message)?t[e.message]:t.internal};
}

let state=0;
const rpcError=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
function respond(req){
  if(!object(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string')
    return rpcError(null,-32600,t.request);
  const {method,id,params={}}=req;
  if(!Object.hasOwn(req,'id')){
    if(method==='notifications/initialized'&&state===1&&object(params)) state=2;
    return;
  }
  if(typeof id!=='string'&&!Number.isSafeInteger(id)) return rpcError(null,-32600,t.request);
  const error=(code,message)=>rpcError(id,code,message);
  const ok=result=>({jsonrpc:'2.0',id,result});
  if(!object(params)) return error(-32602,t.params);
  if(method==='ping') return ok({});
  if(method==='initialize'){
    if(state) return error(-32600,t.again);
    if(typeof params.protocolVersion!=='string'||!object(params.capabilities)||
      !object(params.clientInfo)||typeof params.clientInfo.name!=='string'||
      typeof params.clientInfo.version!=='string') return error(-32602,t.params);
    state=1;
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXEscapeKyanite',version:'0.1.1'}});
  }
  if(state!==2) return error(-32002,t.initialize);
  if(method==='tools/list') return ok({tools:[tool]});
  if(method!=='tools/call') return error(-32601,t.method);
  if(params.name!==tool.name) return error(-32602,t.params);
  const output=(data,isError)=>ok({content:[{type:'text',text:text(data)}],isError});
  try{return output(inspect(params.arguments),false);}
  catch(e){return output(explain(e),true);}
}

async function send(line){
  if(line!==undefined && !process.stdout.write(text(line)+'\n')) await once(process.stdout,'drain');
}
const decode=data=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));

// Limit even unterminated frames. After overflow discard only up to the next LF.
async function run(single){
  const buf=Buffer.alloc(frameLimit);
  let used=0, overflow=false;
  async function finish(){
    let input;
    try{
      if(overflow) throw Error();
      input=decode(buf.subarray(0,used));
    }catch{
      if(single){process.exitCode=1;return send({message:t.parse});}
      return send(rpcError(null,-32700,t.parse));
    }
    if(single){
      try{return send(inspect(input));}
      catch(e){process.exitCode=1;return send(explain(e));}
    }
    try{return send(respond(input));}
    catch{return send(rpcError(null,-32603,t.internal));}
  }
  for await(const data of process.stdin){
    let at=0;
    while(at<data.length){
      const lf=single?-1:data.indexOf(10,at);
      const end=lf<0?data.length:lf;
      if(used+end-at>frameLimit) overflow=true;
      if(!overflow) used+=data.copy(buf,used,at,end);
      if(lf<0) break;
      await finish();
      at=lf+1; used=0; overflow=false;
    }
  }
  if(single||used||overflow) await finish();
}
if(args.length===1&&args[0]==='--help'){
  console.log(t.help+'\n'+text({source:'{"msg":"A\\\\nB"}',expected:'A\nB'}));
}else if(!args.length||(args.length===1&&args[0]==='--inspect')){
  run(args.length===1).catch(()=>{process.exitCode=1;});
}else{
  console.error(t.help);
  process.exitCode=2;
}
