'use strict';
const {render,colors}=require('./core.cjs');
const {once}=require('node:events');
const protocolVersion='2025-11-25';
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const object=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const color={type:'string',enum:Object.keys(colors),default:'teal'};
const index=integer(1,8000);
const schema=object({
  text:{type:'string',minLength:1,maxLength:8000,description:'Nonblank, XML-safe plain text. Use LF for line breaks.'},
  marks:{type:'array',maxItems:64,items:{oneOf:[
    object({phrase:{type:'string',minLength:1,maxLength:500},occurrence:{...index,description:'One-based. Omit for every exact, case-sensitive match, including overlaps.'},color},['phrase']),
    object({start:{...index,description:'First grapheme, one-based.'},end:{...index,description:'Last grapheme, inclusive.'},color},['start','end'])
  ]}},
  width:{...integer(240,1800),default:760},size:{...integer(14,64),default:32},
  leading:{type:'number',minimum:1.2,maximum:2.4,default:1.65},
  face:{type:'string',enum:['serif','sans','mono'],default:'serif'},
  paper:{type:'string',enum:['white','clear'],default:'white'},
  language:{type:'string',enum:['en','zh-CN'],default:'en',description:'Tool feedback only. The input text is never translated.'}
},['text']);
const tool={
  name:'emphasislark_render',
  description:'Lay out English or Chinese text as a standalone SVG with highlight bands. Later marks win. Returns SVG source, a reusable project, per-rule counts, overlap and line count. A count of zero indicates an unmatched mark. Maximum 512 lines.',
  inputSchema:schema,
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const messages={
  text:['Enter 1–8,000 characters of nonblank XML-safe text.','请输入 1 至 8000 个字符的非空正文，移除无效控制字符。'],
  marks:['Use an array of up to 64 marks.','请用数组提供最多 64 条标注。'],
  phrase:['Use a nonblank phrase of up to 500 characters.','请输入最多 500 字符的非空词组。'],
  ordinal:['Choose an occurrence from 1 to 8,000.','出现序号应在 1 到 8000 之间。'],
  range:['Check the inclusive range from 1 to 8,000.','请检查起止位置，首尾均计入，范围为 1 到 8000。'],
  layout:['Check width, size, leading, face and paper.','请检查宽度、字号、行距、字体和背景。'],
  lines:['Over 512 lines. Widen the layout or shorten the text.','超过 512 行。请增大宽度或缩短原文。'],
  format:['Check the argument names, mark types and colors.','请检查参数名、标注类型及颜色。']
};
const plain=x=>x!==null && typeof x==='object' && !Array.isArray(x);
function execute(args) {
  const {language='en',...project}=args;
  try {
    if (!['en','zh-CN'].includes(language)) throw new Error('format');
    const {svg,project:normalized,counts,overlap,lines,height}=render(project);
    return {isError:false,content:[{type:'text',text:svg}],
      structuredContent:{svg,project:normalized,counts,overlap,lineCount:lines.length,height}};
  } catch(e) {
    const pair=Object.hasOwn(messages,e.message)?messages[e.message]:messages.format;
    return {isError:true,content:[{type:'text',text:pair[Number(language==='zh-CN')]}]};
  }
}
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
let initialized=false;
function dispatch(r) {
  if(!plain(r) || r.jsonrpc!=='2.0' || typeof r.method!=='string' ||
    ('id' in r && !(typeof r.id==='string'||Number.isSafeInteger(r.id))))
    return error(null,-32600,'Invalid Request');
  const {id,method,params={}}=r;
  if(id===undefined) return;
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>error(id,-32602,'Invalid params');
  if(!plain(params)) return invalid();
  if(method==='ping') return ok({});
  if(method==='initialize'){
    if(typeof params.protocolVersion!=='string' || !plain(params.capabilities)
      || typeof params.clientInfo?.name!=='string' || typeof params.clientInfo?.version!=='string') return invalid();
    initialized=true;
    return ok({protocolVersion,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXEmphasisLark',version:'0.1.0'}});
  }
  if(!initialized) return error(id,-32002,'Initialize first');
  if(method==='tools/list') return ok({tools:[tool]});
  if(method==='tools/call'){
    if(params.name!==tool.name || !plain(params.arguments)) return invalid();
    return ok(execute(params.arguments));
  }
  return error(id,-32601,'Method not found');
}

// Discard excess bytes until the next LF. Bound memory even for a stream
// that never sends a newline. Keep stdout exclusively for RPC frames.
async function serve() {
  const limit=256*1024, buffer=Buffer.alloc(limit);
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let used=0;
  async function finish(){
    let response;
    if(used>limit) response=error(null,-32600,'Message exceeds 256 KiB');
    else {
      try { response=dispatch(JSON.parse(decoder.decode(buffer.subarray(0,used)))) }
      catch {response=error(null,-32700,'Parse error')}
    }
    used=0;
    if(response && !process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
  }
  for await (const chunk of process.stdin) {
    let start=0;
    while(start<chunk.length){
      const lf=chunk.indexOf(10,start),end=lf===-1?chunk.length:lf;
      if(used+end-start<=limit) chunk.copy(buffer,used,start,end);
      used=Math.min(limit+1,used+end-start);
      if(lf!==-1) await finish();
      start=end+1;
    }
  }
  if(used) await finish();
}
process.stdout.on('error',()=>process.exit(1));
serve().catch(()=>{process.exitCode=1});
