'use strict';
const {compare,schema}=require('./core.cjs');
const argv=process.argv.slice(2);
const where=argv.indexOf('--lang');
const language=where<0?'en':argv.splice(where,2)[1];
const lang=language==='zh-CN'?'zh-CN':'en';
const tr=(en,cn)=>lang==='en'?en:cn;
const version='2025-11-25', name='compare_memory', limit=65536;
const tool={name,description:tr(
  'Compare local model memory budgets. Supply all inputs for 1–32 cases. No hardware access. Returns bytes and per-session token ceilings.',
  '批量比较本地模型的内存预算。完整输入 1 至 32 个方案，返回字节明细和每路词元上限，不读取设备。'),
  inputSchema:schema(lang),annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}};
const help=tr(
  'LXModelStarwort 0.1.0\nnode main.cjs [--lang en|zh-CN]  Start MCP over stdio\nnode main.cjs compare [--lang en|zh-CN]  Read one JSON batch from stdin (64 KiB)\nnode main.cjs --schema  Print input schema\nSee README.md for a complete example.',
  'LXModelStarwort 0.1.0\nnode main.cjs [--lang en|zh-CN]  启动 MCP 标准输入输出服务\nnode main.cjs compare [--lang en|zh-CN]  从标准输入读取一份 JSON（64 KiB）\nnode main.cjs --schema  查看输入格式\n完整示例见 README.md。');
const parseError=tr('Invalid UTF-8 JSON.','需要有效的 UTF-8 JSON。');
const large=tr('Input exceeds 64 KiB.','输入超过 64 KiB。');
function decode(bytes) {return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
let state='new';
function handle(r) {
  if(!record(r)||r.jsonrpc!=='2.0'||typeof r.method!=='string'||
     (r.id!==undefined&&typeof r.id!=='string'&&!Number.isSafeInteger(r.id)))
    return error(null,-32600,tr('Invalid request.','无效请求。'));
  const {id,method,params:p={}}=r;
  if(id===undefined) {
    if(method==='notifications/initialized'&&state==='negotiated'&&record(p)) state='ready';
    return;
  }
  const success=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>error(id,-32602,tr('Check the method parameters and tool name.','请检查方法参数和工具名称。'));
  if(!record(p)) return invalid();
  if(method==='ping') return success({});
  if(method==='initialize'){
    if(state!=='new'||typeof p.protocolVersion!=='string'||!record(p.capabilities)||
       !record(p.clientInfo)||typeof p.clientInfo.name!=='string'||typeof p.clientInfo.version!=='string') return invalid();
    state='negotiated';
    return success({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXModelStarwort',version:'0.1.0'}});
  }
  if(state!=='ready') return error(id,-32002,tr('Finish initialization first.','请先完成初始化。'));
  if(method==='tools/list') return success({tools:[tool]});
  if(method!=='tools/call') return error(id,-32601,tr('Unknown method.','未知方法。'));
  if(p.name!==name||!record(p.arguments)) return invalid();
  try {
    const result=compare(p.arguments,lang);
    return success({structuredContent:result,content:[{type:'text',text:JSON.stringify(result)}],isError:false});
  } catch(e) {
    return success({content:[{type:'text',text:e instanceof RangeError?e.message:
      tr('Check the supplied values.','请检查输入值。')}],isError:true});
  }
}
async function write(result) {
  if(result&&!process.stdout.write(JSON.stringify(result)+'\n'))
    await require('node:events').once(process.stdout,'drain');
}
async function serve() {
  // Keep at most one bounded frame. Skip overflow through the next LF.
  const frame=Buffer.alloc(limit);
  let size=0;
  async function finish() {
    if(size>limit) await write(error(null,-32600,large));
    else if(size) {
      let request;
      try {request=decode(frame.subarray(0,size))}
      catch {size=0;return write(error(null,-32700,parseError))}
      await write(handle(request));
    }
    size=0;
  }
  for await(const chunk of process.stdin) {
    let start=0;
    while(start<chunk.length) {
      const lf=chunk.indexOf(10,start),end=lf<0?chunk.length:lf;
      if(size+end-start<=limit) chunk.copy(frame,size,start,end);
      size=Math.min(limit+1,size+end-start);
      if(lf<0) break;
      await finish();
      start=end+1;
    }
  }
  if(size) await finish();
}
function reject(message) {process.stderr.write(message+'\n');process.exitCode=2}
async function main() {
  if(!argv.length) return serve();
  if(argv.length!==1) return reject(help);
  if(argv[0]==='--help'||argv[0]==='-h') return process.stdout.write(help+'\n');
  if(argv[0]==='--schema') return write(tool.inputSchema);
  if(argv[0]!=='compare') return reject(help);
  const chunks=[];
  let size=0;
  for await(const chunk of process.stdin) {
    size+=chunk.length;
    if(size>limit) return reject(large);
    chunks.push(chunk);
  }
  try {await write(compare(decode(Buffer.concat(chunks)),lang))}
  catch(e) {reject(e instanceof RangeError?e.message:parseError)}
}
main().catch(()=>{process.exitCode=1});
