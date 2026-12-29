'use strict';
const {once}=require('node:events');
const {MAX,object,parse,audit,explain}=require('./core.cjs');

const args=process.argv.slice(2);
const flag=args.indexOf('--lang');
const zh=flag>=0 && args[flag+1]==='zh-CN';
if(flag>=0 && args[flag+1] && !args[flag+1].startsWith('-')) args.splice(flag,2);
const t=(en,cn)=>zh?cn:en;
const lang=t('en','zh-CN');
const help=t(
  'Usage: node main.cjs [--lang en|zh-CN] [--audit | --help]\nDefault: MCP stdio. --audit reads one inventory JSON document from stdin and prints a report. Example input:',
  '用法：node main.cjs [--lang en|zh-CN] [--audit | --help]\n默认启动 MCP 标准输入输出服务。--audit 从标准输入读取一份清单 JSON 并输出报告。输入示例：'
)+'\n{"sources":[{"name":"lab","reported":[{"name":"read"}],"visible":[]}],"budget":128}';

function schema() {
  const name={type:'string',minLength:1,maxLength:128,pattern:'^(?!.*[\\u0000-\\u001f])(?=.*\\S).*'};
  const tool={type:'object',required:['name'],additionalProperties:true,properties:{
    name,description:{type:'string'},inputSchema:{type:'object'},outputSchema:{type:'object'}
  }};
  const list=(visible)=>{
    const items={type:'array',maxItems:2000,items:visible?{anyOf:[name,tool]}:tool};
    const page={type:'object',required:['tools'],properties:{tools:items,nextCursor:{type:'null'}}};
    return {description:visible?t('Assistant snapshot, names or definitions.','助手可见的名称或定义。'):
      t('Complete tools/list snapshot with definitions.','完整 tools/list 定义快照。'),
      anyOf:[items,page,{type:'object',required:['result'],properties:{result:page}}]};
  };
  return {type:'object',additionalProperties:false,required:['sources'],properties:{
    sources:{type:'array',minItems:1,maxItems:32,description:t('Unique source names. Merge all pages first.','来源名需唯一，请先合并各页。'),
      items:{type:'object',additionalProperties:false,required:['name','reported','visible'],
        properties:{name,reported:list(false),visible:list(true)}}},
    budget:{type:'integer',minimum:0,maximum:1e9,default:64000,description:t('Inclusive simulated byte limit.','模拟字节上限，含边界。')},
    keep:{type:['integer','null'],minimum:0,maximum:MAX,default:null,description:t('Top-level description code points, null keeps all.','顶层描述保留码点数，null 为全部。')},
    order:{type:'array',items:name,minItems:1,maxItems:32,uniqueItems:true,description:t('All source names in simulation order.','按模拟顺序列出全部来源名。')}
  }};
}

const tool={name:'audit_visibility',description:t(
  'Compare reported and visible MCP inventories by source and name. Return schema differences and a simulated UTF-8 byte boundary. No client policy inferred.',
  '按来源和名称比对上报与可见的 MCP 工具清单，返回模式差异及模拟的 UTF-8 字节边界。无法推断客户端策略。'),
  inputSchema:schema(),annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}};
const version='2025-11-25';
let phase=0;
const fail=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const invalid=()=>fail(null,-32600,t('Invalid request','无效请求'));
function respond(msg) {
  if (!object(msg)||msg.jsonrpc!=='2.0'||typeof msg.method!=='string') return invalid();
  const {id,method,params={}}=msg;
  if (!Object.hasOwn(msg,'id')) {
    if (method==='notifications/initialized' && phase===1 && object(params)) phase=2;
    return;
  }
  if (typeof id!=='string'&&!Number.isSafeInteger(id)) return invalid();
  const ok=result=>({jsonrpc:'2.0',id,result});
  const bad=()=>fail(id,-32602,t('Check method parameters and tool name.','请检查方法参数和工具名。'));
  if (!object(params)) return bad();
  if (method==='ping') return ok({});
  if (method==='initialize') {
    if(phase || typeof params.protocolVersion!=='string' || !params.protocolVersion
      || !object(params.capabilities)||!object(params.clientInfo)
      || typeof params.clientInfo.name!=='string'||typeof params.clientInfo.version!=='string') return bad();
    phase=1;
    return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXSchemaTruss',version:'0.1.1'}});
  }
  if (phase!==2) return fail(id,-32002,t('Initialize the session first.','请先初始化会话。'));
  if (method==='tools/list') return 'cursor' in params ? bad() : ok({tools:[tool]});
  if (method!=='tools/call') return fail(id,-32601,t('Method not found','未找到方法'));
  if (params.name!==tool.name || ('arguments' in params&&!object(params.arguments))) return bad();
  try {
    const report=audit(params.arguments);
    return ok({content:[{type:'text',text:JSON.stringify(report)}],structuredContent:report,isError:false});
  } catch(err) {
    return ok({content:[{type:'text',text:explain(err,lang)}],isError:true});
  }
}

async function output(message) {
  if (message && !process.stdout.write(JSON.stringify(message)+'\n')) await once(process.stdout,'drain');
}

// Bound the byte buffer before decoding. Drop the rest of an oversized line.
async function run(cli) {
  const storage=Buffer.alloc(MAX);
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let length=0, overflow=false;
  async function consume() {
    let response;
    try {
      if(overflow) throw Object.assign(new Error(),{code:'size'});
      const input=parse(decoder.decode(storage.subarray(0,length)));
      response=cli?audit(input):respond(input);
    } catch(err) {
      if(cli) {
        console.error(explain(err,lang));
        process.exitCode=2;
      } else response=fail(null,err.code==='size'?-32600:-32700,explain(err,lang));
    }
    length=0;
    overflow=false;
    await output(response);
  }
  for await (const chunk of process.stdin) {
    let start=0;
    while(start<chunk.length) {
      const end=cli?-1:chunk.indexOf(10,start);
      const part=chunk.subarray(start,end<0?chunk.length:end);
      if(length+part.length>MAX) overflow=true;
      if(!overflow) length+=part.copy(storage,length);
      if(end<0) break;
      if(length||overflow) await consume();
      start=end+1;
    }
  }
  if(cli||length||overflow) await consume();
}

if(args.length===1&&args[0]==='--help') console.log(help);
else if (args.length>1 || args.length===1&&args[0]!=='--audit') {
  console.error(help);
  process.exitCode=2;
} else run(args[0]==='--audit').catch(()=>{process.exitCode=1;});
