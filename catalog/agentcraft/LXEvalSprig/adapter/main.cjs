'use strict';
const {evaluate,parse,limit}=require('./core.cjs');
const {once}=require('node:events');
const args=process.argv.slice(2);
const i=args.indexOf('--lang');
const zh=i>=0 && args[i+1]==='zh-CN';
if(i>=0 && args[i+1] && !args[i+1].startsWith('-')) args.splice(i,2);
const tr=(en,cn)=>zh?cn:en;
const version='2025-11-25';
const help=tr(
  'LXEvalSprig 0.1.0\nnode main.cjs [--lang en|zh-CN]        MCP over stdio\nnode main.cjs --check [--lang en|zh-CN]  Read one suite from stdin, write a JSON report. UTF-8, up to 1 MiB.',
  'LXEvalSprig 0.1.0\nnode main.cjs [--lang en|zh-CN]        启动 MCP 标准输入输出服务\nnode main.cjs --check [--lang en|zh-CN]  从标准输入读取一套测试，输出 JSON 报告。UTF-8，最多 1 MiB。');
const label={type:'string',minLength:1,maxLength:100,pattern:'\\S'};
const record=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const list=(items,maxItems,minItems=0)=>({type:'array',items,maxItems,minItems});
const count={type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER};
const rule={oneOf:[
  record({kind:{enum:['require','forbid']},tool:label}),
  record({kind:{const:'order'},tools:list(label,32,2)}),
  record({kind:{const:'count'},tool:label,min:count,max:count}),
  record({kind:{const:'status'},tool:label,status:label}),
  record({kind:{const:'arg'},tool:label,path:{...label,description:tr('Dot path in args','args 中的点分路径')},
    value:{type:['number','string','boolean','null']},tolerance:{type:'number',minimum:0}},['kind','tool','path','value'])
]};
const event=record({tool:label,args:{type:'object'},status:label},['tool']);
const batch={type:'object',propertyNames:label,maxProperties:100,additionalProperties:list(event,500)};
const tool={
  name:'evaluate_suite',
  description:tr('Compare recorded baseline and candidate tool events by case ID. Check all calls, inclusive counts, ordered subsequences and absolute numeric tolerances. Returns first deviations and changes. Use sanitized data.',
    '按用例编号比较基线与候选版的工具调用记录，检查每次调用、次数区间、顺序子序列及数值绝对容差，返回首次偏离与变化。请使用脱敏数据。'),
  inputSchema:record({name:label,cases:list(record({id:label,title:label,rules:list(rule,32,1)},['id','rules']),100),
    baseline:batch,candidate:batch},['cases','baseline','candidate']),
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const inputError=err=>tr('Check suite fields, limits and UTF-8 JSON.','请检查测试集字段、大小限制及 UTF-8 JSON。')+
  (['syntax','shape','duplicate','event','limit','number'].includes(err.message)?' ['+err.message+']':'');
let phase='new';
function error(id,code,message){return {jsonrpc:'2.0',id,error:{code,message}};}
function rpc(msg){
  const bad=()=>error(null,-32600,tr('Invalid request','请求无效'));
  if(!object(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string') return bad();
  const {id,method,params={}}=msg;
  if(id===undefined){
    if(method==='notifications/initialized' && phase==='starting' && object(params)) phase='ready';
    return;
  }
  if(typeof id!=='string' && !Number.isSafeInteger(id)) return bad();
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>error(id,-32602,tr('Invalid parameters or tool','参数或工具无效'));
  if(!object(params)) return invalid();
  if(method==='ping') return ok({});
  if(method==='initialize'){
    if(phase!=='new'||typeof params.protocolVersion!=='string'||!params.protocolVersion||
       !object(params.capabilities)||!object(params.clientInfo)||typeof params.clientInfo.name!=='string'||
       typeof params.clientInfo.version!=='string') return invalid();
    phase='starting';
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXEvalSprig',version:'0.1.0'}});
  }
  if(phase!=='ready') return error(id,-32002,tr('Initialize first','请先初始化'));
  if(method==='tools/list') return ok({tools:[tool]});
  if(method!=='tools/call') return error(id,-32601,tr('Unknown method','未知方法'));
  if(params.name!==tool.name || !object(params.arguments)) return invalid();
  try{
    const report=evaluate(params.arguments);
    return ok({isError:false,structuredContent:report,content:[{type:'text',text:JSON.stringify(report)}]});
  } catch(e){
    return ok({isError:true,content:[{type:'text',text:inputError(e)}]});
  }
}
function decode(bytes){
  return parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
async function serve(){
  // Discard oversized lines through LF without retaining their contents.
  const frame=Buffer.alloc(limit);
  let length=0;
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const nl=chunk.indexOf(10,start),end=nl<0?chunk.length:nl;
      if(length+end-start<=limit) chunk.copy(frame,length,start,end);
      length+=end-start;
      if(nl<0) break;
      let response;
      if(length>limit) response=error(null,-32600,tr('Message exceeds 1 MiB','消息超过 1 MiB'));
      else{
        try{ response=rpc(decode(frame.subarray(0,length))); }
        catch{ response=error(null,-32700,tr('Invalid JSON','JSON 格式无效')); }
      }
      length=0;
      start=nl+1;
      if(response && !process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
    }
  }
}
async function check(){
  try{
    const chunks=[];
    let bytes=0;
    for await(const chunk of process.stdin){
      bytes+=chunk.length;
      if(bytes>limit) throw new Error('limit');
      chunks.push(chunk);
    }
    process.stdout.write(JSON.stringify(evaluate(decode(Buffer.concat(chunks))))+'\n');
  }catch(err){process.stderr.write(inputError(err)+'\n');process.exitCode=1;}
}
if(!args.length) serve().catch(()=>{process.exitCode=1;});
else if(args.length===1 && args[0]==='--check') check();
else if(args.length===1 && args[0]==='--help') process.stdout.write(help+'\n');
else {process.stderr.write(help+'\n');process.exitCode=2;}
