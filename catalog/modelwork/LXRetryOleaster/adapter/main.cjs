'use strict';
const {once}=require('node:events');
const {compare,inputSchema,InputError}=require('./core.cjs');
const version='2025-11-25',maxBytes=262144;
const chinese=process.argv.includes('--lang=zh-CN');
const schema=structuredClone(inputSchema);
if(chinese){
  const {models,A,B,language}=schema.properties;
  models.description='模型名称唯一，按顺序切换。每套策略均从每个模型的第一条事件开始。只有限流可指定 retryAfterMs。';
  A.description='基准策略。重试次数为每个模型首次尝试之后的额外次数，等待计入总预算。';
  B.description='对照策略。独立回放同一组事件。';
  language.description='摘要和验证提示的语言，默认使用服务启动语言。';
}
const tool={
  name:'lxretryoleaster_compare',
  description:chinese?'离线比较两套模型重试与切换策略。时间单位为毫秒，各模型按顺序提供事件。':
    'Replay two retry and fallback policies locally. Provide one ordered response queue per model and times in milliseconds. No live requests.',
  inputSchema:schema,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const error=(id,code,en,zh)=>({jsonrpc:'2.0',id,error:{code,message:chinese?zh:en}});
const content=text=>({type:'text',text});
let initialized=false;

function dispatch(m){
  if(!record(m)||m.jsonrpc!=='2.0'||typeof m.method!=='string'||
    ('id' in m&&typeof m.id!=='string'&&!Number.isSafeInteger(m.id)))
    return error(null,-32600,'Invalid request','无效请求');
  if(!('id' in m))return; // Notifications have no reply.
  const ok=result=>({jsonrpc:'2.0',id:m.id,result});
  const invalid=()=>error(m.id,-32602,'Invalid parameters or unknown tool','参数或工具名称无效');
  if('params' in m&&!record(m.params))return invalid();
  const p=m.params||{};
  if(m.method==='ping')return ok({});
  if(m.method==='initialize'){
    if(typeof p.protocolVersion!=='string'||!record(p.capabilities)||!record(p.clientInfo)||
       typeof p.clientInfo.name!=='string'||typeof p.clientInfo.version!=='string')return invalid();
    initialized=true;
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXRetryOleaster',version:'0.1.0'}});
  }
  if(!initialized)return error(m.id,-32002,'Initialize first','请先初始化');
  if(m.method==='tools/list')return p.cursor?invalid():ok({tools:[tool]});
  if(m.method!=='tools/call')return error(m.id,-32601,'Method not found','方法不存在');
  if(p.name!==tool.name||('arguments' in p&&!record(p.arguments)))return invalid();
  const input=p.arguments||{},zh=input.language===undefined?chinese:input.language==='zh-CN';
  try{
    const result=compare(input);
    const summary=['A','B'].map(key=>{
      const r=result[key];
      return key+' · '+r.elapsedMs+' ms · '+r.attempts+(zh?' 次尝试':r.attempts===1?' attempt':' attempts');
    }).join('\n');
    return ok({isError:false,structuredContent:result,content:[content(JSON.stringify(result)),content(summary)]});
  }catch(e){
    if(e instanceof InputError)return ok({isError:true,content:[content(zh?e.zh:e.message)]});
    return error(m.id,-32603,'Internal error','内部错误');
  }
}
function parse(bytes){
  let m;
  try{m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
  catch{return error(null,-32700,'Parse error','解析出错')}
  return dispatch(m);
}
async function serve(){
  // Discard the rest of an overlong frame without buffering it.
  const line=Buffer.alloc(maxBytes);
  let used=0,overflow=false;
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const lf=chunk.indexOf(10,start),end=lf===-1?chunk.length:lf;
      if(used+end-start>maxBytes)overflow=true;
      if(!overflow)used+=chunk.copy(line,used,start,end);
      if(lf===-1)break;
      const reply=overflow?error(null,-32600,'Line exceeds 256 KiB','单行超过 256 KiB'):parse(line.subarray(0,used));
      used=0;overflow=false;start=lf+1;
      if(reply&&!process.stdout.write(JSON.stringify(reply)+'\n'))await once(process.stdout,'drain');
    }
  }
}
serve().catch(()=>{process.exitCode=1});
