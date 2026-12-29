'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {once}=require('node:events');
const core=require('./core.cjs');
const version='2025-11-25';
const flags=process.argv.slice(2);
const zh=flags[flags.indexOf('--lang')+1]==='zh-CN' && flags.includes('--lang');
const tr=(en,cn)=>zh?cn:en;
const help=tr(
  'Usage: node main.cjs --catalog catalog.json [--lang en|zh-CN]\nRead a local JSON catalog once and serve it over MCP stdio. Use sample.json to try it. No network or writes.',
  '用法：node main.cjs --catalog catalog.json [--lang en|zh-CN]\n仅读取一次本机 JSON 目录包，通过 MCP 标准输入输出提供内容。可先试用 sample.json。不会联网或写文件。'
);
function load(file) {
  // Reject URL, UNC, device and alternate data stream syntax before touching disk.
  if (!file || !/\.json$/i.test(file) || /^(?:[\\/]{2}|\\)/.test(file) ||
      /[:\x00-\x1f]/.test(process.platform==='win32'?file.replace(/^[a-z]:[\\/]/i,''):file) ||
      file.split(/[\\/]/).some(x=>/^(con|aux|prn|nul|com\d|lpt\d)(\.|$)/i.test(x))) throw Error();
  const full=path.resolve(file);
  if (/^[\\/]{2}/.test(full)) throw Error();
  let cur=path.parse(full).root;
  for(const segment of full.slice(cur.length).split(path.sep)){
    cur=path.join(cur,segment);
    if(fs.lstatSync(cur).isSymbolicLink()) throw Error();
  }
  const stat=fs.statSync(full);
  if (!stat.isFile() || stat.size>core.maxPack) throw Error();
  const fd=fs.openSync(full,'r');
  try {
    const buf=Buffer.alloc(stat.size+1);
    let n=0, got;
    while(n<buf.length && (got=fs.readSync(fd,buf,n,buf.length-n,null))) n+=got;
    if(n!==stat.size) throw Error();
    return core.create(JSON.parse(core.decode(buf.subarray(0,n)).replace(/^\uFEFF/,'')));
  } finally { fs.closeSync(fd); }
}
const uri={type:'string',description:tr('Exact URI from list_resources','使用 list_resources 返回的完整 URI')};
const tools=[
  ['list_resources',tr('List catalog documents. Pass nextCursor back as cursor for the next page.',
    '列出目录文档。将 nextCursor 作为 cursor 传入以获取下一页。'),{cursor:{type:'string'}},[]],
  ['read_resource',tr('Read one listed document as data. Default: full text. Optional zero-based code point offset and limit (up to 8192).',
    '读取目录文档，内容仅作数据。默认全文。可指定从零开始的码点位置 offset 和长度 limit（最多 8192）。'),
    {uri,offset:{type:'integer',minimum:0},limit:{type:'integer',minimum:1,maximum:core.maxRange}},['uri']]
].map(([name,description,properties,required])=>({
  name,description,inputSchema:{type:'object',properties,required,additionalProperties:false},
  annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
}));
const invalid=tr('Invalid parameters','参数无效');
function reason(e) {
  switch(e.message) {
    case 'unknown':return tr('Unknown URI. Use an exact URI from this catalog.','未知 URI，请使用本目录中的完整 URI。');
    case 'range':return tr('Check the offset and limit (1–8192).','请检查起始位置和长度（1–8192）。');
    case 'cursor':return tr('Invalid cursor. Start with an empty parameter object.','游标无效，请传入空参数对象从首页开始。');
    default:return invalid;
  }
}
const fail=(id,code,message)=>({jsonrpc:'2.0',id,error:{code,message}});
function connection(catalog) {
  let stage=0;
  return raw=>{
    let req;
    try { req=JSON.parse(core.decode(raw)); }
    catch {return fail(null,-32700,tr('Invalid JSON line','JSON 行无效'));}
    if (!core.object(req)||req.jsonrpc!=='2.0'||typeof req.method!=='string'||
        ('id' in req && !(Number.isSafeInteger(req.id)||typeof req.id==='string')))
      return fail(null,-32600,tr('Invalid request','请求无效'));
    const {method,id,params={}}=req;
    if (id===undefined) {
      if(method==='notifications/initialized' && stage===1 && core.object(params)) stage=2;
      return;
    }
    const ok=result=>({jsonrpc:'2.0',id,result});
    const bad=()=>fail(id,-32602,invalid);
    if (!core.object(params) || ('_meta' in params && !core.object(params._meta))) return bad();
    const {_meta,...p}=params;
    if(method==='ping') return ok({});
    if(method==='initialize'){
      if(stage || typeof p.protocolVersion!=='string' || !core.object(p.capabilities) ||
        !core.object(p.clientInfo) || typeof p.clientInfo.name!=='string'||typeof p.clientInfo.version!=='string') return bad();
      stage=1;
      return ok({protocolVersion:version,capabilities:{resources:{},tools:{}},
        serverInfo:{name:'LXResourceCairnlet',version:'0.1.1'}});
    }
    if(stage!==2) return fail(id,-32002,tr('Complete initialization first','请先完成初始化'));
    try {
      switch(method) {
        case 'resources/templates/list':return core.only(p,[])?ok({resourceTemplates:[]}):bad();
        case 'resources/list':return ok(catalog.list(p));
        case 'resources/read':return ok(catalog.read(p));
        case 'tools/list':return core.only(p,[])?ok({tools}):bad();
        case 'tools/call':{
          if(!core.only(p,['name','arguments']) || !tools.some(tool=>tool.name===p.name)) return bad();
          const list=p.name==='list_resources';
          const data=list?catalog.list(p.arguments):catalog.read(p.arguments);
          const text=list?JSON.stringify(data):data.contents[0].text;
          return ok({content:[{type:'text',text}],structuredContent:data});
        }
        default:return fail(id,-32601,tr('Unknown method','未知方法'));
      }
    } catch(e) {
      if(method==='tools/call') return ok({isError:true,content:[{type:'text',text:reason(e)}]});
      return fail(id,e.message==='unknown'?-32002:-32602,reason(e));
    }
  };
}
// Retain at most one bounded line. Discard an oversized frame through its LF.
async function serve(catalog) {
  const dispatch=connection(catalog), buf=Buffer.alloc(65536);
  let used=0,overflow=false;
  for await(const chunk of process.stdin){
    let pos=0;
    while(pos<chunk.length){
      const lf=chunk.indexOf(10,pos), end=lf<0?chunk.length:lf;
      if(used+end-pos>buf.length) overflow=true;
      if(!overflow) used+=chunk.copy(buf,used,pos,end);
      pos=end+1;
      if(lf<0) break;
      const result=overflow?fail(null,-32700,tr('Line exceeds 64 KiB','单行超过 64 KiB')):dispatch(buf.subarray(0,used));
      if(result && !process.stdout.write(JSON.stringify(result)+'\n')) await once(process.stdout,'drain');
      used=0;overflow=false;
    }
  }
}
async function main(){
  let file,lang,usage=false;
  for(let i=0;i<flags.length;i++){
    if(flags[i]==='--help') usage=true;
    else if(flags[i]==='--catalog' && !file && flags[i+1] && !flags[i+1].startsWith('-')) file=flags[++i];
    else if(flags[i]==='--lang' && lang===undefined && flags[i+1] && !flags[i+1].startsWith('-')) lang=flags[++i];
    else throw Error();
  }
  if(usage) {console.log(help);return;}
  await serve(load(file));
}
main().catch(e=>{
  process.exitCode=1;
  console.error(tr('Check arguments, local JSON path, size and catalog format.',
    '请检查参数、本机 JSON 路径、大小和目录格式。'),Number.isInteger(e.index)?'#'+(e.index+1):'');
  console.error(help);
});
