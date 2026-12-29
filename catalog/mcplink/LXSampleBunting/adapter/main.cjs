'use strict';
const lab=require('./core.cjs');
const {once}=require('node:events');
const flags=process.argv.slice(2);
const zh=flags.some((s,i)=>s==='--lang' && flags[i+1]==='zh-CN');
const choose=(en,cn)=>zh?cn:en;
const enabled=flags.includes('--allow-sampling');
const version='2025-11-25';
const tool='lxsb_roundtrip';
const description=choose(
  'Check a text sampling round trip. Default simulation echoes the last message or reply. Live requires --allow-sampling, client sampling support, mode live and explicit confirm true for this call. Use an approving offline client only.',
  '检查文本采样往返。默认模拟，回显最后一条消息或自定回复。真实往返要求启动时指定 --allow-sampling、客户端支持采样、本次 mode 为 live 且经明确确认设置 confirm 为 true。仅配合能审批的离线客户端使用。');
if(flags.includes('--help')){
  console.log('node main.cjs [--allow-sampling] [--lang en|zh-CN]\n'+description);process.exit(0);
}
const notes={
  invalid:choose('Check fields and mode. Omit reply and scenario for live calls.','请检查参数与模式。真实调用请移除 reply 和 scenario。'),
  messages:choose('Provide 1–8 nonblank text messages, up to 4096 UTF-16 units each.','请提供 1–8 条非空文本，每条至多 4096 个 UTF-16 码元。'),
  tokens:choose('Use 1–4096 tokens.','令牌上限须为 1–4096。'),
  timeoutMs:choose('Use 100–30000 ms.','超时范围为 100–30000 毫秒。'),
  consent:choose('Review the input and confirm this live request explicitly.','请审阅输入并明确确认本次真实请求。'),
  locked:choose('Sampling disabled at startup. Use simulation or enable it with an approving offline client.','启动时未开启采样。请模拟，或在有审批的离线客户端中开启。'),
  unsupported:choose('Client did not declare sampling. Use simulation.','客户端未声明采样能力，请用模拟。'),
  busy:choose('Eight requests pending. Retry later.','已有八项等待处理，请稍后重试。'),
  matched:choose('Response ID matched.','响应 ID 一致。'),
  refused:choose('Client declined. No retry.','客户端拒绝，未重试。'),
  timeout:choose('No matching response before timeout. Check the ID.','超时前未收到对应回复，请检查 ID。'),
  mismatch:choose('ID mismatch. Ignore this reply.','ID 不一致，请忽略该回复。'),
  cancelled:choose('Cancelled.','已取消。'),
  invalidReply:choose('Expected a text reply with model and role.','回复须包含模型、角色和文本。'),
  clientError:choose('Client returned an error. Check the client locally.','客户端返回错误，请在本机检查客户端。')
};
let stage='new', capable=false, seq=0;
const parents=new Map(), pending=new Map();
const idOK=id=>Number.isSafeInteger(id) || (typeof id==='string' && id.length<=128);
function send(frame){process.stdout.write(JSON.stringify(frame)+'\n')}
function answer(id,result){send({jsonrpc:'2.0',id,result})}
function fail(id,code,message){send({jsonrpc:'2.0',id,error:{code,message}})}
function finish(id,trace){
  const structuredContent={...trace,note:notes[trace.status]};
  answer(id,{content:[{type:'text',text:JSON.stringify(structuredContent)}],
    structuredContent,isError:trace.status!=='matched'});
}
function end(entry,status,response=null) {
  if(!pending.delete(entry.request.id))return;
  parents.delete(entry.parent);
  clearTimeout(entry.timer);
  const trace={mode:'live',status,request:entry.request,response};
  if(status==='timeout'||status==='cancelled'){
    trace.cancellation=lab.cancel(entry.request.id);
    send(trace.cancellation);
  }
  // The client withdrew the parent request. Do not answer it.
  if(status!=='cancelled')finish(entry.parent,trace);
}
function call(id,a) {
  const issue=lab.validate(a);
  if(issue)return finish(id,{status:issue});
  const nested='lxsb-'+(++seq);
  if(a.mode!=='live')return finish(id,lab.simulate(a,nested));
  const blocked=!enabled?'locked':!capable?'unsupported':pending.size>=8?'busy':null;
  if(blocked)return finish(id,{mode:'live',status:blocked,request:null,response:null});
  const entry={parent:id,request:lab.request(a,nested)};
  parents.set(id,entry);pending.set(nested,entry);
  entry.timer=setTimeout(()=>end(entry,'timeout'),a.timeoutMs??5000);
  send(entry.request);
}
function handle(p){
  const bad=()=>fail(null,-32600,choose('Invalid request','请求无效'));
  if(!lab.record(p))return bad();
  if(!('method' in p) && ('result' in p || 'error' in p)){
    const entry=pending.get(p.id);
    if(!entry)return;
    const status=lab.classify(entry.request.id,p);
    // Do not reflect arbitrary metadata, stack traces or client error details.
    let reply=null;
    if(status==='matched'){
      const r=p.result;
      reply={jsonrpc:'2.0',id:p.id,result:{model:r.model,role:r.role,
        content:{type:'text',text:r.content.text}}};
      if(r.stopReason!==undefined)reply.result.stopReason=r.stopReason.slice(0,128);
    } else if(status==='refused'||status==='clientError'){
      reply={jsonrpc:'2.0',id:p.id,error:{code:p.error.code,message:notes[status]}};
    }
    return end(entry,status,reply);
  }
  if(p.jsonrpc!=='2.0' || typeof p.method!=='string' || 'result' in p || 'error' in p)return bad();
  const {method,id,params={}}=p;
  if(!('id' in p)){
    if(!lab.record(params))return;
    if(method==='notifications/initialized' && stage==='starting')stage='ready';
    if(method==='notifications/cancelled' && parents.has(params.requestId))
      end(parents.get(params.requestId),'cancelled');
    return;
  }
  if(!idOK(id))return bad();
  if(parents.has(id))return bad();
  const invalid=()=>fail(id,-32602,choose('Check parameters or tool name','请检查参数或工具名'));
  if(!lab.record(params))return invalid();
  if(method==='ping')return answer(id,{});
  if(method==='initialize'){
    if(stage!=='new'||!lab.record(params.capabilities)||typeof params.protocolVersion!=='string')return invalid();
    capable=lab.record(params.capabilities.sampling);
    stage='starting';
    return answer(id,{protocolVersion:version,capabilities:{tools:{}},
      serverInfo:{name:'LXSampleBunting',version:'0.1.0'},instructions:description});
  }
  if(stage!=='ready')return fail(id,-32002,choose('Initialize first','请先初始化'));
  if(method==='tools/list')return answer(id,{tools:[{name:tool,description,inputSchema:lab.schema}]});
  if(method==='tools/call'){
    if(params.name!==tool || !lab.record(params.arguments))return invalid();
    return call(id,params.arguments);
  }
  fail(id,-32601,choose('Unknown method','未知方法'));
}
// Count bytes before decoding. Discard the rest of an oversized line up to LF.
async function listen(){
  const frame=Buffer.alloc(256*1024);
  const decode=new TextDecoder('utf-8',{fatal:true});
  let used=0,discard=false;
  for await(const chunk of process.stdin){
    let offset=0;
    while(offset<chunk.length){
      const eol=chunk.indexOf(10,offset);
      const stop=eol===-1?chunk.length:eol;
      if(used+stop-offset>frame.length)discard=true;
      if(!discard)used+=chunk.copy(frame,used,offset,stop);
      offset=stop+1;
      if(eol===-1)break;
      if(discard)fail(null,-32600,choose('Frame exceeds 256 KiB','单行超过 256 KiB'));
      else {
        let p;
        try{p=JSON.parse(decode.decode(frame.subarray(0,used)))}
        catch{fail(null,-32700,choose('Invalid UTF-8 JSON','UTF-8 JSON 无效'))}
        if(p!==undefined)handle(p);
      }
      discard=false;used=0;
      if(process.stdout.writableNeedDrain)await once(process.stdout,'drain');
    }
  }
}
process.stdout.on('error',()=>process.exit(1));
listen().catch(()=>{process.exitCode=1}).finally(()=>{
  for(const entry of pending.values())clearTimeout(entry.timer);
  pending.clear();parents.clear();
});
