'use strict';
const {parse,focus}=require('./core.cjs');
const {once}=require('node:events');
const version='2025-11-25', max=2097152;
const args=process.argv.slice(2);
const index=args.indexOf('--lang');
let zh=false;
if(index>=0) {
  const lang=args.splice(index,2)[1];
  zh=lang==='zh-CN';
  if(!zh && lang!=='en') args.push('--invalid');
}
const t=(en,cn)=>zh?cn:en;
const help='LXDiagnosticCovelet 0.1.1\nnode main.cjs [--lang en|zh-CN] [--tree | --path ID] [--request]\n'+
  t('No mode starts MCP stdio. Pipe UTF-8 TypeScript diagnostics or JSON to --tree.\nUse --path 1.1 for one branch. --request takes JSON {input,source?,radius?} on stdin.\nSource is {file,text}. Radius 0–8 applies to paths only. No file access.',
    '默认启动 MCP 标准输入输出服务。用 --tree 从标准输入读取 UTF-8 诊断文本或 JSON。\n用 --path 1.1 选择一条原因链。--request 从标准输入接收 JSON {input,source?,radius?}。\n源码使用 {file,text}，上下文半径 0–8 仅用于路径。不会访问文件。');
const messages={
  invalid:t('Invalid input. Check types and required fields.','输入无效，请核对字段和类型。'),
  selection:t('Choose an ID from the diagnostic tree.','请从诊断树中选择已有编号。'),
  empty:t('Provide diagnostic text or JSON.','请提供诊断文本或 JSON。'),
  source:t('Use a valid file label and source text.','请提供有效的文件名和源码文本。'),
  radius:t('Radius must be an integer from 0 to 8.','上下文半径必须是 0 到 8 的整数。'),
  json:t('Check the diagnostic JSON structure.','请检查诊断 JSON 结构。'),
  limit:t('Input exceeds limits. Split it into smaller reports.','输入超过限制，请分批处理。')
};
const reason=e=>Object.hasOwn(messages,e.message)?messages[e.message]:messages.invalid;
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const input={oneOf:[{type:'string',maxLength:262144},{type:'object'},{type:'array',items:{type:'object'}}],
  description:t('Pasted TypeScript diagnostics, a message chain or an array.','粘贴的 TypeScript 诊断、消息链或数组。')};
const source={type:'object',additionalProperties:false,required:['file','text'],
  properties:{file:{type:'string',minLength:1,maxLength:2048},text:{type:'string',maxLength:524288}},
  description:t('Optional exact file label and full text. No path lookup.','可选的精确文件名和完整源码。不会读取路径。')};
const tools=[false,true].map(path=>({
  name:path?'diagnostic_path':'diagnostic_tree',
  description:path?t('Return only the chosen cause and its ancestors. Repeat input, include node ID and optional source.',
    '仅返回所选原因和上层消息。再次传入诊断、节点编号和可选源码。'):
    t('Read TypeScript diagnostics into a tree with locations, related notes, IDs and raw input.',
      '将 TypeScript 诊断整理为带位置、相关说明、编号和原文的树。'),
  inputSchema:{type:'object',additionalProperties:false,required:path?['input','id']:['input'],
    properties:{input,source,...(path?{id:{type:'string',pattern:'^[1-9][0-9]*(\\.[1-9][0-9]*)*$',maxLength:240},
      radius:{type:'integer',minimum:0,maximum:8,default:2}}:{})}},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
}));
function valid(tool,a) {
  return object(a) && tool.inputSchema.required.every(k=>Object.hasOwn(a,k)) &&
    Object.keys(a).every(k=>Object.hasOwn(tool.inputSchema.properties,k)) &&
    (typeof a.input==='string'||object(a.input)||Array.isArray(a.input)) &&
    (tool===tools[0]||typeof a.id==='string');
}
function run(tool,a) {
  const r=parse(a.input,a.source);
  return tool===tools[0]?r:focus(r,a.id,a.radius);
}

