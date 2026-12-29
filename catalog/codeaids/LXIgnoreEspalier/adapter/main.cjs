'use strict';
const {trace}=require('./core.cjs');
const {once}=require('node:events');
const args=process.argv.slice(2);
const at=args.indexOf('--lang');
const zh=at>=0 && args.splice(at,2)[1]==='zh-CN';
const lang=zh?'zh-CN':'en';
const tr=(en,cn)=>zh?cn:en;
const help=tr(
  'Usage: node main.cjs [--lang en|zh-CN] [--demo|--trace|--help]\nDefault: MCP stdio. --demo runs a sample. --trace reads one JSON request from stdin.\nUse relative paths and explicit .gitignore files. No file access.',
  '用法：node main.cjs [--lang en|zh-CN] [--demo|--trace|--help]\n默认启动 MCP 标准输入输出服务。--demo 运行样例，--trace 从标准输入读取一份 JSON。\n请提供相对路径与 .gitignore 规则文本。程序不会访问所列文件。');
const example={files:[{file:'.gitignore',text:'cache/\n!cache/index.txt'}],paths:['cache/index.txt','cache/old.txt'],target:'cache/index.txt'};
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const strings=maxLength=>({type:'string',maxLength});
const record=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const list=(items,maxItems,minItems=1)=>({type:'array',items,minItems,maxItems});
const tool={
  name:'trace_ignore',
  description:tr('Trace supplied .gitignore rules by directory. Use files like {file:".gitignore",text:"cache/"} and relative paths. Mark directories with /. Optional edits replace 1-based lines (empty disables). Set target to one listed path for a narrow exception. No disk access.',
    '按目录追踪所给 .gitignore 规则。files 示例为 {file:".gitignore",text:"cache/"}。paths 使用相对路径，目录以 / 结尾。edits 按行号（从 1 开始）替换，空字符串停用。target 指定清单内路径以预演窄范围例外。不会访问磁盘上的路径。'),
  inputSchema:record({files:list(record({file:strings(240),text:strings(48000)}),16),
    paths:list(strings(240),120),edits:list(record({file:strings(240),line:{type:'integer',minimum:1,maximum:240},text:strings(512)}),240,0),
    target:strings(240)},['files','paths']),
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const version='2025-11-25';
let phase='new';
function error(id,code,message){return {jsonrpc:'2.0',id,error:{code,message}};}
const invalid=()=>error(null,-32600,tr('Invalid request.','请求无效。'));
const parseError=()=>error(null,-32700,tr('Invalid UTF-8 JSON.','请检查 UTF-8 JSON 格式。'));
function dispatch(message){
  if(!object(message) || message.jsonrpc!=='2.0' || typeof message.method!=='string')return invalid();
  const {id,method,params}=message;
  if(id===undefined){
    if(method==='notifications/initialized' && phase==='starting' && (params===undefined||object(params)))phase='ready';
    return;
  }
  if(typeof id!=='string' && !Number.isSafeInteger(id))return invalid();
  const result=value=>({jsonrpc:'2.0',id,result:value});
  const bad=()=>error(id,-32602,tr('Invalid parameters or tool name.','参数或工具名无效。'));
  if(params!==undefined && !object(params))return bad();
  if(method==='ping')return result({});
  if(method==='initialize'){
    if(phase!=='new' || typeof params?.protocolVersion!=='string' || !object(params.capabilities) ||
        typeof params.clientInfo?.name!=='string' || typeof params.clientInfo?.version!=='string')return bad();
    phase='starting';
    return result({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXIgnoreEspalier',version:'0.1.1'}});
  }
  if(phase!=='ready')return error(id,-32002,tr('Complete initialization first.','请先完成初始化。'));
  if(method==='tools/list')return result({tools:[tool]});
  if(method!=='tools/call')return error(id,-32601,tr('Unknown method.','未知方法。'));
  if(params?.name!==tool.name || !object(params.arguments))return bad();
  try{
    const data=trace(params.arguments,lang);
    return result({content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data});
  }catch(e){
    return result({isError:true,content:[{type:'text',text:e.message}]});
  }
}
const limit=262144;
const tooLarge=tr('Request exceeds 256 KiB.','请求超过 256 KiB。');
function decode(data){
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
}
async function server(){
  // Discard the remainder of an oversized frame without consuming the next one.
  let pieces=[],size=0;
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const end=chunk.indexOf(10,start);
      const piece=chunk.subarray(start,end<0?chunk.length:end);
      size+=piece.length;
      if(size<=limit)pieces.push(piece);
      if(end<0)break;
      let response;
      if(size>limit)response=error(null,-32600,tooLarge);
      else {
        try{response=dispatch(decode(Buffer.concat(pieces)));}
        catch{response=parseError();}
      }
      if(response && !process.stdout.write(JSON.stringify(response)+'\n'))await once(process.stdout,'drain');
      pieces=[];size=0;start=end+1;
    }
  }
}
async function main(){
  if(!args.length)return server();
  if(args.length!==1 || !['--help','-h','--demo','--trace'].includes(args[0]))throw new Error(help);
  if(args[0]==='--help'||args[0]==='-h'){console.log(help);return;}
  let input=example;
  if(args[0]==='--trace'){
    const parts=[];
    let size=0;
    for await(const part of process.stdin){
      if((size+=part.length)>limit)throw new Error(tooLarge);
      parts.push(part);
    }
    try{input=decode(Buffer.concat(parts));}catch{throw new Error(parseError().error.message);}
  }
  console.log(JSON.stringify(trace(input,lang),null,2));
}
main().catch(err=>{console.error(err.message);process.exitCode=1;});
