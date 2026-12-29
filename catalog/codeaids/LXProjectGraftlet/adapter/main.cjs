'use strict';
const {plan,json} = require('./core.cjs');
const {Notices,explain} = require('./messages.cjs');
const {once} = require('node:events');
const args = process.argv.slice(2);
const index = args.indexOf('--lang');
const zh = index !== -1 && args[index+1] === 'zh-CN';
const lang = zh ? 'zh-CN' : 'en';
if (index !== -1) args.splice(index,2);
const msg = (en,cn)=>zh?cn:en;
const usage = msg(
  'Generate focused TypeScript configs offline.\nnode main.cjs [--lang en|zh-CN] [--plan | --help]\nDefault: MCP stdio. --plan reads one JSON object from stdin, e.g. {"changes":"src/a.ts"}. No files are read or written.',
  '离线生成按文件检查的 TypeScript 配置。\nnode main.cjs [--lang en|zh-CN] [--plan | --help]\n默认启动 MCP 标准输入输出服务。--plan 从标准输入读取一个 JSON 对象，例如 {"changes":"src/a.ts"}。不读写项目文件。'
);
const version='2025-11-25';
const max=262144;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const configPath = {type:'string',minLength:1,maxLength:512};
const tool = {
  name:'plan_typecheck',
  description: msg('Generate focused tsconfig JSON for project-relative TypeScript files. Returns a plan and embedded JSON files. No disk access or execution.',
    '按项目相对路径生成分组检查配置和内嵌 JSON 文件。不访问磁盘或运行命令。'),
  inputSchema:{
    type:'object',additionalProperties:false,required:['changes'],
    properties:{
      changes:{type:'string',maxLength:65536,description:msg('One relative path per line, up to 2,000. Optional M, A, D, ?? or R100 tab-separated status. D is skipped.',
        '每行一条相对路径，最多 2,000 行。可加 M、A、D、?? 或以制表符分隔的 R100 状态，跳过 D。')},
      projects:{type:'array',minItems:1,maxItems:16,description:msg(
        'All paths start at the project root. Include one directory "." fallback. The deepest directory wins. Defaults to . with tsconfig.json and tsconfig.check.json.',
        '全部路径相对项目根目录，必须有一条目录为 . 的规则，最深目录优先。默认从根目录 tsconfig.json 派生 tsconfig.check.json。'),
        items:{type:'object',required:['directory','base','output'],additionalProperties:false,
          properties:{directory:configPath,base:configPath,output:configPath}}}
    }
  },
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
function generate(input) {
  return {...plan(input), note:Notices[lang].caveat};
}
function invoke(input) {
  try {
    const out=generate(input);
    const resources=out.groups.map(g=>({type:'resource',resource:{
      uri:'graftlet://plan/'+g.output.split('/').map(encodeURIComponent).join('/'),
      mimeType:'application/json',text:json(g.config)
    }}));
    return {isError:false,structuredContent:out,content:[{type:'text',text:JSON.stringify(out)},...resources]};
  } catch (err) {
    return {isError:true,content:[{type:'text',text:explain(err,lang)}]};
  }
}
const failure = (id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const invalid = msg('Invalid request','请求格式无效');
const parseError = msg('Invalid JSON or frame over 256 KiB','JSON 无效或消息超过 256 KiB');
let state='start';
function handle(message) {
  if (!object(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string')
    return failure(null,-32600,invalid);
  const {id,method,params={}}=message;
  if (id === undefined) {
    if (state==='negotiated' && method==='notifications/initialized' && object(params)) state='ready';
    return;
  }
  if (typeof id !== 'string' && !Number.isSafeInteger(id)) return failure(null,-32600,invalid);
  const ok=result=>({jsonrpc:'2.0',id,result});
  const bad=()=>failure(id,-32602,msg('Invalid parameters','参数无效'));
  if (!object(params)) return bad();
  if (method==='ping') return ok({});
  if (method==='initialize') {
    if (state!=='start' || typeof params.protocolVersion!=='string' || !object(params.capabilities) ||
      !object(params.clientInfo) || typeof params.clientInfo.name!=='string' ||
      typeof params.clientInfo.version!=='string') return bad();
    state='negotiated';
    return ok({protocolVersion:version,capabilities:{tools:{}},serverInfo:{name:'LXProjectGraftlet',version:'0.1.1'}});
  }
  if (state!=='ready') return failure(id,-32002,msg('Initialize the session first','请先完成初始化'));
  if (method==='tools/list') return ok({tools:[tool]});
  if (method==='tools/call') {
    if (params.name!==tool.name || !object(params.arguments)) return bad();
    return ok(invoke(params.arguments));
  }
  return failure(id,-32601,msg('Unknown method','未知方法'));
}

// Bound unfinished frames as well as complete ones, and resume at the next LF.
async function consume(cli) {
  const decoder = new TextDecoder('utf-8',{fatal:true});
  const frame = Buffer.alloc(max);
  let used=0, overflow=false;
  async function finish() {
    let response;
    try {
      if (overflow) throw new SyntaxError();
      const data=JSON.parse(decoder.decode(frame.subarray(0,used)));
      if (cli) {
        process.stdout.write(json(generate(data)));
        return;
      }
      response=handle(data);
    } catch (err) {
      if (cli) {
        process.exitCode=1;
        process.stderr.write((err.at ? explain(err,lang) : parseError)+'\n');
        return;
      }
      response=failure(null,-32700,parseError);
    }
    if (response && !process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
  }
  for await (const chunk of process.stdin) {
    let start=0;
    while (start<chunk.length) {
      const newline=cli ? -1 : chunk.indexOf(10,start);
      const end=newline<0 ? chunk.length : newline;
      if (used+end-start>max) overflow=true;
      if (!overflow) used+=chunk.copy(frame,used,start,end);
      if (newline<0) break;
      await finish();
      used=0;
      overflow=false;
      start=end+1;
    }
  }
  if (cli || used || overflow) await finish();
}
if (!args.length || (args.length===1 && args[0]==='--plan')) {
  consume(args.length===1).catch(()=>{process.exitCode=1;});
} else if (args.length===1 && args[0]==='--help') {
  process.stdout.write(usage+'\n');
} else {
  process.stderr.write(usage+'\n');
  process.exitCode=1;
}
