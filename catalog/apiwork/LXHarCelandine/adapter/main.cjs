'use strict';
const {convert,version,limit} = require('./core.cjs');
const {once} = require('node:events');
const protocolVersion='2025-11-25';
const zh=process.argv.includes('--lang=zh-CN');
const tr=(en,cn)=>zh?cn:en;
const tool={
  name:'lxharcelandine_convert',
  description:tr('Convert saved HTTP results into HAR 1.2 plus an omission report. Never sends requests. Review paths and names before sharing.',
    '将保存的 HTTP 结果转为 HAR 1.2 及遗漏报告。不会发送请求。分享前请检查路径与字段名。'),
  inputSchema:{
    type:'object',additionalProperties:false,required:['text'],
    properties:{
      text:{type:'string',maxLength:limit,description:tr(
        'UTF-8 JSON object, array or JSONL, up to 2 MiB / 2000 records. Each record requires url, method, startedDateTime with zone, durationMs or timings {send,wait,receive} in ms, response {status}. Optional headers and body strings on each side.',
        'UTF-8 JSON 对象、数组或 JSONL，最多 2 MiB、2000 条。每条需 url、method、含时区的 startedDateTime、durationMs 或 timings {send,wait,receive} 毫秒数及 response {status}。可含双方 headers 和字符串 body。')},
      language:{type:'string',enum:['en','zh-CN'],default:zh?'zh-CN':'en',description:tr('Report language','报告语言')},
      includeBodies:{type:'boolean',default:false,description:tr('Only with explicit permission. Returns raw body text.','仅经明确许可使用。会返回原始正文。')}
    }
  },
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const rpc=(id,result)=>({jsonrpc:'2.0',id,result});
const fault=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const invalid=()=>fault(null,-32600,tr('Invalid request or frame too large.','请求无效或消息过大。'));
let initialized=false;
function respond(line) {
  let m;
  try { m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(line)); }
  catch { return fault(null,-32700,tr('Invalid JSON.','JSON 无效。')); }
  if (!object(m) || m.jsonrpc!=='2.0' || typeof m.method!=='string') return invalid();
  const {id,method,params={}}=m;
  if (id===undefined) return;
  if (typeof id!=='string' && !Number.isSafeInteger(id)) return invalid();
  const bad=()=>fault(id,-32602,tr('Invalid parameters or tool. Check tools/list.','参数或工具无效，请检查 tools/list。'));
  if (!object(params)) return bad();
  if (method==='ping') return rpc(id,{});
  if (method==='initialize') {
    if (typeof params.protocolVersion!=='string') return bad();
    initialized=true;
    return rpc(id,{protocolVersion,capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXHarCelandine',version}});
  }
  if (!initialized) return fault(id,-32002,tr('Initialize first.','请先初始化。'));
  if (method==='tools/list') return rpc(id,{tools:[tool]});
  if (method!=='tools/call') return fault(id,-32601,tr('Unknown method.','方法不存在。'));
  const a=params.arguments;
  if (params.name!==tool.name || !object(a) || typeof a.text!=='string' ||
    !Object.keys(a).every(k=>Object.hasOwn(tool.inputSchema.properties,k)) ||
    (a.language!==undefined && !['en','zh-CN'].includes(a.language)) ||
    (a.includeBodies!==undefined && typeof a.includeBodies!=='boolean')) return bad();
  const language=a.language || (zh?'zh-CN':'en');
  try {
    const result=convert(a.text,{language,includeBodies:a.includeBodies});
    return rpc(id,{isError:!result.report.exported,structuredContent:result,
      content:[{type:'text',text:JSON.stringify(result)}]});
  } catch (err) {
    const safe=['empty','size'].includes(err.code)?err.message:
      (language==='zh-CN'?'转换失败，请检查输入。':'Conversion failed. Check input.');
    return rpc(id,{isError:true,content:[{type:'text',text:safe}]});
  }
}
async function serve() {
  const max=4*1024*1024;
  let parts=[],size=0;
  async function flush(){
    const result=size>max ? invalid() : respond(Buffer.concat(parts));
    parts=[]; size=0;
    if (result && !process.stdout.write(JSON.stringify(result)+'\n')) await once(process.stdout,'drain');
  }
  for await (const chunk of process.stdin) {
    let from=0;
    while (from<chunk.length) {
      const nl=chunk.indexOf(10,from);
      const piece=chunk.subarray(from,nl<0?chunk.length:nl);
      size+=piece.length;
      if (size<=max) parts.push(piece);
      if (nl<0) break;
      await flush();
      from=nl+1;
    }
  }
  if (size) await flush();
}
serve().catch(()=>{process.exitCode=1;});
