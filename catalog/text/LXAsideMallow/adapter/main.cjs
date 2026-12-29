'use strict';
const {run}=require('./core.cjs');
const {once}=require('node:events');
const version='2025-11-25';
const names=['asidemallow_inspect','asidemallow_convert'];
const common={
  markdown:{type:'string',maxLength:262144,description:'Markdown content, up to 256 KiB UTF-8, 12,000 lines and 500 blocks. No paths or NUL characters.'},
  lang:{type:'string',enum:['en','zh-CN'],default:'en',description:'Language of explanations. Source text is never translated.'}
};
const tools=names.map((name,i)=>({
  name,
  description:i?'Convert selected Markdown alerts, callouts and admonitions. Returns markdown, blocks, protected fences and field losses. Supply the same document used for inspection.':
    'Inspect Markdown blocks and protected code fences. Returns one-based IDs, line ranges, headers and skip reasons without changing text.',
  inputSchema:{type:'object',additionalProperties:false,required:i?['markdown','target']:['markdown'],
    properties:i?{...common,
      target:{type:'string',enum:['github','obsidian','mkdocs'],description:'Destination Markdown syntax.'},
      ids:{type:'array',items:{type:'integer',minimum:1,maximum:500},uniqueItems:true,maxItems:500,
        description:'One-based IDs from inspection. Omit for all eligible blocks. An empty list changes nothing.'}
    }:common},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
}));
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
function call(tool,args){
  const zh=args?.lang==='zh-CN';
  if(!object(args) || Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k)) ||
    tool.inputSchema.required.some(k=>!Object.hasOwn(args,k)) ||
    (args.lang!==undefined&&!['en','zh-CN'].includes(args.lang))) {
    return {isError:true,content:[{type:'text',text:zh?'请按工具参数说明提供文稿和必要选项。':'Check the required arguments and supported options.'}]};
  }
  try{
    const data=run(args);
    return {isError:false,content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data};
  }catch(e){
    return {isError:true,content:[{type:'text',text:e.message}]};
  }
}
let initialized=false;
function respond(line){
  let q;
  try{
    q=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(line));
  }catch{ return error(null,-32700,'Parse error'); }
  if(!object(q)||q.jsonrpc!=='2.0'||typeof q.method!=='string'||
    ('id' in q && typeof q.id!=='string'&&!Number.isSafeInteger(q.id))) return error(null,-32600,'Invalid request');
  if(!('id' in q)) return;
  const {id,method,params={}}=q;
  const ok=result=>({jsonrpc:'2.0',id,result});
  if(!object(params)) return error(id,-32602,'Invalid parameters');
  if(method==='ping') return ok({});
  if(method==='initialize'){
    if(typeof params.protocolVersion!=='string'||!object(params.capabilities)||!object(params.clientInfo)||
      typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string') return error(id,-32602,'Invalid initialization parameters');
    initialized=true;
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXAsideMallow',version:'0.1.0'}});
  }
  if(!initialized) return error(id,-32002,'Initialize first');
  if(method==='tools/list') return ok({tools});
  if(method==='tools/call'){
    const tool=tools.find(t=>t.name===params.name);
    if(!tool) return error(id,-32602,'Unknown tool');
    return ok(call(tool,params.arguments));
  }
  return error(id,-32601,'Method not found');
}
// Bound even incomplete input frames. Discard an overlong line through its next LF.
async function serve(){
  const limit=2*1024*1024;
  const buffer=Buffer.alloc(limit);
  let length=0,overflow=false;
  async function flush(){
    const response=overflow?error(null,-32600,'Message exceeds 2 MiB'):respond(buffer.subarray(0,length));
    length=0;
    overflow=false;
    if(response && !process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
  }
  for await(const chunk of process.stdin){
    let start=0;
    while(start<chunk.length){
      let end=chunk.indexOf(10,start);
      if(end<0) end=chunk.length;
      if(length+end-start>limit) overflow=true;
      if(!overflow) length+=chunk.copy(buffer,length,start,end);
      if(end<chunk.length) await flush();
      start=end+1;
    }
  }
  if(length||overflow) await flush();
}
process.stdout.on('error',()=>process.exit(1));
serve().catch(()=>{process.exitCode=1;});
