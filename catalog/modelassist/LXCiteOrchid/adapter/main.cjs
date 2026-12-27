'use strict';
const {once}=require('node:events');
const {format,limits,maxParams,maxRuns,maxBytes}=require('./core.cjs');
const args=process.argv.slice(2);
let lang='en', output='', help=false, invalid=false;
const formats=['report','json','bibtex','ris','methods'];
for(let i=0;i<args.length;i++){
  const arg=args[i];
  if(arg==='--lang' && args[i+1] && !args[i+1].startsWith('--')) lang=args[++i]==='zh-CN'?'zh-CN':'en';
  else if(arg==='--format' && formats.includes(args[i+1])) output=args[++i];
  else if(arg==='--help' || arg==='-h') help=true;
  else invalid=true;
}
const zh=lang==='zh-CN', tr=(en,cn)=>zh?cn:en;
const usage=[
  tr('Build model and software citation drafts','整理模型与运行软件的引用草稿'),
  'node main.cjs [--lang en|zh-CN] [--format report|json|bibtex|ris|methods]',
  tr('Default: MCP stdio. With --format, read one UTF-8 project from stdin (up to 1 MiB).',
     '默认启动 MCP 标准输入输出服务。指定 --format 时从标准输入读取一份 UTF-8 项目（至多 1 MiB）。'),
  tr('Use report for all outputs and warnings, json to save the input. Prefer author instructions.',
     'report 返回所有结果及缺项，json 保存原始记录。请优先采用作者指定的引用。'),
  '{"runs":[{"model":{"name":"Petal"},"software":{"name":"Loom"},"params":"seed=27"}]}'
].join('\n');
const errInput=tr('Invalid input. Check JSON and field limits.','输入无效，请检查 JSON 和字段长度。');
const tooLarge=tr('Input exceeds the 1 MiB limit.','输入超过 1 MiB。');
const descriptions={
  name:tr('Work name','名称'),version:tr('Version or revision','版本或修订'),
  author:tr('One literal credit or organization','一项原样署名或机构'),
  url:tr('HTTP(S) source without credentials','无凭据的 HTTP(S) 来源'),
  id:tr('Identifier or bare DOI','标识或纯 DOI'),date:tr('Release YYYY-MM-DD','发布日期 YYYY-MM-DD'),
  accessed:tr('Accessed YYYY-MM-DD','检索日期 YYYY-MM-DD'),key:tr('Citation key','引用键')
};
const record={
  type:'object',additionalProperties:false,
  properties:Object.fromEntries(Object.entries(limits).map(([k,maxLength])=>
    [k,{type:'string',maxLength,description:descriptions[k]}]))
};
const tool={
  name:'format_citations',
  description:tr('Draft paired model and software references, BibTeX, RIS and methods. Check entries[].issues and missingParams. Prefer author citations.',
    '批量整理模型与运行软件的引用、BibTeX、RIS 和方法草稿。请检查 entries[].issues 和 missingParams，优先采用作者指定引用。'),
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:{type:'object',additionalProperties:false,required:['runs'],properties:{
    sample:{type:'boolean',description:tr('Marks fictional examples','标记虚构示例')},
    runs:{type:'array',minItems:1,maxItems:maxRuns,items:{type:'object',additionalProperties:false,
      required:['model','software'],properties:{
        model:record,software:record,params:{type:'string',maxLength:maxParams,description:tr('Run settings','运行参数')}
      }}}
  }}
};
const protocolVersion='2025-11-25';
let state='start';
const obj=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const failure=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
function dispatch(msg) {
  const hasId=obj(msg) && Object.hasOwn(msg,'id');
  if(!obj(msg) || msg.jsonrpc!=='2.0' || typeof msg.method!=='string' ||
    (hasId && typeof msg.id!=='string' && !Number.isSafeInteger(msg.id))){
    return failure(null,-32600,tr('Invalid request','请求无效'));
  }
  const {id,method,params}=msg;
  const ok=result=>({jsonrpc:'2.0',id,result});
  const bad=()=>failure(id,-32602,tr('Invalid parameters','参数无效'));
  if(!hasId) {
    if(state==='waiting' && method==='notifications/initialized' && (params===undefined || obj(params))) state='ready';
    return;
  }
  if(params!==undefined && !obj(params)) return bad();
  if(method==='ping') return ok({});
  if(method==='initialize') {
    if(state!=='start' || typeof params?.protocolVersion!=='string' || !params.protocolVersion ||
       !obj(params.capabilities) || typeof params.clientInfo?.name!=='string' ||
       typeof params.clientInfo.version!=='string') return bad();
    state='waiting';
    return ok({protocolVersion,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXCiteOrchid',version:'0.1.0'}});
  }
  if(state!=='ready') return failure(id,-32002,tr('Initialize first','请先完成初始化'));
  if(method==='tools/list') return params?.cursor!==undefined ? bad() : ok({tools:[tool]});
  if(method!=='tools/call') return failure(id,-32601,tr('Method not found','未知方法'));
  if(params?.name!==tool.name) return bad();
  try {
    const result=format(params.arguments,lang);
    return ok({content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result,isError:false});
  } catch {
    return ok({content:[{type:'text',text:errInput}],isError:true});
  }
}
function decode(buf) {
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf));
}
async function frame(bytes) {
  let result;
  if(!bytes) result=failure(null,-32600,tooLarge);
  else {
    let msg;
    try { msg=decode(bytes); }
    catch { result=failure(null,-32700,tr('Parse error','解析失败')); }
    if(!result) result=dispatch(msg);
  }
  if(result && !process.stdout.write(JSON.stringify(result)+'\n')) await once(process.stdout,'drain');
}
async function serve(){
  // Discard the rest of an oversized frame without buffering it. Resume at LF.
  const buf=Buffer.alloc(maxBytes);
  let length=0,skip=false;
  for await(const chunk of process.stdin) {
    let start=0;
    while(start<chunk.length) {
      const lf=chunk.indexOf(10,start);
      const end=lf===-1?chunk.length:lf;
      if(length+end-start>maxBytes) skip=true;
      if(!skip) length+=chunk.copy(buf,length,start,end);
      if(lf===-1) break;
      await frame(skip?null:buf.subarray(0,length));
      length=0;
      skip=false;
      start=end+1;
    }
  }
  if(skip || length) await frame(skip?null:buf.subarray(0,length));
}
async function cli(){
  let size=0;
  const chunks=[];
  for await(const chunk of process.stdin) {
    size+=chunk.length;
    if(size>maxBytes) throw new Error(tooLarge);
    chunks.push(chunk);
  }
  const result=format(decode(Buffer.concat(chunks)),lang);
  const value=output==='report'?result:output==='json'?result.project:result[output];
  if(typeof value==='string') {
    console.error(result.notice);
    if(result.missingParams.length || result.entries.some(x=>x.issues.length))
      console.error(tr('Check missing or invalid fields with --format report.','使用 --format report 检查缺失或无效字段。'));
    process.stdout.write(value);
  } else console.log(JSON.stringify(value,null,2));
}
if(invalid){console.error(usage);process.exitCode=2;}
else if(help) console.log(usage);
else (output?cli():serve()).catch(e=>{
  console.error(e.message===tooLarge?tooLarge:errInput);
  process.exitCode=1;
});
