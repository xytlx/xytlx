'use strict';
const core=require('./core.cjs');
const args=process.argv.slice(2);
const i=args.indexOf('--lang');
const zh=i!==-1 && args[i+1]==='zh-CN';
if(i!==-1) args.splice(i,2);
const tr=(en,cn)=>zh?cn:en;
if(args.length===1 && ['--help','-h'].includes(args[0])){
  console.log(tr(
    'Usage: node main.cjs [--lang en|zh-CN]\nStart an offline MCP stdio server. Send one JSON-RPC message per line.\ncreate_sheet validates a sheet. Keep the original for check_reply.\nNo files, automatic choices or actions. See README.md for examples.',
    '用法：node main.cjs [--lang en|zh-CN]\n启动离线 MCP 标准输入输出服务，每行一条 JSON-RPC 消息。\ncreate_sheet 生成问题单。保留原单用于 check_reply 核对回复。\n不读写用户文件，不代选或执行。示例见 README.md。'));
  process.exit(0);
}
if(args.length){console.error(tr('Unknown option. Try --help.','未知参数，请用 --help 查看用法。'));process.exit(2);}
const protocolVersion='2025-11-25';
const obj=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const str=maxLength=>({type:'string',minLength:1,maxLength});
const list=(items,minItems,maxItems)=>({type:'array',items,minItems,maxItems});
const id={...str(64),pattern:'^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$'};
const question=obj({id,version:id,topic:str(80),prompt:str(500),context:{type:'string',maxLength:1200},options:list(str(200),0,8)},['id','version','prompt','options']);
const sheet=obj({id,version:id,title:str(120),questions:list(question,1,30)});
const entry={oneOf:[obj({id,choice:str(200)}),obj({id,custom:str(1200)}),obj({id,deferred:{type:'boolean',const:true}})]};
const reply=obj({sheet,answers:list(entry,0,60)});
const annotations={readOnlyHint:true,openWorldHint:false,destructiveHint:false};
const tools=[
  {name:'create_sheet',description:tr(
    'Make a versioned offline question sheet. Give each question a unique ID and options (empty for free text). Keep this original. No defaults or actions.',
    '用唯一题号、版本与选项生成离线问题单，纯自填题用空选项列表。请另存原单。没有默认答案，不执行决定。'),
    inputSchema:obj({sheet}),annotations},
  {name:'check_reply',description:tr(
    'Compare a reply with an independently retained original. Only passed items contain answers. Pending, stale and conflict never imply consent. No identity check or action.',
    '用另存的原问题单核对回复。仅 passed 项带回答案。待答、过期或冲突不构成同意。不验证身份，不执行决定。'),
    inputSchema:obj({original:sheet,reply}),annotations}
];
let state='new';
const record=v=>v!==null && typeof v==='object' && !Array.isArray(v);
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
function dispatch(req){
  if(!record(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string'||
    ('id'in req && typeof req.id!=='string' && !Number.isSafeInteger(req.id)))
    return error(null,-32600,tr('Invalid request','请求无效'));
  const {method,params={},id}=req;
  if(id===undefined){
    if(method==='notifications/initialized' && state==='starting' && record(params)) state='ready';
    return;
  }
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>error(id,-32602,tr('Invalid parameters. Check tools/list.','参数无效，请核对 tools/list。'));
  if(!record(params))return invalid();
  if(method==='ping')return ok({});
  if(method==='initialize' && state==='new'){
    if(typeof params.protocolVersion!=='string'||!params.protocolVersion||!record(params.capabilities)||
       !record(params.clientInfo)||typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string')return invalid();
    state='starting';
    return ok({protocolVersion,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXQueryMarigold',version:'0.1.0'}});
  }
  if(state!=='ready')return error(id,-32002,tr('Initialize the session first.','请先初始化会话。'));
  if(method==='tools/list')return ok({tools});
  if(method!=='tools/call')return error(id,-32601,tr('Unknown method','未知方法'));
  const {name,arguments:input}=params;
  if(!tools.some(t=>t.name===name)||!record(input))return invalid();
  try{
    core.fields(params,['name','arguments'],['_meta']);
    core.fields(input,name==='create_sheet'?['sheet']:['original','reply']);
  }catch{return invalid();}
  try{
    const data=name==='create_sheet'?core.create(input.sheet):core.check(input.original,input.reply);
    return ok({content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data});
  }catch(e){
    const message=tr('Check IDs, versions, text, options and size.','请检查题号、版本、文本、选项和长度。');
    return ok({isError:true,content:[{type:'text',text:message+' ('+e.message+')'}]});
  }
}

// Limit storage before decoding. Skip an oversized line through its next LF.
async function serve(){
  const max=2097152, frame=Buffer.alloc(max), decoder=new TextDecoder('utf-8',{fatal:true});
  let used=0;
  for await(const chunk of process.stdin){
    for(let start=0;start<chunk.length;){
      const lf=chunk.indexOf(10,start),end=lf<0?chunk.length:lf;
      if(used+end-start<=max)chunk.copy(frame,used,start,end);
      used+=end-start;
      if(lf<0) break;
      start=lf+1;
      let response;
      try{
        if(used>max)throw Error();
        response=dispatch(core.parse(decoder.decode(frame.subarray(0,used))));
      }catch{response=error(null,-32700,tr('Invalid JSON or line exceeds 2 MiB','JSON 无效或单行超出 2 MiB'));}
      used=0;
      if(response && !process.stdout.write(JSON.stringify(response)+'\n'))
        await require('node:events').once(process.stdout,'drain');
    }
  }
}
serve().catch(()=>{process.exitCode=1;});
