'use strict';
const {analyze,limits}=require('./core.cjs');
const {once}=require('node:events');
const descriptions={fixed:'Fixed interval (seconds)',initial:'First backoff interval (seconds)',factor:'Backoff multiplier',cap:'Maximum interval (seconds), at least initial',tokensPerPoll:'Assumed tokens per request',budget:'Allowed maximum detection delay (seconds)'};
const tool={
  name:'pollavocet_analyze',description:'Match polls and returns, count empty runs and recorded tokens, simulate two schedules for tasks with explicit start and complete times. Input is JSONL or a JSON array encoded as text. Each event has task (string), at (seconds), type (start, complete, poll, return, gap). Poll and return require string id and may supply per-poll tokens. Return requires status empty, output, done or unknown. Gap requires until in seconds. No file or network access.',
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:{type:'object',additionalProperties:false,required:['log'],properties:{
    log:{type:'string',minLength:1,maxLength:1048576,description:'Up to 1 MiB of UTF-8 trace text, 5000 events, 200 tasks. Supply sanitized data.'},
    language:{type:'string',enum:['en','zh-CN'],default:'en',description:'Summary and analysis error language'},
    detail:{type:'string',enum:['full','summary'],default:'full',description:'Use summary to omit task-level records and identifiers from the result.'},
    options:{type:'object',additionalProperties:false,properties:Object.fromEntries(Object.entries(limits).map(([key,[minimum,maximum,def]])=>[key,{type:'integer',minimum,maximum,default:def,description:descriptions[key]}]))}
  }}
};
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
let initialized=false;
function dispatch(req){
  const validId=typeof req?.id==='string'||Number.isSafeInteger(req?.id);
  if(!obj(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string'||('id' in req&&!validId))
    return error(null,-32600,'Invalid request');
  if(!validId)return;
  const {id,method,params={}}=req;
  const result=data=>({jsonrpc:'2.0',id,result:data});
  const invalid=()=>error(id,-32602,'Invalid parameters');
  if(!obj(params))return invalid();
  if(method==='ping')return result({});
  if(method==='initialize'){
    if(typeof params.protocolVersion!=='string'||!obj(params.capabilities)||!obj(params.clientInfo))return invalid();
    initialized=true;
    return result({protocolVersion:'2025-11-25',capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXPollAvocet',version:'0.1.0'}});
  }
  if(!initialized)return error(id,-32002,'Initialize first');
  if(method==='tools/list')return result({tools:[tool]});
  if(method!=='tools/call')return error(id,-32601,'Method not found');
  const arg=params.arguments;
  if(params.name!==tool.name||!obj(arg)||typeof arg.log!=='string'||!arg.log||
    Object.keys(arg).some(k=>!Object.hasOwn(tool.inputSchema.properties,k))||
    ('detail'in arg&&!['full','summary'].includes(arg.detail))||
    ('language'in arg&&!['en','zh-CN'].includes(arg.language)))return invalid();
  const zh=arg.language==='zh-CN';
  try{
    const report=analyze(arg.log,arg.options);
    if(arg.detail==='summary'){
      delete report.tasks;
      delete report.simulation.details;
    }
    const {requests,empty,missingTokens}=report.observed;
    const summary=zh?'观测到 '+requests+' 次轮询，空转 '+empty+' 次，缺少 token 的请求 '+missingTokens+' 次。可模拟任务 '+report.simulation.included+' 个。':
      requests+' observed polls, '+empty+' empty, '+missingTokens+' without token data. Tasks simulated: '+report.simulation.included+'.';
    return result({isError:false,structuredContent:report,content:[{type:'text',text:summary+'\n'+JSON.stringify(report)}]});
  }catch(e){
    const at=e.line?(zh?'第 '+e.line+' 行或记录。':'Line or record '+e.line+'. '):'';
    const message=zh?'检查日志格式、时间、重复编号、大小和策略参数。':'Check event fields, times, duplicate IDs, size and policy settings.';
    return result({isError:true,content:[{type:'text',text:at+message+' ['+(e.code||'input')+']'}]});
  }
}
// Limit the frame before decoding it, then resume at the next newline.
async function serve(){
  const max=2097152,frame=Buffer.alloc(max);
  let used=0,overflow=false;
  const decoder=new TextDecoder('utf-8',{fatal:true});
  async function finish(){
    let out;
    if(overflow)out=error(null,-32600,'Frame exceeds 2 MiB');
    else if(used){
      try{out=dispatch(JSON.parse(decoder.decode(frame.subarray(0,used))))}
      catch{out=error(null,-32700,'Parse error')}
    }
    overflow=false;used=0;
    if(out&&!process.stdout.write(JSON.stringify(out)+'\n'))await once(process.stdout,'drain');
  }
  for await(const chunk of process.stdin){
    let pos=0;
    while(pos<chunk.length){
      const end=chunk.indexOf(10,pos),stop=end<0?chunk.length:end;
      if(used+stop-pos>max)overflow=true;
      if(!overflow)used+=chunk.copy(frame,used,pos,stop);
      if(end<0)break;
      await finish();pos=end+1;
    }
  }
  if(used||overflow)await finish();
}
serve().catch(()=>{process.exitCode=1});
