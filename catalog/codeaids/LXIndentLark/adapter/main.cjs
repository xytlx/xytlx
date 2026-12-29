'use strict';
const {once} = require('node:events');
const {bounds,record,matchIndent} = require('./core.cjs');
const args = process.argv.slice(2);
const lang = args.indexOf('--lang');
const zh = lang>=0 && args[lang+1]==='zh-CN';
const pick = (en,cn) => zh ? cn : en;
const messages = require('./messages.json')[pick('en','zh-CN')];
const version = '2025-11-25';
const maxBytes = 1048576;
const decoder = new TextDecoder('utf-8',{fatal:true});

const fields = {
  target:pick('Target context as text','目标代码文本'),
  snippet:pick('Code to adapt','待适配的片段'),
  line:pick('1-based anchor line (default 1)','参照行，从 1 起，默认 1'),
  level:pick('Absolute output level, otherwise use the anchor','绝对层级，省略时跟随参照行'),
  style:pick('Output style, inferred if omitted','输出方式，默认自动识别'),
  step:pick('Spaces per target level','目标每级空格数'),
  sourceStep:pick('Spaces per snippet level','片段每级空格数')
};
const properties = {};
for (const [key,description] of Object.entries(fields)) {
  if (bounds[key]) {
    const [minimum,maximum]=bounds[key];
    properties[key]={type:'integer',minimum,maximum,description};
  } else if (key==='style') properties[key]={type:'string',enum:['tabs','spaces'],description};
  else properties[key]={type:'string',maxLength:65536,description};
}
const tool = {
  name:'match_indent',
  description:pick('Match a code snippet to the indentation of a target line. Check warnings and protected before pasting.',
    '按目标参照行适配片段缩进。粘贴前请检查 warnings 和 protected。'),
  inputSchema:{type:'object',properties,required:['target','snippet'],additionalProperties:false},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
};
function adapt(input) {
  const value=matchIndent(input);
  value.warnings=value.warnings.map(key=>messages[key]);
  return value;
}
const error=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
const textContent=text=>[{type:'text',text}];
let phase='new';
function dispatch(msg) {
  if (!record(msg) || msg.jsonrpc!=='2.0' || typeof msg.method!=='string' ||
      ('id' in msg && typeof msg.id!=='string' && !Number.isSafeInteger(msg.id))) {
    return error(null,-32600,pick('Invalid request','请求无效'));
  }
  const {method,id,params={}}=msg;
  if (id===undefined) {
    if (method==='notifications/initialized' && phase==='waiting' && record(params)) phase='ready';
    return;
  }
  const ok=result=>({jsonrpc:'2.0',id,result});
  const invalid=()=>error(id,-32602,messages.invalid);
  if (!record(params)) return invalid();
  if (method==='ping') return ok({});
  if (method==='initialize') {
    const client=params.clientInfo;
    if (phase!=='new' || typeof params.protocolVersion!=='string' || !record(params.capabilities) ||
        !record(client) || typeof client.name!=='string' || typeof client.version!=='string') return invalid();
    phase='waiting';
    return ok({protocolVersion:version,capabilities:{tools:{}},serverInfo:{name:'LXIndentLark',version:'0.1.1'}});
  }
  if (phase!=='ready') return error(id,-32002,pick('Initialize first','请先初始化'));
  if (method==='tools/list') return ok({tools:[tool]});
  if (method!=='tools/call') return error(id,-32601,pick('Unknown method','未知方法'));
  if (params.name!==tool.name) return invalid();
  try {
    const data=adapt(params.arguments);
    return ok({content:textContent(JSON.stringify(data)),structuredContent:data});
  } catch (e) {
    return ok({content:textContent(messages[e.message] || messages.invalid),isError:true});
  }
}

// Keep at most one bounded frame. Drain an oversized line through its newline
// so a bad request cannot become part of the next request.
async function* frames(single) {
  const buf=Buffer.alloc(maxBytes);
  let used=0;
  for await (const chunk of process.stdin) {
    let start=0;
    while(start<chunk.length) {
      const at=single ? -1 : chunk.indexOf(10,start);
      const end=at<0 ? chunk.length : at;
      if (used+end-start<=maxBytes) chunk.copy(buf,used,start,end);
      used+=end-start;
      if (at>=0) {
        yield used>maxBytes ? null : buf.subarray(0,used);
        used=0;
      }
      start=end+1;
    }
  }
  if (single || used) yield used>maxBytes ? null : buf.subarray(0,used);
}
async function main() {
  if (lang>=0 && lang+1<args.length) args.splice(lang,2);
  if (args.length>1 || (args.length && !['--help','--match'].includes(args[0]))) throw Error('invalid');
  if (args[0]==='--help') {
    console.log(pick(
      'Usage: node main.cjs [--lang en|zh-CN] [--match]\nDefault: MCP stdio. --match reads one JSON value from stdin and prints the result.',
      '用法：node main.cjs [--lang en|zh-CN] [--match]\n默认启动 MCP 标准输入输出服务。--match 从标准输入读取一份 JSON 并输出结果。'));
    console.log('{"target":"a\\n  b","line":2,"snippet":"if ok:\\n    go()"}');
    return;
  }
  const single=args[0]==='--match';
  for await (const frame of frames(single)) {
    let reply;
    if (single) {
      if (!frame) throw Error('limit');
      reply=adapt(JSON.parse(decoder.decode(frame)));
    } else if (!frame) reply=error(null,-32600,messages.limit);
    else {
      try { reply=dispatch(JSON.parse(decoder.decode(frame))); }
      catch { reply=error(null,-32700,pick('Invalid UTF-8 or JSON','UTF-8 或 JSON 无效')); }
    }
    if (reply && !process.stdout.write(JSON.stringify(reply)+'\n')) await once(process.stdout,'drain');
  }
}
main().catch(e=>{
  console.error(messages[e.message] || messages.invalid);
  process.exitCode=1;
});
