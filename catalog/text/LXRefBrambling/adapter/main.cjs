'use strict';
const {compile}=require('./core.cjs');
const {once}=require('node:events');
const version='2025-11-25';
const tool={
  name:'lxrefbrambling_compile',
  description:'Number and link Markdown captions ending in {#fig:name} or {#tbl:name} and ATX headings ending in {#sec:name}. Use [@fig:name], [@tbl:name] or [@sec:name] in prose. Return Markdown, an index and source diagnostics. No file access.',
  inputSchema:{
    type:'object', additionalProperties:false, required:['markdown'],
    properties:{
      markdown:{type:'string',maxLength:500000,description:'Source Markdown, up to 500000 UTF-16 units and 5000 markers. No NUL.'},
      language:{type:'string',enum:['en','zh-CN'],default:'en',description:'Language for generated labels only.'}
    }
  },
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const object=v=>v!==null && typeof v==='object' && !Array.isArray(v);
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const parseError=()=>error(null,-32700,'Invalid JSON, UTF-8 or line over 4 MiB.');
let initialized=false;
function handle(bytes) {
  let msg;
  try {msg=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}
  catch {return parseError();}
  if(!object(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string')
    return error(null,-32600,'Invalid request');
  if(!Object.hasOwn(msg,'id')) return; // Never reply to notifications.
  const {id,method,params={}}=msg;
  if(typeof id!=='string'&&!Number.isSafeInteger(id)) return error(null,-32600,'Invalid id');
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>error(id,-32602,'Check the method, tool name and input schema.');
  if (!object(params)) return invalid();
  if(method==='ping') return ok({});
  if(method==='initialize') {
    if(typeof params.protocolVersion!=='string'||!object(params.capabilities)||!object(params.clientInfo)) return invalid();
    initialized=true;
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXRefBrambling',version:'0.1.0'}});
  }
  if(!initialized) return error(id,-32600,'Initialize this session first.');
  if(method==='tools/list') return ok({tools:[tool]});
  if(method!=='tools/call') return error(id,-32601,'Method not found');
  const args=params.arguments;
  if(params.name!==tool.name || !object(args) || typeof args.markdown!=='string' ||
    Object.keys(args).some(k=>!['markdown','language'].includes(k)) ||
    ![undefined,'en','zh-CN'].includes(args.language)) return invalid();
  try {
    const data=compile(args.markdown,args.language);
    return ok({isError:false,content:[{type:'text',text:JSON.stringify(data)}],structuredContent:data});
  } catch (err) {
    if(!(err instanceof RangeError)) return error(id,-32603,'Processing failed.');
    const text=args.language==='zh-CN'?'请移除空字符，并限制在 500000 个 UTF-16 单元和 5000 个标记以内。':
      'Remove NUL characters and limit the input to 500000 UTF-16 units and 5000 markers.';
    return ok({isError:true,content:[{type:'text',text}]});
  }
}
async function serve() {
  // Drain a rejected frame up to its newline before processing the next one.
  const frame=Buffer.alloc(4*1024*1024);
  let size=0;
  for await (const chunk of process.stdin) {
    let start=0;
    while(start<chunk.length) {
      const lf=chunk.indexOf(10,start),end=lf===-1?chunk.length:lf;
      if(size+end-start<=frame.length) chunk.copy(frame,size,start,end);
      size=Math.min(frame.length+1,size+end-start);
      if(lf===-1) break;
      start=end+1;
      const reply=size>frame.length?parseError():handle(frame.subarray(0,size));
      size=0;
      if(reply&&!process.stdout.write(JSON.stringify(reply)+'\n')) await once(process.stdout,'drain');
    }
  }
}
serve().catch(()=>{process.exitCode=1;});
