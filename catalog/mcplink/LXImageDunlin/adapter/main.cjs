'use strict';
const { scan, manifest, limits } = require('./core.cjs');
const { once } = require('node:events');
const tool={
  name:'dunlin_images',
  description:'Inspect recorded MCP result JSON or JSONL. Omit indices for a manifest. Supply original indices to also return images in source order. 检查已记录的工具结果，指定原序号可同时返回图片。',
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false},
  inputSchema:{
    type:'object',additionalProperties:false,required:['source'],
    properties:{
      source:{type:'string',minLength:1,maxLength:limits.input,description:'Result JSON or JSONL text, up to 16 MiB UTF-8. 工具返回值原文。'},
      indices:{type:'array',minItems:1,maxItems:limits.blocks,uniqueItems:true,
        items:{type:'integer',minimum:1,maximum:limits.blocks},description:'One-based image numbers including rejected slots. 图片序号从 1 起，包含被拒位置。'},
      language:{type:'string',enum:['en','zh-CN'],default:'en',description:'Response language / 回复语言'}
    }
  }
};
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
function valid(args) {
  if (!object(args) || Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k))) return false;
  const {source,indices:a,language='en'}=args;
  return typeof source==='string' && source.length>0 && Buffer.byteLength(source)<=limits.input &&
    (language==='en'||language==='zh-CN') && (a===undefined || (Array.isArray(a) && a.length>0 &&
      a.length<=limits.blocks && new Set(a).size===a.length && a.every(n=>Number.isInteger(n) && n>0 && n<=limits.blocks)));
}
const text=value=>({type:'text',text:value});
async function run(args) {
  const zh=args.language==='zh-CN';
  let s;
  try { s=await scan(args.source); }
  catch { return {isError:true,content:[text(zh?'超出限制，请拆分输入。':'Limit exceeded. Split the input.') ]}; }
  const report=manifest(s);
  const selected=s.images.filter(i=>args.indices?.includes(i.index));
  const ok=s.images.length>0 && selected.length===(args.indices?.length||0);
  const summary=!ok?(zh?'没有可用图片或所选序号无效，请查看清单。':'No usable image or invalid selection. Check the manifest.'):
    zh?'有效图片 '+s.images.length+' 张，已返回 '+selected.length+' 张。':
    'Valid images: '+s.images.length+'. Returned: '+selected.length+'.';
  const content=[text(summary+'\n'+JSON.stringify(report))];
  if (ok) for(const item of selected) content.push({type:'image',mimeType:item.mimeType,data:Buffer.from(item.bytes).toString('base64')});
  return {content,isError:!ok,structuredContent:report};
}
const fail=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
let initialized=false;
async function dispatch(msg) {
  if (!object(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string') return fail(null,-32600,'Invalid request');
  if (!Object.hasOwn(msg,'id')) return;
  const {id,method,params={}}=msg;
  if (!(typeof id==='string'||Number.isSafeInteger(id))) return fail(null,-32600,'Invalid request');
  const done=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>fail(id,-32602,'Invalid parameters / 参数无效');
  if (!object(params)) return invalid();
  if (method==='ping') return done({});
  if (method==='initialize') {
    if (typeof params.protocolVersion!=='string') return invalid();
    initialized=true;
    return done({protocolVersion:'2025-11-25',capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXImageDunlin',version:'0.1.0'}});
  }
  if (!initialized) return fail(id,-32002,'Initialize first / 请先初始化');
  if (method==='tools/list') return done({tools:[tool]});
  if (method!=='tools/call') return fail(id,-32601,'Method not found / 未知方法');
  if (params.name!==tool.name||!valid(params.arguments)) return invalid();
  return done(await run(params.arguments));
}
const frameLimit=24*1024*1024;
async function respond(buffer) {
  let reply;
  if (!buffer) reply=fail(null,-32600,'Request exceeds 24 MiB / 请求过大');
  else {
    let msg;
    try { msg=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer)); }
    catch { reply=fail(null,-32700,'Parse error / 解析失败'); }
    if (!reply) reply=await dispatch(msg);
  }
  if (reply && !process.stdout.write(JSON.stringify(reply)+'\n')) await once(process.stdout,'drain');
}
async function serve() {
  let parts=[],length=0;
  const flush=async()=>{
    if (length) await respond(length>frameLimit?null:Buffer.concat(parts,length));
    parts=[]; length=0;
  };
  for await (const data of process.stdin) {
    let start=0;
    while (start<data.length) {
      const lf=data.indexOf(10,start),end=lf<0?data.length:lf;
      length+=end-start;
      if (length<=frameLimit && start<end) parts.push(data.subarray(start,end));
      if (lf<0) break;
      await flush();
      start=lf+1;
    }
  }
  await flush();
}
process.stdout.on('error',()=>process.exit(1));
serve().catch(()=>{process.exitCode=1;});
