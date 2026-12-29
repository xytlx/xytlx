'use strict';
const {mask}=require('./core.cjs');
const {once}=require('node:events');
const {stdin,stdout,stderr}=process;
const args=process.argv.slice(2);
const pos=args.indexOf('--lang');
const zh=pos>=0 && args.splice(pos,2)[1]==='zh-CN';
const say=(en,cn)=>zh?cn:en;
const help=say(
  'LXNameLinen 0.1.1 | node main.cjs [mask [--json]] [--lang en|zh-CN]\nNo command starts MCP stdio. mask reads plain UTF-8 stdin. With --json use {"text":"Hi Kai","terms":["Kai"]} on stdin and receive text and counts.\nReview the result. Use only with a trusted local client before sending text to a model.',
  'LXNameLinen 0.1.1 | node main.cjs [mask [--json]] [--lang en|zh-CN]\n无命令时启动 MCP stdio。mask 从标准输入读取 UTF-8 纯文本。加 --json 时输入 {"text":"你好小雨","terms":["小雨"]}，返回替换稿和分类次数。\n请核对结果。仅在发送给模型前配合受信任的本机客户端使用。');
const errors={
  invalid:say('Use a text string up to 50,000 units and optional terms only. No NUL.','请仅提供不含空字符、最多 50,000 个码元的文本及可选词表。'),
  empty:say('Provide nonblank text.','请输入非空白文本。'),
  terms:say('Use up to 100 nonblank single-line terms of 1–120 units.','请提供最多 100 个非空单行词条，每个 1 到 120 个码元。'),
  many:say('Too many matches. Split the draft.','匹配过多，请分段处理。'),
  frame:say('Input exceeds 512 KiB. Split it.','输入超过 512 KiB，请分段处理。'),
  parse:say('Check UTF-8 and JSON syntax.','请检查 UTF-8 和 JSON 格式。')
};
const limit=512*1024;
const version='2025-11-25';
const object=v=>!!v && typeof v==='object' && !Array.isArray(v);
const tool={
  name:'mask_prompt',
  description:say('Mask common emails, phones, home prefixes and exact terms. Returns text and occurrence counts only. Use a trusted local client before sharing. Review for missed details.',
    '替换常见邮箱、电话、主目录前缀和指定词条。仅返回替换稿及分类出现次数。请在分享前通过受信任的本机客户端调用，核对遗漏。'),
  inputSchema:{type:'object',required:['text'],additionalProperties:false,properties:{
    text:{type:'string',minLength:1,maxLength:50000,pattern:'\\S',description:say('Nonblank draft, up to 50,000 UTF-16 units.','非空草稿，最多 50,000 个 UTF-16 码元。')},
    terms:{type:'array',maxItems:100,items:{type:'string',minLength:1,maxLength:120,pattern:'^[^\\r\\n\\u0000]*\\S[^\\r\\n\\u0000]*$'},
      description:say('Exact, case-sensitive names or phrases.','区分大小写的姓名或短语。')}
  }},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
let phase='new';
function failure(id,code,message){return {jsonrpc:'2.0',id,error:{code,message}};}
const invalid=()=>failure(null,-32600,say('Invalid request.','请求无效。'));
function handle(m) {
  if(!object(m) || m.jsonrpc!=='2.0' || typeof m.method!=='string') return invalid();
  const {method,id,params={}}=m;
  if(id===undefined) {
    if(method==='notifications/initialized' && phase==='starting' && object(params)) phase='ready';
    return;
  }
  if(!Number.isSafeInteger(id) && typeof id!=='string') return invalid();
  const ok=result=>({jsonrpc:'2.0',id,result});
  const bad=()=>failure(id,-32602,say('Invalid parameters.','参数无效。'));
  if(!object(params)) return bad();
  if(method==='ping') return ok({});
  if(method==='initialize') {
    if(phase!=='new' || typeof params.protocolVersion!=='string' || !object(params.capabilities) ||
       typeof params.clientInfo?.name!=='string' || typeof params.clientInfo?.version!=='string') return bad();
    phase='starting';
    return ok({protocolVersion:version,capabilities:{tools:{}},serverInfo:{name:'LXNameLinen',version:'0.1.1'}});
  }
  if(phase!=='ready') return failure(id,-32002,say('Initialize first.','请先完成初始化。'));
  if(method==='tools/list') return ok({tools:[tool]});
  if(method!=='tools/call') return failure(id,-32601,say('Method not found.','未知方法。'));
  if(params.name!==tool.name) return bad();
  try {
    const output=mask(params.arguments);
    return ok({content:[{type:'text',text:JSON.stringify(output)}],structuredContent:output,isError:false});
  } catch(e) {
    return ok({content:[{type:'text',text:errors[e.message] || errors.invalid}],isError:true});
  }
}
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
async function serve() {
  // Discard an oversize frame through its next LF. Bound memory before decoding.
  const line=Buffer.alloc(limit);
  let length=0, overflow=false;
  async function flush() {
    let response;
    if(overflow) response=failure(null,-32600,errors.frame);
    else {
      try {response=handle(JSON.parse(decode(line.subarray(0,length))));}
      catch {response=failure(null,-32700,errors.parse);}
    }
    line.fill(0,0,length);
    length=0; overflow=false;
    if(response && !stdout.write(JSON.stringify(response)+'\n')) await once(stdout,'drain');
  }
  for await(const buffer of stdin) {
    let at=0;
    while(at<buffer.length) {
      const lf=buffer.indexOf(10,at);
      const to=lf<0?buffer.length:lf;
      if(length+(to-at)>limit) overflow=true;
      if(!overflow) length+=buffer.copy(line,length,at,to);
      if(lf<0) break;
      await flush();
      at=lf+1;
    }
  }
  if(length || overflow) await flush();
}
function fail(message) {stderr.write(message+'\n'); process.exitCode=1;}
async function cli() {
  if(!args.length) return serve();
  if(args.length===1 && args[0]==='--help') return stdout.write(help+'\n');
  if(args[0]!=='mask' || args.length>2 || (args.length===2 && args[1]!=='--json')) return fail(help);
  const parts=[];
  let size=0;
  for await(const chunk of stdin) {
    size+=chunk.length;
    if(size>limit) return fail(errors.frame);
    parts.push(chunk);
  }
  try {
    const input=decode(Buffer.concat(parts));
    const result=mask(args[1]?JSON.parse(input):{text:input});
    stdout.write(args[1]?JSON.stringify(result)+'\n':result.text);
  } catch(e) {fail(errors[e.message] || errors.parse);}
}
stdout.on('error',()=>{process.exitCode=1; stdin.destroy();});
cli().catch(()=>fail(errors.invalid));
