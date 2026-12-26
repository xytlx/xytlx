'use strict';
const fs = require('node:fs');
const core = require('./core.cjs');
const argv=process.argv.slice(2);
const language=argv.indexOf('--lang');
const zh=language>=0 && argv.splice(language,2)[1]==='zh-CN';
const tr=(en,cn)=>zh?cn:en;
const usage=tr(
  'Usage: node main.cjs [--lang en|zh-CN] <pack.json>\nRead one local LXPromptTiller export and serve MCP prompts/list and prompts/get on stdio. Restart after edits. No network or file watching.',
  '用法：node main.cjs [--lang en|zh-CN] <pack.json>\n仅读取指定的本地导出包，通过标准输入输出提供 MCP prompts/list 和 prompts/get。更改文件后请重启。不联网，不监视文件。'
);
function exit(message,code){
  process.stderr.write(message+'\n');
  process.exitCode=code;
}
const info={name:'LXPromptTiller',version:'0.1.0'};
const capabilities={prompts:{listChanged:false}};
const legacy=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
const modern='2026-07-28';
const supported=[modern,...legacy];
const prefix='io.modelcontextprotocol/';
const error=(id,code,message,data)=>({jsonrpc:'2.0',id,error:{code,message,data}});
const bad=id=>error(id,-32600,tr('Invalid request','请求无效'));
const paramsError=(id,data)=>error(id,-32602,tr('Invalid parameters','参数无效'),data);
const client=x=>core.object(x)&&typeof x.name==='string'&&typeof x.version==='string';
const validId=x=>typeof x==='string'||Number.isSafeInteger(x);

function server(pack){
  let state='new';
  const prompts=pack.prompts.map(({messages,...metadata})=>metadata);
  return function dispatch(line){
    let r;
    try { r=core.json(line); }
    catch(e) {
      if(e.code==='duplicate'){
        const raw=JSON.parse(line);
        if(!Object.hasOwn(raw,'id') && typeof raw.method==='string') return;
        return paramsError(validId(raw.id)?raw.id:null,{reason:'duplicate'});
      }
      return error(null,-32700,tr('Invalid or oversized JSON','JSON 无效或过大'));
    }
    if(!core.object(r) || r.jsonrpc!=='2.0') return bad(null);
    if(typeof r.method!=='string') {
      if(validId(r.id) && (r.result || r.error)) return;
      return bad(null);
    }
    const {id,method,params:p={}}=r;
    if(id===undefined) {
      if(state==='starting' && method==='notifications/initialized' && core.object(p)) state='ready';
      return;
    }
    if(!validId(id)) return bad(null);
    if(!core.object(p) || (p._meta!==undefined && !core.object(p._meta))) return paramsError(id);
    const meta=p._meta||{};
    const requested=meta[prefix+'protocolVersion'];
    const perRequest=requested!==undefined;
    if(perRequest) {
      if(typeof requested!=='string') return paramsError(id);
      if(requested!==modern) return error(id,-32022,tr('Unsupported protocol version','不支持此协议版本'),{requested,supported});
      if(!client(meta[prefix+'clientInfo']) || !core.object(meta[prefix+'clientCapabilities'])) return paramsError(id);
    }
    function ok(result,cache=false) {
      if(perRequest) {
        result.resultType='complete';
        result._meta={[prefix+'serverInfo']:info};
        if(cache) Object.assign(result,{ttlMs:0,cacheScope:'private'});
      }
      return {jsonrpc:'2.0',id,result};
    }
    if(method==='ping') return ok({});
    if(method==='initialize' && !perRequest) {
      if(state!=='new' || typeof p.protocolVersion!=='string' || !client(p.clientInfo) ||
        !core.object(p.capabilities)) return paramsError(id);
      state='starting';
      return ok({protocolVersion:legacy.includes(p.protocolVersion)?p.protocolVersion:legacy[0],
        capabilities,serverInfo:info});
    }
    if(method==='server/discover') return perRequest?ok({supportedVersions:supported,capabilities},true):paramsError(id);
    if(!perRequest && state!=='ready') return error(id,-32002,tr('Initialize first','请先初始化'));
    if(method==='prompts/list') return p.cursor===undefined?ok({prompts},true):paramsError(id);
    if(method!=='prompts/get') return error(id,-32601,tr('Unknown method','未知方法'));
    const prompt=pack.prompts.find(t=>t.name===p.name);
    if(!prompt) return paramsError(id,{reason:'name'});
    const args=p.arguments===undefined?{}:p.arguments;
    const {errors,messages}=core.check(prompt,args);
    if(errors.length) return paramsError(id,{issues:errors});
    return ok({description:prompt.description,messages});
  };
}

async function serve(pack){
  const handle=server(pack);
  let line='',overflow=false;
  process.stdin.setEncoding('utf8');
  // Bound even an unfinished line. A bad frame cannot poison the next one.
  async function send(){
    const reply=overflow?error(null,-32700,tr('Frame too large','消息过大')):handle(line);
    line=''; overflow=false;
    if(reply && !process.stdout.write(JSON.stringify(reply)+'\n'))
      await new Promise(resolve=>process.stdout.once('drain',resolve));
  }
  for await(const chunk of process.stdin) {
    let from=0;
    while(from<chunk.length) {
      const end=chunk.indexOf('\n',from);
      if(!overflow) {
        line+=chunk.slice(from,end<0?chunk.length:end);
        overflow=line.length>core.maxBytes;
      }
      if(end<0) break;
      await send();
      from=end+1;
    }
  }
  if(line || overflow) await send();
}
function readPack(file) {
  if(/^(?:[\\/]{2}|[a-z]+:\/\/)/i.test(file)) throw new Error();
  const stat=fs.statSync(file);
  if(!stat.isFile() || stat.size>core.maxBytes) throw new Error();
  const bytes=fs.readFileSync(file);
  return core.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
if(argv.includes('--help') || argv.includes('-h')) exit(usage,0);
else if(argv.length!==1 || argv[0].startsWith('-')) exit(usage,2);
else {
  try {
    serve(readPack(argv[0])).catch(()=>exit(tr('Stdio interrupted','标准流已中断'),1));
  } catch(e) {
    const reason=['duplicate','schema','limit','unknown','syntax','name','blank','empty','title','json'].includes(e.code)?' ('+e.code+')':'';
    exit(tr('Cannot load this local pack. Check the path or export it again.','无法读取此本地模板包。请检查路径或重新导出。')+reason,2);
  }
}
