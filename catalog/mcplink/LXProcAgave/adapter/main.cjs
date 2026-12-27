'use strict';
const {compare,example,describe,zonePattern,namePattern}=require('./core.cjs');
const {once}=require('node:events');
const argv=process.argv.slice(2);
const index=argv.indexOf('--lang');
const lang=index<0?'en':argv.splice(index,2)[1];
const tr=(en,zh)=>lang==='zh-CN'?zh:en;
const limit=1048576;
const version='2025-11-25';
const name='compare_snapshots';
const help=tr(
  'LXProcAgave | Compare two sanitized snapshots on the same machine.\nnode main.cjs [--lang en|zh-CN]   MCP stdio\nnode main.cjs example             Print a synthetic JSON pair\nnode main.cjs compare             Read one JSON pair from stdin (1 MiB max)\nUse --lang with any command. See README.md for the input fields.',
  'LXProcAgave | 对比同一台电脑的两份脱敏快照。\nnode main.cjs [--lang en|zh-CN]   MCP 标准输入输出\nnode main.cjs example             打印合成 JSON 样例\nnode main.cjs compare             从标准输入读入一对 JSON 快照（最多 1 MiB）\n各命令均可使用 --lang。字段说明见 README.md。');
const obj=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const pid={type:'integer',minimum:1,maximum:4294967295};
const text={type:'string',minLength:1,maxLength:64,pattern:namePattern};
const time={type:'string',pattern:zonePattern,description:tr('ISO timestamp with seconds and zone, at most 3 fractional digits.','含秒和时区的 ISO 时间，小数最多 3 位。')};
const row=obj({pid,ppid:{...pid,minimum:0},name:text,started:time,rss:{type:'integer',minimum:0,maximum:2**42,
  description:tr('RSS in the given unit, up to 4 TiB per process.','指定单位的常驻内存，每个进程最多 4 TiB。')},
  unit:{type:'string',enum:['B','KiB','MiB','GiB']},project:{...text,description:tr('Optional session alias.','可选会话代号。')}},
  ['pid','ppid','name','started','rss','unit']);
const snapshot=obj({captured:time,processes:{type:'array',maxItems:1000,items:row}});
const spec={name,title:tr('Compare process snapshots','对照进程快照'),
  description:tr('Compare two ordered, sanitized process snapshots from one boot. Returns evidence, tree and service RSS in bytes and a review list. Supply data inline only. No process access.',
  '比较同次开机的两份有序脱敏快照。返回证据、进程树和服务 RSS 字节数及复查清单。只接受内联数据，无进程访问。'),
  inputSchema:obj({before:snapshot,after:snapshot,
    host:{...pid,description:tr('Host PID in before.','前一份快照的宿主 PID。')},
    session:{...text,description:tr('Closed session project tag.','已结束会话的项目标记。')},
    tools:{type:'array',items:text,uniqueItems:true,minItems:1,maxItems:32,description:tr('Exact process names.','精确的进程名。')}}),
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}};
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
let state='new';
function dispatch(req){
  const validId=typeof req?.id==='string'||Number.isSafeInteger(req?.id);
  const id=validId?req.id:null;
  const error=(code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>error(-32602,tr('Invalid parameters.','参数无效。'));
  if(!object(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string'||('id' in req&&!validId))
    return error(-32600,tr('Invalid request.','请求无效。'));
  const {method,params:p}=req;
  if(!validId){
    if(method==='notifications/initialized'&&state==='init'&&(p===undefined||object(p)))state='ready';
    return;
  }
  if(p!==undefined&&!object(p))return invalid();
  if(method==='ping')return ok({});
  if(method==='initialize'){
    if(state!=='new'||typeof p?.protocolVersion!=='string'||!p.protocolVersion||
       !object(p.capabilities)||typeof p.clientInfo?.name!=='string'||typeof p.clientInfo.version!=='string')return invalid();
    state='init';
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXProcAgave',version:'0.1.0'}});
  }
  if(state!=='ready')return error(-32002,tr('Initialize the server first.','请先初始化服务。'));
  if(method==='tools/list')return p?.cursor?invalid():ok({tools:[spec]});
  if(method!=='tools/call')return error(-32601,tr('Method not found.','找不到方法。'));
  if(p?.name!==name||!object(p.arguments))return invalid();
  try{
    const report=compare(p.arguments,lang);
    return ok({content:[{type:'text',text:JSON.stringify(report)}],structuredContent:report,isError:false});
  }catch(e){
    return ok({isError:true,content:[{type:'text',text:describe(e,lang)}]});
  }
}
// Bound the buffered bytes even if a peer never terminates its line.
async function* frames(single){
  let parts=[],size=0;
  const join=()=>size>limit?null:Buffer.concat(parts,size);
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const end=single?-1:chunk.indexOf(10,start);
      const part=chunk.subarray(start,end<0?chunk.length:end);
      size+=part.length;
      if(size<=limit)parts.push(part);
      else if(single){yield null;return}
      if(end<0)break;
      yield join();
      parts=[];size=0;start=end+1;
    }
  }
  if(size||single)yield join();
}
async function main(){
  const command=argv[0];
  if(!['en','zh-CN'].includes(lang)||argv.length>1||![undefined,'compare','example','--help','-h'].includes(command)){
    process.stderr.write(help+'\n');process.exitCode=2;return;
  }
  if(command==='--help'||command==='-h'){console.log(help);return}
  if(command==='example'){console.log(JSON.stringify(example(),null,2));return}
  const cli=command==='compare';
  const decoder=new TextDecoder('utf-8',{fatal:true});
  for await(const buf of frames(cli)){
    let out,v;
    try{
      if(!buf)throw {code:'size'};
      try{v=JSON.parse(decoder.decode(buf))}catch{throw {code:'syntax'}}
      out=cli?compare(v,lang):dispatch(v);
    }catch(e){
      if(cli){process.stderr.write(describe(e,lang)+'\n');process.exitCode=1;return}
      out={jsonrpc:'2.0',id:null,error:{code:e.code==='size'?-32600:-32700,
        message:e.code==='size'?tr('Message exceeds 1 MiB.','消息超过 1 MiB。'):tr('Invalid JSON.','JSON 无效。')}};
    }
    if(out&&!process.stdout.write(JSON.stringify(out)+'\n'))await once(process.stdout,'drain');
  }
}
main().catch(()=>{process.exitCode=1});
