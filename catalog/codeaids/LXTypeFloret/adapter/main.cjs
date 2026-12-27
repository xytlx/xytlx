'use strict';
const {once}=require('node:events');
const {generate,MAX}=require('./core.cjs');
const explain=require('./errors.cjs');
const args=process.argv.slice(2);
const flag=args.indexOf('--lang');
const zh=flag!==-1 && args[flag+1]==='zh-CN';
const lang=zh?'zh-CN':'en';
const tr=(en,cn)=>zh?cn:en;
if (args.includes('--help') || args.includes('-h')) {
  console.log(tr(
    'Usage: node main.cjs [--lang en|zh-CN]\nLocal MCP stdio. Send initialize, notifications/initialized, then tools/call.\nPass strict JSON text to generate_types. Omit path for the full declaration.',
    '用法：node main.cjs [--lang en|zh-CN]\n本机 MCP 标准输入输出服务。依次发送 initialize、notifications/initialized 和 tools/call。\n向 generate_types 传入严格 JSON 文本，省略 path 可取完整类型。'));
  process.exit(0);
}
if (args.length && (flag!==0 || args.length!==2)) {
  console.error(tr('Check arguments with --help.','请用 --help 查看参数。'));
  process.exit(2);
}

const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
const tool={
  name:'generate_types',
  description:tr('Derive literal TypeScript declarations from strict JSON text. A path returns just its observed type. Never pass secrets.',
    '从严格 JSON 文本生成精确的 TypeScript 类型声明。指定路径时仅返回所选值的类型。请勿传入秘密信息。'),
  inputSchema:{type:'object',additionalProperties:false,required:['json'],properties:{
    json:{type:'string',maxLength:MAX,description:tr('Raw JSON text, never a filename.','原始 JSON 文本，不接受文件名。')},
    path:{type:'string',maxLength:2048,description:tr('Config selector such as $.tools[*].id, $[0] or $["a.b"]. Default $ returns the whole type.',
      '配置内路径，如 $.tools[*].id、$[0] 或 $["a.b"]。默认 $ 返回完整类型。')},
    mode:{type:'string',enum:['tuple','array'],default:'tuple',description:tr('Readonly tuple or merged array.','只读元组或合并数组。')},
    name:{type:'string',pattern:'^[A-Z][A-Za-z0-9_]{0,63}$',default:'Config',description:tr('Root alias only.','仅用于根类型别名。')}
  }},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const failure=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
let state='new';
function respond(q) {
  if (!object(q) || q.jsonrpc!=='2.0' || typeof q.method!=='string' ||
    ('id' in q && typeof q.id!=='string' && !Number.isSafeInteger(q.id)))
    return failure(null,-32600,tr('Invalid request','请求无效'));
  const {id,method,params={}}=q;
  if (id===undefined) {
    if (method==='notifications/initialized' && state==='negotiated') state='ready';
    return;
  }
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>failure(id,-32602,tr('Invalid parameters','参数无效'));
  if (!object(params)) return invalid();
  if (method==='ping') return ok({});
  if (method==='initialize') {
    if (state!=='new' || typeof params.protocolVersion!=='string' || !object(params.capabilities) ||
        !object(params.clientInfo) || typeof params.clientInfo.name!=='string' || typeof params.clientInfo.version!=='string') return invalid();
    state='negotiated';
    return ok({protocolVersion:versions.includes(params.protocolVersion)?params.protocolVersion:versions[0],
      capabilities:{tools:{listChanged:false}},serverInfo:{name:'LXTypeFloret',version:'0.1.0'}});
  }
  if (state!=='ready') return failure(id,-32002,tr('Initialize first','请先初始化'));
  if (method==='tools/list') return ok({tools:[tool]});
  if (method!=='tools/call') return failure(id,-32601,tr('Unknown method','未知方法'));
  const input=params.arguments;
  if (params.name!==tool.name || !object(input) || typeof input.json!=='string' ||
      ['path','mode','name'].some(k=>k in input && typeof input[k]!=='string')) return invalid();
  try {
    const output=generate(input);
    const text=input.path && input.path!=='$'?output.selected:output.root;
    return ok({content:[{type:'text',text}]});
  } catch(error) {
    if (error.code==='params') return invalid();
    return ok({isError:true,content:[{type:'text',text:explain(error,lang)}]});
  }
}

// Bound memory even if a peer sends an unterminated stream. Resume at the next LF.
async function serve() {
  const frame=Buffer.alloc(2*1024*1024);
  const utf8=new TextDecoder('utf-8',{fatal:true});
  let size=0, overflow=false;
  for await (const chunk of process.stdin) {
    let start=0;
    while (start<chunk.length) {
      const lf=chunk.indexOf(10,start), end=lf<0?chunk.length:lf;
      if (size+end-start>frame.length) overflow=true;
      if (!overflow) size+=chunk.copy(frame,size,start,end);
      if (lf<0) break;
      let response;
      try {
        if (overflow) throw new RangeError();
        response=respond(JSON.parse(utf8.decode(frame.subarray(0,size))));
      } catch {
        response=failure(null,-32700,tr('Invalid JSON frame or over 2 MiB','JSON 消息无效或超过 2 MiB'));
      }
      if (response && !process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
      size=0; overflow=false; start=lf+1;
    }
  }
}
serve().catch(()=>{process.exitCode=1;});