let state='new';
function rpc(m) {
  const id=m?.id;
  const error=(code,message)=>({jsonrpc:'2.0',id:typeof id==='string'||Number.isSafeInteger(id)?id:null,error:{code,message}});
  const ok=result=>({jsonrpc:'2.0',id,result});
  if (!object(m)||m.jsonrpc!=='2.0'||typeof m.method!=='string'||
      (id!==undefined && typeof id!=='string'&&!Number.isSafeInteger(id)))
    return error(-32600,t('Invalid request','请求无效'));
  const params=m.params===undefined?{}:m.params;
  if (id===undefined) {
    if (m.method==='notifications/initialized' && state==='waiting' && object(params)) state='ready';
    return;
  }
  if (!object(params)) return error(-32602,messages.invalid);
  if (m.method==='ping') return ok({});
  if (m.method==='initialize') {
    if(state!=='new') return error(-32600,t('Already initialized','已初始化'));
    if (typeof params.protocolVersion!=='string'||!params.protocolVersion||
        !object(params.capabilities)||!object(params.clientInfo)||
        typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string')
      return error(-32602,messages.invalid);
    state='waiting';
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXDiagnosticCovelet',version:'0.1.1'}});
  }
  if (state!=='ready') return error(-32002,t('Initialization required','请先完成初始化'));
  if (m.method==='tools/list') return ok({tools});
  if (m.method!=='tools/call') return error(-32601,t('Method not found','未知方法'));
  const tool=tools.find(x=>x.name===params.name);
  if (!tool||!valid(tool,params.arguments)) return error(-32602,messages.invalid);
  try {
    const result=run(tool,params.arguments);
    return ok({content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result});
  } catch (e) { return ok({isError:true,content:[{type:'text',text:reason(e)}]}); }
}
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
async function send(bytes) {
  let reply;
  try {
    if(!bytes) throw new Error('limit');
    reply=rpc(JSON.parse(decode(bytes)));
  } catch {
    reply={jsonrpc:'2.0',id:null,error:{code:-32700,message:bytes?t('Parse error','解析失败'):messages.limit}};
  }
  if (reply&&!process.stdout.write(JSON.stringify(reply)+'\n')) await once(process.stdout,'drain');
}
async function serve() {
  // Keep at most one bounded frame. Ignore the rest of an oversized frame up to LF.
  const buf=Buffer.alloc(max);
  let used=0;
  for await (const chunk of process.stdin) {
    let pos=0;
    while(pos<chunk.length) {
      const nl=chunk.indexOf(10,pos), end=nl===-1?chunk.length:nl;
      if(used+end-pos<=max) chunk.copy(buf,used,pos,end);
      used+=end-pos;
      if(nl===-1) break;
      await send(used>max?null:buf.subarray(0,used));
      pos=nl+1; used=0;
    }
  }
  if (used) await send(used>max?null:buf.subarray(0,used));
}
async function main() {
  if (!args.length) return serve();
  if (args.length===1 && args[0]==='--help') return console.log(help);
  const wrapper=args.indexOf('--request');
  if(wrapper>=0) args.splice(wrapper,1);
  const path=args[0]==='--path';
  if (!(path?args.length===2:args[0]==='--tree'&&args.length===1)) {
    console.error(help); process.exitCode=2; return;
  }
  const chunks=[]; let length=0;
  for await(const b of process.stdin) {
    length+=b.length;
    if(length>max) throw new Error('limit');
    chunks.push(b);
  }
  const s=decode(Buffer.concat(chunks));
  const request=wrapper>=0?JSON.parse(s):{input:s};
  if (!object(request)||Object.hasOwn(request,'id')) throw new Error('invalid');
  if(path) request.id=args[1];
  const tool=tools[+path];
  if (!valid(tool,request)) throw new Error('invalid');
  console.log(JSON.stringify(run(tool,request)));
}
main().catch(e=>{console.error(reason(e));process.exitCode=2;});
