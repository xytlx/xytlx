'use strict';
const { compare, defaults } = require('./core.cjs');
const { once } = require('node:events');
const args = process.argv.slice(2);
const flag = args.indexOf('--lang');
const lang = flag < 0 ? 'en' : args.splice(flag,2)[1] === 'zh-CN' ? 'zh-CN' : 'en';
const t = (en,zh) => lang === 'zh-CN' ? zh : en;
const help = t(
  'Compare terminal and assistant PATH snapshots offline.\nnode main.cjs [--lang en|zh-CN]    MCP stdio\nnode main.cjs compare [--lang en|zh-CN]    read one JSON case from stdin\nOptional fields: files (absolute paths), pathext (Windows), trial (new assistant PATH), redact (boolean).',
  '离线对照终端与助手 PATH。\nnode main.cjs [--lang en|zh-CN]    启动 MCP 标准输入输出服务\nnode main.cjs compare [--lang en|zh-CN]    从标准输入读取一份 JSON\n可选字段包括 files（绝对路径清单）、pathext（Windows）、trial（预演助手 PATH）、redact（是否脱敏）。'
) + '\n{"platform":"posix","command":"tool","terminal":"/opt/bin:/bin","assistant":"/bin","files":["/opt/bin/tool"]}';
const pathField = description=>({type:'string',maxLength:32768,description});
const tool = {
  name:'compare_paths',
  description:t('Compare two user-supplied PATH strings against known executables. Returns ordered rows, first matches and explanations. No probing or execution.',
    '对照两份手动提供的 PATH 与已知可执行文件，返回顺序表、首个命中和解释。不会探测系统或执行命令。'),
  inputSchema:{
    type:'object',additionalProperties:false,required:['platform','command','terminal','assistant'],
    properties:{
      platform:{type:'string',enum:['windows','posix'],description:t('One model for both snapshots. Windows uses semicolons, POSIX uses colons.','两边使用同一平台。Windows 用分号，POSIX 用冒号。')},
      command:{type:'string',minLength:1,maxLength:100,description:t('Bare launcher filename without arguments or path.','仅启动器文件名，不带参数和路径。')},
      terminal:pathField(t('Terminal PATH, up to 128 entries.','终端 PATH，最多 128 项。')),
      assistant:pathField(t('Assistant PATH, up to 128 entries.','助手 PATH，最多 128 项。')),
      trial:pathField(t('Optional alternative assistant PATH to compare against the original.','可选的预演助手 PATH，与原始结果对比。')),
      pathext:{type:'string',maxLength:256,description:t('Windows only. Up to 16 suffixes. Default ','仅 Windows，最多 16 个后缀，默认 ')+defaults},
      files:{type:'array',maxItems:256,items:{type:'string',minLength:1,maxLength:1024},
        description:t('Known absolute executable paths, up to 65,536 characters in total.','已知可执行文件绝对路径，总计最多 65,536 字符。')},
      redact:{type:'boolean',default:false,description:t('Replace paths with local identifiers and omit names in the output.','输出用编号代替路径并隐藏名称。')}
    }
  },
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
const max = 262144;
const decode = bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
const object = x=>!!x && typeof x==='object' && !Array.isArray(x);
const error = (id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const tooLarge = t('Input exceeds 256 KiB. Shorten it and retry.','输入超过 256 KiB，请精简后重试。');
const badJSON = t('Expected valid UTF-8 JSON.','请使用有效的 UTF-8 JSON。');
let phase = 'new';
function respond(bytes) {
  if (!bytes) return error(null,-32600,tooLarge);
  let req;
  try { req=JSON.parse(decode(bytes)); }
  catch { return error(null,-32700,badJSON); }
  if (!object(req) || req.jsonrpc!=='2.0' || typeof req.method!=='string' ||
      ('id' in req && typeof req.id!=='string' && !Number.isSafeInteger(req.id)))
    return error(null,-32600,t('Invalid request.','请求格式无效。'));
  const {method,id,params={}}=req;
  if (id===undefined) {
    if (method==='notifications/initialized' && phase==='negotiated' && object(params)) phase='ready';
    return null;
  }
  const ok = result=>({jsonrpc:'2.0',id,result});
  const invalid = ()=>error(id,-32602,t('Check the tool name and parameters.','请检查工具名和参数。'));
  if (!object(params)) return invalid();
  if (method==='ping') return ok({});
  if (method==='initialize') {
    if (phase!=='new' || typeof params.protocolVersion!=='string' || !object(params.capabilities) ||
        !object(params.clientInfo) || typeof params.clientInfo.name!=='string' || typeof params.clientInfo.version!=='string') return invalid();
    phase='negotiated';
    return ok({protocolVersion:'2025-11-25',capabilities:{tools:{listChanged:false}},
      serverInfo:{name:'LXPathHyssop',version:'0.1.1'}});
  }
  if (phase!=='ready') return error(id,-32002,t('Complete initialization first.','请先完成初始化。'));
  if (method==='tools/list') return params.cursor===undefined ? ok({tools:[tool]}) : invalid();
  if (method!=='tools/call') return error(id,-32601,t('Unknown method.','方法不存在。'));
  if (params.name!==tool.name || !object(params.arguments)) return invalid();
  try {
    const result=compare(params.arguments,lang);
    return ok({content:[{type:'text',text:JSON.stringify(result)}],isError:false});
  } catch (e) {
    return ok({content:[{type:'text',text:e.message}],isError:true});
  }
}

// Accumulate bounded bytes, not decoded chunks. Discard an oversized line through LF.
async function serve(cli) {
  const buffer=Buffer.alloc(max);
  let size=0;
  const flush = async ()=>{
    const bytes=size>max ? null : buffer.subarray(0,size);
    size=0;
    if (cli) {
      if (!bytes) throw new Error(tooLarge);
      let data;
      try { data=JSON.parse(decode(bytes)); } catch { throw new Error(badJSON); }
      process.stdout.write(JSON.stringify(compare(data,lang),null,2)+'\n');
    } else {
      const response=respond(bytes);
      if (response && !process.stdout.write(JSON.stringify(response)+'\n')) await once(process.stdout,'drain');
    }
  };
  for await (const chunk of process.stdin) {
    let i=0;
    while(i<chunk.length) {
      const newline=cli ? -1 : chunk.indexOf(10,i);
      const end=newline<0 ? chunk.length : newline;
      if (size+end-i<=max) chunk.copy(buffer,size,i,end);
      size=Math.min(max+1,size+end-i);
      if (newline>=0) await flush();
      i=end+1;
    }
  }
  if (size || cli) await flush();
}
if (args.length===1 && args[0]==='--help') console.log(help);
else if (args.length>1 || (args.length && args[0]!=='compare')) {
  console.error(help);
  process.exitCode=2;
} else serve(args[0]==='compare').catch(e=>{
  if (args[0]==='compare') console.error(e.message);
  process.exitCode=2;
});
