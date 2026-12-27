'use strict';
const {analyze}=require('./core.cjs');
const flags=process.argv.slice(2);
const lang=flags.includes('--lang')&&flags[flags.indexOf('--lang')+1]==='zh-CN'?'zh-CN':'en';
const t=(en,zh)=>lang==='zh-CN'?zh:en;
const version='2025-11-25';
if(flags.includes('--help')||flags.includes('-h')){
  console.log(t(
    'LXSchemaBelfry • node main.cjs [--lang en|zh-CN]\nMCP stdio only. Call trace_schema with documents and an optional target. No file paths are opened.',
    'LXSchemaBelfry • node main.cjs [--lang en|zh-CN]\n通过 MCP 标准输入输出调用 trace_schema，传入 documents 及可选 target。不读取任何输入路径。'));
  console.log('{"documents":[{"name":"a.json","content":{"$ref":"b.json"}}],"target":"a.json#"}');
  process.exit(0);
}
if(flags.length&&!(flags.length===2&&flags[0]==='--lang')){
  console.error(t('Use --help for options.','请用 --help 查看参数。'));
  process.exit(1);
}
const tool={
  name:'trace_schema',
  description:t('Follow static JSON Schema and OpenAPI references in supplied JSON only. Return links, dialects, recursion and review tasks. No fetching or validation.',
    '仅跟踪传入的 JSON Schema 与 OpenAPI JSON 静态引用。返回路径、版本、递归及待办。不会联网或执行规范验证。'),
  inputSchema:{type:'object',required:['documents'],additionalProperties:false,properties:{
    documents:{type:'array',minItems:1,maxItems:64,items:{type:'object',required:['name','content'],additionalProperties:false,properties:{
      name:{type:'string',maxLength:240,minLength:1,description:t('Unique virtual name, e.g. sub/item.json','唯一虚拟名称，例如 sub/item.json')},
      content:{type:['object','boolean'],description:t('Parsed JSON document','已解析的 JSON 文档')}
    }}},
    target:{type:'string',maxLength:2048,description:t('Start at name#fragment. Omit for the entire index.','从 文件名#片段 开始。省略时扫描全部。')}
  }},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validId=x=>typeof x==='string'||Number.isSafeInteger(x);
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const invalid=()=>error(null,-32600,t('Invalid request.','请求无效。'));
const parseError=()=>error(null,-32700,t('Invalid JSON line.','JSON 行无效。'));
let phase=0;
function processLine(line){
  let req;
  try{req=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(line))}catch{return parseError()}
  if(!object(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string')return invalid();
  const {method,id,params={}}=req;
  if(id===undefined){
    if(method==='notifications/initialized'&&phase===1&&object(params))phase=2;
    return;
  }
  if(!validId(id))return invalid();
  const ok=result=>({jsonrpc:'2.0',id,result});
  const bad=()=>error(id,-32602,t('Invalid parameters. Check the tool schema.','参数不正确，请核对工具输入规范。'));
  if(!object(params))return bad();
  if(method==='ping')return ok({});
  if(method==='initialize'){
    if(phase||typeof params.protocolVersion!=='string'||!object(params.clientInfo)||
      typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string'||!object(params.capabilities))return bad();
    phase=1;
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXSchemaBelfry',version:'0.1.0'}});
  }
  if(phase!==2)return error(id,-32002,t('Initialize the session first.','请先初始化会话。'));
  if(method==='tools/list')return ok({tools:[tool]});
  if(method!=='tools/call')return error(id,-32601,t('Method not found.','没有此方法。'));
  const args=params.arguments;
  if(params.name!==tool.name||!object(args)||Object.keys(args).some(k=>!['documents','target'].includes(k))||
    !Array.isArray(args.documents)||('target' in args&&typeof args.target!=='string'))return bad();
  try{
    const report=analyze(args,lang);
    return ok({content:[{type:'text',text:JSON.stringify(report)}],structuredContent:report,isError:false});
  }catch(e){
    return ok({content:[{type:'text',text:e.message}],isError:true});
  }
}

// Bound memory even when a client sends a line with no delimiter.
async function serve(){
  const buffer=Buffer.alloc(2097152);
  let size=0,oversize=false;
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      const index=chunk.indexOf(10,start);
      const end=index===-1?chunk.length:index;
      if(size+end-start>buffer.length)oversize=true;
      if(!oversize)size+=chunk.copy(buffer,size,start,end);
      if(index===-1)break;
      const reply=oversize?error(null,-32600,t('Line exceeds 2 MiB.','单行超过 2 MiB。')):processLine(buffer.subarray(0,size));
      size=0;oversize=false;
      if(reply&&!process.stdout.write(JSON.stringify(reply)+'\n'))await require('node:events').once(process.stdout,'drain');
      start=index+1;
    }
  }
}
serve().catch(()=>{process.exitCode=1});
