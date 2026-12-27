'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {once}=require('node:events');
const Archive=require('./core.js');
const messages=require('./messages.json');
const argv=process.argv.slice(2);
const zh=argv[argv.indexOf('--lang')+1]==='zh-CN' && argv.includes('--lang');
const t=zh?messages['zh-CN']:messages.en;
const explain=e=>Object.hasOwn(t,e.message)?t[e.message]:t.source;
function requireValue(ok,key='args') { if(!ok) throw new Error(key); }
function options() {
  const out=Object.create(null);
  for(let i=0;i<argv.length;i++) {
    const flag=argv[i];
    requireValue(/^--(lang|archive|list|read|start|end|help)$/.test(flag) && !Object.hasOwn(out,flag),'source');
    if(flag==='--list'||flag==='--help') out[flag]=true;
    else {
      const value=argv[++i];
      requireValue(value && value.length<=4096 && !value.startsWith('--'),'source');
      out[flag]=value;
    }
  }
  requireValue(!(out['--list'] && out['--read']),'source');
  for(const flag of ['--start','--end']) if(out[flag]!==undefined) {
    requireValue(out['--read'] && /^[1-9]\d{0,6}$/.test(out[flag]),'range');
    out[flag]=Number(out[flag]);
  }
  return out;
}
function snapshot(input) {
  if(input===undefined) return Buffer.from(fs.readFileSync(path.join(__dirname,'sample.b64'),'ascii'),'base64');
  requireValue(/\.zip$/i.test(input) && !/^[\\/]{2}|[\0-\x1f]/.test(input),'source');
  const full=path.resolve(input),root=path.parse(full).root;
  requireValue(!/^[\\/]{2}/.test(full) && !full.slice(root.length).includes(':'),'source');
  let current=root,info;
  for(const segment of full.slice(root.length).split(path.sep)) {
    requireValue(!/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment),'source');
    current=path.join(current,segment);
    info=fs.lstatSync(current);
    requireValue(!info.isSymbolicLink(),'source');
  }
  requireValue(info?.isFile(),'source');
  const fd=fs.openSync(full,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
  try {
    const stat=fs.fstatSync(fd);
    requireValue(stat.isFile() && stat.dev===info.dev && stat.ino===info.ino,'source');
    requireValue(stat.size<=Archive.limits.input,'limit');
    const buf=Buffer.alloc(stat.size);
    let offset=0;
    while(offset<buf.length) {
      const n=fs.readSync(fd,buf,offset,buf.length-offset,offset);
      requireValue(n>0,'invalid');
      offset+=n;
    }
    requireValue(fs.fstatSync(fd).size===buf.length,'invalid');
    return buf;
  } finally {fs.closeSync(fd);}
}
const version='2025-11-25';
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const term={type:'string',maxLength:512};
const schema=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
const annotations={readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false};
const tools=[
  {name:'list_entries',description:t.listTool,annotations,
    inputSchema:schema({query:term,suffix:term,limit:integer(1,100),offset:integer(0,4096)})},
  {name:'read_excerpt',description:t.readTool,annotations,
    inputSchema:schema({name:{...term,minLength:1},start:integer(1,4194304),end:integer(1,4194304)},['name'])}
];
const object=v=>v!==null && typeof v==='object' && !Array.isArray(v);
function validate(tool,args) {
  const {properties,required}=tool.inputSchema;
  requireValue(object(args) && required.every(k=>Object.hasOwn(args,k)));
  for(const [key,v] of Object.entries(args)) {
    requireValue(Object.hasOwn(properties,key));
    const rule=properties[key];
    if(rule.type==='string') requireValue(typeof v==='string' && v.length<=rule.maxLength && v.length>=(rule.minLength||0));
    else requireValue(Number.isSafeInteger(v) && v>=rule.minimum && v<=rule.maximum);
  }
}
async function query(zip,name,args) {
  const tool=tools.find(x=>x.name===name);
  requireValue(tool);
  validate(tool,args);
  if(name==='list_entries') return zip.list(args);
  requireValue((args.end??Infinity)>=(args.start??1),'range');
  return (await zip.load(args.name)).excerpt(args.start,args.end);
}
function failure(id,code,message) {return {jsonrpc:'2.0',id,error:{code,message}};}
function protocol(zip) {
  let stage=0;
  return async msg=>{
    if(!object(msg) || msg.jsonrpc!=='2.0' || typeof msg.method!=='string') return failure(null,-32600,t.rpc);
    const {method,id,params={}}=msg;
    if(!Object.hasOwn(msg,'id')) {
      if(method==='notifications/initialized' && stage===1 && object(params)) stage=2;
      return;
    }
    if(!(typeof id==='string'||Number.isSafeInteger(id))) return failure(null,-32600,t.rpc);
    const ok=result=>({jsonrpc:'2.0',id,result});
    const invalid=()=>failure(id,-32602,t.args);
    if(!object(params)) return invalid();
    if(method==='ping') return ok({});
    if(method==='initialize') {
      if(stage!==0 || typeof params.protocolVersion!=='string' || !object(params.capabilities) ||
        !object(params.clientInfo) || typeof params.clientInfo.name!=='string' ||
        typeof params.clientInfo.version!=='string') return invalid();
      stage=1;
      return ok({protocolVersion:version,capabilities:{tools:{listChanged:false}},
        serverInfo:{name:'LXArchiveCorbel',version:'0.1.0'}});
    }
    if(stage!==2) return failure(id,-32002,t.init);
    if(method==='tools/list') return ok({tools});
    if(method!=='tools/call') return failure(id,-32601,t.method);
    if(!tools.some(x=>x.name===params.name)) return invalid();
    try {
      const data=await query(zip,params.name,params.arguments===undefined?{}:params.arguments);
      return ok({content:[{type:'text',text:JSON.stringify(data)}],isError:false});
    } catch(e) {
      if(e.message==='args') return invalid();
      return ok({content:[{type:'text',text:explain(e)}],isError:true});
    }
  };
}
// A fixed byte buffer discards oversized frames through their next newline.
// Process sequentially and respect stdout backpressure.
async function serve(zip) {
  const handle=protocol(zip),line=Buffer.alloc(65536);
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let used=0,overflow=false;
  for await(const chunk of process.stdin) {
    for(let start=0;start<chunk.length;) {
      const lf=chunk.indexOf(10,start),stop=lf<0?chunk.length:lf;
      if(used+stop-start>line.length) overflow=true;
      if(!overflow) used+=chunk.copy(line,used,start,stop);
      if(lf<0) break;
      start=lf+1;
      let reply;
      try {
        if(overflow) throw new Error();
        reply=await handle(JSON.parse(decoder.decode(line.subarray(0,used))));
      } catch {reply=failure(null,-32700,t.parse);}
      used=0;
      overflow=false;
      if(reply && !process.stdout.write(JSON.stringify(reply)+'\n')) await once(process.stdout,'drain');
    }
  }
}
async function main() {
  const opt=options();
  if(opt['--help']) {
    console.log('LXArchiveCorbel 0.1.0\nnode main.cjs [--archive FILE.zip] [--lang en|zh-CN] [--list | --read NAME [--start N] [--end N]]');
    console.log(zh?'默认以 MCP stdio 运行。仅读取指定 ZIP，省略路径时使用示例。--list 列出前 50 项，--read 按原名和行号读取。':
      'Default: MCP stdio. One local ZIP, or a built-in sample if omitted. --list shows the first 50 entries. --read uses the exact path and inclusive line numbers.');
    return;
  }
  const zip=Archive.open(snapshot(opt['--archive']));
  if(opt['--list']) console.log(JSON.stringify(zip.list()));
  else if(opt['--read']) {
    const args={name:opt['--read']};
    if(opt['--start']) args.start=opt['--start'];
    if(opt['--end']) args.end=opt['--end'];
    console.log(JSON.stringify(await query(zip,'read_excerpt',args)));
  } else await serve(zip);
}
main().catch(e=>{console.error(explain(e));process.exitCode=1;});
