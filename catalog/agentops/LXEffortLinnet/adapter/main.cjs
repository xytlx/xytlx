'use strict';
const {route,schema}=require('./core.cjs');
const {once}=require('node:events');
const version='2025-11-25';
const limit=1024*1024;
const args=process.argv.slice(2);
const flag=args.indexOf('--lang');
let language='en';
if(flag!==-1&&flag+1<args.length){
  language=args[flag+1]==='zh-CN'?'zh-CN':'en';
  args.splice(flag,2);
}
const tr=(en,zh)=>language==='zh-CN'?zh:en;
const help=tr(
  'Usage: node main.cjs [route | --help] [--lang en|zh-CN]\nDefault: MCP stdio. Use route to read one JSON document from stdin (1 MiB) and print decisions. See README.md.',
  '用法：node main.cjs [route | --help] [--lang en|zh-CN]\n默认启动 MCP 标准输入输出服务。用 route 从标准输入读取一个 JSON 文档（最多 1 MiB）并输出建议。详见 README.md。');
const big=tr('Input exceeds 1 MiB. Split the batch.','输入超过 1 MiB，请拆分任务。');
const invalid=tr('Invalid UTF-8 JSON. Check the input.','无效的 UTF-8 JSON，请检查输入。');
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const decode=buffer=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer));
let phase='new';
function dispatch(req){
  const id=typeof req?.id==='string'||Number.isSafeInteger(req?.id)?req.id:null;
  const ok=result=>({jsonrpc:'2.0',id,result});
  const fail=(code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
  const paramsError=()=>fail(-32602,tr('Invalid parameters','参数无效'));
  if(!object(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string'||('id' in req&&id===null))
    return fail(-32600,tr('Invalid request','请求无效'));
  const p=req.params===undefined?{}:req.params;
  if(id===null){
    if(req.method==='notifications/initialized'&&phase==='starting'&&object(p)) phase='ready';
    return;
  }
  if(!object(p)) return paramsError();
  if(req.method==='ping') return ok({});
  if(req.method==='initialize'){
    if(typeof p.protocolVersion!=='string'||!p.protocolVersion||!object(p.capabilities)||!object(p.clientInfo)||
       typeof p.clientInfo.name!=='string'||typeof p.clientInfo.version!=='string') return paramsError();
    if(phase!=='new') return fail(-32600,tr('Already initialized','已初始化'));
    phase='starting';
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXEffortLinnet',version:'0.1.0'}});
  }
  if(phase!=='ready') return fail(-32002,tr('Initialize the session first','请先初始化会话'));
  if(req.method==='tools/list'){
    if(p.cursor!==undefined) return paramsError();
    return ok({tools:[{name:'route_tasks',title:tr('Route tasks','任务路由'),
      description:tr('Recommend models and effort for 1–100 tasks using supplied limits only. Complexity 1–5 maps to minimum effort. Cost 1 is cheapest. Quotas count requests independently per task. No execution.',
        '按自填条件为 1–100 项任务推荐模型和强度。复杂度 1–5 对应最低强度，成本 1 最低。按各项独立核对剩余请求次数，不执行任务。'),
      annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},inputSchema:schema}]});
  }
  if(req.method!=='tools/call') return fail(-32601,tr('Unknown method','未知方法'));
  if(p.name!=='route_tasks'||!object(p.arguments)) return paramsError();
  try{
    const result=route(p.arguments,language);
    return ok({isError:false,structuredContent:result,content:[{type:'text',text:JSON.stringify(result)}]});
  }catch(error){
    return ok({isError:true,content:[{type:'text',text:error.message}]});
  }
}
async function send(value){
  if(value!==undefined&&!process.stdout.write(JSON.stringify(value)+'\n')) await once(process.stdout,'drain');
}
async function server(){
  // Discard the rest of an oversized frame, then resume on the next line.
  const frame=Buffer.alloc(limit);
  let length=0;
  async function consume(){
    const error=(code,message)=>send({jsonrpc:'2.0',id:null,error:{code,message}});
    if(length>limit) return error(-32600,big);
    let request;
    try{request=decode(frame.subarray(0,length));}catch{return error(-32700,invalid);}
    await send(dispatch(request));
  }
  for await(const chunk of process.stdin){
    let offset=0;
    while(offset<chunk.length){
      const newline=chunk.indexOf(10,offset), end=newline<0?chunk.length:newline;
      if(length+end-offset<=limit) chunk.copy(frame,length,offset,end);
      length+=end-offset;
      if(newline<0) break;
      await consume(); length=0; offset=newline+1;
    }
  }
  if(length) await consume();
}
function errorExit(message){ process.stderr.write(message+'\n'); process.exitCode=2; }
async function main(){
  if(!args.length) return server();
  if(args.length!==1) return errorExit(help);
  if(args[0]==='--help') return console.log(help);
  if(args[0]!=='route') return errorExit(help);
  let size=0;
  const chunks=[];
  for await(const chunk of process.stdin){
    size+=chunk.length;
    if(size>limit) return errorExit(big);
    chunks.push(chunk);
  }
  let input;
  try{input=decode(Buffer.concat(chunks));}catch{return errorExit(invalid);}
  try{await send(route(input,language));}catch(e){errorExit(e.message);}
}
main().catch(()=>errorExit(tr('I/O error','输入输出错误')));
